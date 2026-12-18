import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import * as Predicate from "effect/Predicate";

import {
  claudeAccountFolderLayout,
  makeAccountFolder,
  readAccountFolder,
  readEntryState,
} from "./account-folder";
import { signInToClaude } from "./claude-sign-in";
import { readRequestsThatHoldTheWord, readTranscript, readTranscriptOwners } from "./claude-transcript";
import { type Credential, parseJson, runClaudeTurn } from "./claude-turn";
import { runHarnessCommand } from "./harness-command";
import { routerSettingsEnv, scratchPaths, setUpScratch } from "./scratch";

const keysOf = (value: unknown) => (Predicate.isObject(value) ? Object.keys(value).toSorted() : []);

/** A report must not hold the name, the email or the organization of the person. */
const withoutIdentity = (status: unknown) => {
  if (!Predicate.isObject(status)) return status;
  const hidden = ["email", "orgId", "orgName", "storedLoginOrganizationUuid"];
  return Object.fromEntries(
    Object.entries(status).map(([key, value]) => [
      key,
      hidden.includes(key) && value !== null ? "<present>" : value,
    ]),
  );
};

export const readClaudeStatus = Effect.fn("readClaudeStatus")(function* (configDir: string | undefined) {
  const paths = yield* scratchPaths;
  const result = yield* runHarnessCommand({
    command: "claude",
    args: ["auth", "status", "--json"],
    env: configDir === undefined ? {} : { CLAUDE_CONFIG_DIR: configDir },
    cwd: paths.project,
    deadline: "30 seconds",
  });
  return { exitCode: result.exitCode, status: withoutIdentity(parseJson(result.stdout)) };
});

const stateFile = process.env.COGWORK_1747_STATE_FILE === "own" ? "own" : "link";

const makeSecondFolder = Effect.fnUntraced(function* (firstFolder: string, accountFolder: string) {
  return yield* makeAccountFolder(
    claudeAccountFolderLayout({ firstFolder, accountFolder, firstAccountStateFile: undefined, stateFile }),
  );
});

const readStateFile = Effect.fnUntraced(function* (folder: string) {
  const fileSystem = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const filePath = path.join(folder, ".claude.json");
  const state = yield* readEntryState(filePath);
  const content = parseJson(yield* fileSystem.readFileString(filePath).pipe(Effect.orElseSucceed(() => "")));
  return {
    entry: state.kind,
    keys: keysOf(content),
    oauthAccountKeys: keysOf(Predicate.isObject(content) ? content.oauthAccount : undefined),
    mcpServers: keysOf(Predicate.isObject(content) ? content.mcpServers : undefined),
  };
});

const newSessionId = Effect.sync(() => crypto.randomUUID());

type ClaudeAccountFolder = "claudeSecond" | "claudeThird" | "claudeFourth";
type ClaudeSharedFolder = "claudeFirst" | ClaudeAccountFolder;

const isAccountFolder = (folder: string): folder is ClaudeAccountFolder =>
  ["claudeSecond", "claudeThird", "claudeFourth"].includes(folder);

const folderByName: Record<string, ClaudeSharedFolder> = {
  first: "claudeFirst",
  second: "claudeSecond",
  third: "claudeThird",
  fourth: "claudeFourth",
};

/** `COGWORK_1763_PAIR=third,fourth` runs cases 5 and 6 on two other folders that share `projects`. */
const [startName = "first", resumeName = "second"] = (process.env.COGWORK_1763_PAIR ?? "").split(",");
const pair = {
  start: folderByName[startName] ?? "claudeFirst",
  resume: folderByName[resumeName] ?? "claudeSecond",
};

const signIn = (folder: ClaudeSharedFolder | "claudeSeparate") =>
  Effect.gen(function* () {
    const paths = yield* setUpScratch();
    if (isAccountFolder(folder)) yield* makeSecondFolder(paths.claudeFirst, paths[folder]);
    const before = yield* readStateFile(paths[folder]);
    const signedIn = yield* signInToClaude(paths[folder]);
    return {
      ...signedIn,
      status: yield* readClaudeStatus(paths[folder]),
      stateFileBefore: before,
      stateFileAfter: yield* readStateFile(paths[folder]),
      folder: yield* readAccountFolder(paths[folder]),
    };
  });

const tokenEnv = { ...routerSettingsEnv, CLAUDE_CODE_MAX_RETRIES: "0" };

const ownerGuard = (input: {
  readonly resumeFolder: "claudeFirst" | "claudeSecond";
  readonly startEnv: Record<string, string>;
  readonly resumeEnv: Record<string, string>;
}) =>
  Effect.gen(function* () {
    const paths = yield* scratchPaths;
    const sessionId = yield* newSessionId;
    const prompt = "Reply with the one word: ok";
    const owners = readTranscriptOwners(paths.claudeFirst, sessionId);
    const started = yield* runClaudeTurn({
      configDir: paths.claudeFirst,
      prompt,
      sessionArgs: ["--session-id", sessionId],
      env: input.startEnv,
    });
    const ownersAfterStart = yield* owners;
    const resumed = yield* runClaudeTurn({
      configDir: paths[input.resumeFolder],
      prompt,
      sessionArgs: ["--resume", sessionId],
      env: input.resumeEnv,
    });
    const ownersAfterResume = yield* owners;
    const resumedWithSwitch = yield* runClaudeTurn({
      configDir: paths[input.resumeFolder],
      prompt,
      sessionArgs: ["--resume", sessionId, "--allow-account-switch"],
      env: input.resumeEnv,
    });
    return {
      started,
      ownersAfterStart,
      resumed,
      ownersAfterResume,
      resumedWithSwitch,
      ownersAfterSwitch: yield* owners,
      transcript: yield* readTranscript(paths.claudeFirst, sessionId),
    };
  });

const rememberedWord = "plum-1763";
const rememberPrompt = `Remember the word ${rememberedWord}. Reply with the one word: ok`;
const recallPrompt = "Which word did I ask you to remember? Reply with that word only.";

/**
 * Part 3 of ticket 1763. Each session starts on one account and continues on a different one. The
 * first session resumes with no flag and then with the flag, as an adapter that tries again does.
 * The second session resumes with the flag at once.
 */
const resumeOnDifferentAccount = (input: {
  readonly startFolder: ClaudeSharedFolder;
  readonly resumeFolder: ClaudeSharedFolder;
  readonly startCredential?: Credential;
  readonly resumeCredential?: Credential;
}) =>
  Effect.gen(function* () {
    const paths = yield* scratchPaths;
    const runSession = Effect.fnUntraced(function* (resumes: ReadonlyArray<ReadonlyArray<string>>) {
      const sessionId = yield* newSessionId;
      const started = yield* runClaudeTurn({
        configDir: paths[input.startFolder],
        prompt: rememberPrompt,
        sessionArgs: ["--session-id", sessionId],
        credential: input.startCredential,
      });
      const resumed = yield* Effect.forEach(resumes, (flags) =>
        runClaudeTurn({
          configDir: paths[input.resumeFolder],
          prompt: recallPrompt,
          sessionArgs: ["--resume", sessionId, ...flags],
          credential: input.resumeCredential,
        }).pipe(Effect.map((turn) => ({ flags, ...turn }))),
      );
      return {
        started,
        resumed,
        owners: yield* readTranscriptOwners(paths.claudeFirst, sessionId),
        requestsThatHoldTheWord: yield* readRequestsThatHoldTheWord(
          paths.claudeFirst,
          sessionId,
          rememberedWord,
        ),
        transcript: yield* readTranscript(paths.claudeFirst, sessionId),
      };
    });
    return {
      noFlagThenFlag: yield* runSession([[], ["--allow-account-switch"]]),
      flagAtOnce: yield* runSession([["--allow-account-switch"]]),
    };
  });

export const claudeCases = {
  "claude-sign-in-first": signIn("claudeFirst"),
  "claude-2-sign-in-second": signIn("claudeSecond"),
  "claude-sign-in-third": signIn("claudeThird"),
  "claude-sign-in-fourth": signIn("claudeFourth"),
  "claude-7-first-to-third": resumeOnDifferentAccount({
    startFolder: "claudeFirst",
    resumeFolder: "claudeThird",
  }),
  "claude-8-gateway-then-sign-in": resumeOnDifferentAccount({
    startFolder: "claudeFirst",
    resumeFolder: "claudeSecond",
    startCredential: "gateway",
    resumeCredential: "sign-in",
  }),
  "claude-8-sign-in-then-gateway": resumeOnDifferentAccount({
    startFolder: "claudeFirst",
    resumeFolder: "claudeSecond",
    startCredential: "sign-in",
    resumeCredential: "gateway",
  }),
  "claude-7-third-to-first": resumeOnDifferentAccount({
    startFolder: "claudeThird",
    resumeFolder: "claudeFirst",
  }),
  "claude-sign-in-separate": signIn("claudeSeparate"),

  "claude-1-not-signed-in": Effect.gen(function* () {
    const paths = yield* setUpScratch();
    const made = yield* makeSecondFolder(paths.claudeFirst, paths.claudeSecond);
    return {
      linked: made.linked,
      second: yield* readClaudeStatus(paths.claudeSecond),
      firstCopy: yield* readClaudeStatus(paths.claudeFirst),
      folderOfThePerson: yield* readClaudeStatus(undefined),
      secondFolder: yield* readAccountFolder(paths.claudeSecond),
    };
  }),

  "claude-1b-credential-in-settings": Effect.gen(function* () {
    const paths = yield* setUpScratch();
    const made = yield* makeSecondFolder(paths.claudeRouterFirst, paths.claudeRouterSecond);
    return {
      linked: made.linked,
      second: yield* readClaudeStatus(paths.claudeRouterSecond),
      first: yield* readClaudeStatus(paths.claudeRouterFirst),
    };
  }),

  "claude-3-state-file": Effect.gen(function* () {
    const paths = yield* scratchPaths;
    return {
      first: yield* readStateFile(paths.claudeFirst),
      second: yield* readStateFile(paths.claudeSecond),
      secondFolder: yield* readAccountFolder(paths.claudeSecond),
    };
  }),

  "claude-4-settings-apply": Effect.gen(function* () {
    const fileSystem = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const paths = yield* scratchPaths;
    yield* makeSecondFolder(paths.claudeFirst, paths.claudeSecond);
    const hookLog = path.join(paths.out, "claude-session-start.log");
    yield* fileSystem.remove(hookLog, { force: true });
    const turn = yield* runClaudeTurn({
      configDir: paths.claudeSecond,
      prompt: "Reply with the one word: ok",
      sessionArgs: [],
    });
    const hookLines = yield* fileSystem.readFileString(hookLog).pipe(Effect.orElseSucceed(() => ""));
    return {
      turn,
      sessionStartHookRanWithConfigDir: hookLines.trim().split("\n"),
      stateFile: yield* readStateFile(paths.claudeSecond),
      secondFolder: yield* readAccountFolder(paths.claudeSecond),
    };
  }),

  "claude-5-resume-on-second": Effect.gen(function* () {
    const paths = yield* scratchPaths;
    const sessionId = yield* newSessionId;
    const first = yield* runClaudeTurn({
      configDir: paths[pair.start],
      prompt: rememberPrompt,
      sessionArgs: ["--session-id", sessionId],
    });
    const resumed = yield* runClaudeTurn({
      configDir: paths[pair.resume],
      prompt: recallPrompt,
      sessionArgs: ["--resume", sessionId],
    });
    const resumedWithSwitch = yield* runClaudeTurn({
      configDir: paths[pair.resume],
      prompt: recallPrompt,
      sessionArgs: ["--resume", sessionId, "--allow-account-switch"],
    });
    return {
      pair,
      sessionId,
      first,
      resumed,
      resumedWithSwitch,
      owners: yield* readTranscriptOwners(paths.claudeFirst, sessionId),
      requestsThatHoldTheWord: yield* readRequestsThatHoldTheWord(
        paths.claudeFirst,
        sessionId,
        rememberedWord,
      ),
      transcript: yield* readTranscript(paths.claudeFirst, sessionId),
    };
  }),

  "claude-5b-token-then-sign-in-on-second": ownerGuard({
    resumeFolder: "claudeSecond",
    startEnv: tokenEnv,
    resumeEnv: {},
  }),
  "claude-5c-token-then-sign-in": ownerGuard({
    resumeFolder: "claudeFirst",
    startEnv: tokenEnv,
    resumeEnv: {},
  }),
  "claude-5d-sign-in-then-token": ownerGuard({
    resumeFolder: "claudeFirst",
    startEnv: {},
    resumeEnv: tokenEnv,
  }),

  "claude-3b-write-through-link": Effect.gen(function* () {
    const paths = yield* scratchPaths;
    const serverName = "cogwork-1747-second";
    const mcp = (args: ReadonlyArray<string>) =>
      runHarnessCommand({
        command: "claude",
        args: ["mcp", ...args],
        env: { CLAUDE_CONFIG_DIR: paths.claudeSecond },
        cwd: paths.project,
        deadline: "30 seconds",
      }).pipe(
        Effect.map((result) => ({ exitCode: result.exitCode, stdout: result.stdout.trim().slice(0, 200) })),
      );
    const before = yield* readStateFile(paths.claudeSecond);
    const added = yield* mcp(["add", "--scope", "user", serverName, "--", "node", paths.markerServer]);
    const afterAdd = {
      second: yield* readStateFile(paths.claudeSecond),
      first: yield* readStateFile(paths.claudeFirst),
    };
    const removed = yield* mcp(["remove", "--scope", "user", serverName]);
    return {
      entryBefore: before.entry,
      added,
      entryOfSecondAfterAdd: afterAdd.second.entry,
      mcpServersOfSecondAfterAdd: afterAdd.second.mcpServers,
      mcpServersOfFirstAfterAdd: afterAdd.first.mcpServers,
      removed,
      entryOfSecondAfterRemove: (yield* readStateFile(paths.claudeSecond)).entry,
      mcpServersOfFirstAfterRemove: (yield* readStateFile(paths.claudeFirst)).mcpServers,
      secondFolder: yield* readAccountFolder(paths.claudeSecond),
    };
  }),

  "claude-6-two-processes": Effect.gen(function* () {
    const paths = yield* scratchPaths;
    const sessions = { first: yield* newSessionId, second: yield* newSessionId };
    const prompt = "Count from 1 to 20, one number on each line.";
    const turns = yield* Effect.all(
      {
        first: runClaudeTurn({
          configDir: paths[pair.start],
          prompt,
          sessionArgs: ["--session-id", sessions.first],
        }),
        second: runClaudeTurn({
          configDir: paths[pair.resume],
          prompt,
          sessionArgs: ["--session-id", sessions.second],
        }),
      },
      { concurrency: "unbounded" },
    );
    return {
      pair,
      turns,
      transcripts: {
        first: yield* readTranscript(paths.claudeFirst, sessions.first),
        second: yield* readTranscript(paths.claudeFirst, sessions.second),
      },
      stateFileFirst: yield* readStateFile(paths.claudeFirst),
      stateFileSecond: yield* readStateFile(paths.claudeSecond),
    };
  }),
};
