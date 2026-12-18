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
import { runHarnessCommand } from "./harness-command";
import {
  markerMcpServerName,
  markerSkillName,
  routerSettingsEnv,
  scratchPaths,
  setUpScratch,
} from "./scratch";

const turnDeadline = "3 minutes";
const turnModel = "haiku";

const parseJson = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};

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

interface ClaudeTurn {
  readonly configDir: string;
  readonly prompt: string;
  readonly sessionArgs: ReadonlyArray<string>;
  readonly env?: Record<string, string>;
}

const runClaudeTurn = Effect.fn("runClaudeTurn")(function* (turn: ClaudeTurn) {
  const paths = yield* scratchPaths;
  const result = yield* runHarnessCommand({
    command: "claude",
    args: [
      "-p",
      turn.prompt,
      "--output-format",
      "stream-json",
      "--verbose",
      "--model",
      turnModel,
      ...turn.sessionArgs,
    ],
    env: { CLAUDE_CONFIG_DIR: turn.configDir, ENABLE_CLAUDEAI_MCP_SERVERS: "false", ...turn.env },
    cwd: paths.project,
    deadline: turnDeadline,
  });
  const events = result.stdout.split("\n").map(parseJson).filter(Predicate.isObject);
  const init = events.find((event) => event.type === "system" && event.subtype === "init");
  const last = events.findLast((event) => event.type === "result");
  const mcpServers = Array.isArray(init?.mcp_servers) ? init.mcp_servers : [];
  const skills = Array.isArray(init?.skills) ? init.skills : [];
  return {
    exitCode: result.exitCode,
    stderr: result.stderr.trim().slice(0, 600),
    sessionId: last?.session_id ?? init?.session_id,
    apiKeySource: init?.apiKeySource,
    mcpServerCount: mcpServers.length,
    markerMcpServer: mcpServers.find(
      (server) => Predicate.isObject(server) && server.name === markerMcpServerName,
    ),
    markerSkillListed: skills.includes(markerSkillName),
    isError: last?.is_error,
    resultText: typeof last?.result === "string" ? last.result.slice(0, 300) : last?.result,
  };
});

const readTranscriptLines = Effect.fnUntraced(function* (firstFolder: string, sessionId: string) {
  const fileSystem = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const projects = path.join(firstFolder, "projects");
  const slugs = yield* fileSystem.readDirectory(projects).pipe(Effect.orElseSucceed(() => []));
  const candidates = slugs.map((slug) => path.join(projects, slug, `${sessionId}.jsonl`));
  const existing = yield* Effect.filter(candidates, (candidate) =>
    fileSystem.exists(candidate).pipe(Effect.orElseSucceed(() => false)),
  );
  const filePath = existing[0];
  if (filePath === undefined) return undefined;
  return (yield* fileSystem.readFileString(filePath)).split("\n").filter((line) => line.length > 0);
});

const readTranscriptOwners = Effect.fnUntraced(function* (firstFolder: string, sessionId: string) {
  const lines = (yield* readTranscriptLines(firstFolder, sessionId)) ?? [];
  const accounts = new Map<unknown, string>();
  return lines
    .map(parseJson)
    .filter(Predicate.isObject)
    .filter((entry) => entry.type === "session-owner" || entry.type === "api-request-route")
    .map((entry) => {
      if (entry.type === "api-request-route") return `route:${String(entry.credential)}`;
      const known = accounts.get(entry.accountUuid) ?? `account-${accounts.size + 1}`;
      accounts.set(entry.accountUuid, known);
      return `owner:${String(entry.via)}:${entry.accountUuid === undefined ? "none" : known}`;
    });
});

const readTranscript = Effect.fnUntraced(function* (firstFolder: string, sessionId: string) {
  const lines = yield* readTranscriptLines(firstFolder, sessionId);
  if (lines === undefined) return { found: false as const };
  const entries = lines.map(parseJson);
  const types = entries.filter(Predicate.isObject).map((entry) => String(entry.type));
  return {
    found: true as const,
    lines: lines.length,
    linesThatAreNotJson: entries.filter((entry) => entry === undefined).length,
    userEntries: types.filter((type) => type === "user").length,
    assistantEntries: types.filter((type) => type === "assistant").length,
  };
});

const newSessionId = Effect.sync(() => crypto.randomUUID());

const signIn = (folder: "claudeFirst" | "claudeSecond" | "claudeSeparate") =>
  Effect.gen(function* () {
    const paths = yield* setUpScratch();
    if (folder === "claudeSecond") yield* makeSecondFolder(paths.claudeFirst, paths.claudeSecond);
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

export const claudeCases = {
  "claude-sign-in-first": signIn("claudeFirst"),
  "claude-2-sign-in-second": signIn("claudeSecond"),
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
      configDir: paths.claudeFirst,
      prompt: "Remember the word plum-1747. Reply with the one word: ok",
      sessionArgs: ["--session-id", sessionId],
    });
    const question = "Which word did I ask you to remember? Reply with that word only.";
    const resumed = yield* runClaudeTurn({
      configDir: paths.claudeSecond,
      prompt: question,
      sessionArgs: ["--resume", sessionId],
    });
    const resumedWithSwitch = yield* runClaudeTurn({
      configDir: paths.claudeSecond,
      prompt: question,
      sessionArgs: ["--resume", sessionId, "--allow-account-switch"],
    });
    return {
      sessionId,
      first,
      resumed,
      resumedWithSwitch,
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
          configDir: paths.claudeFirst,
          prompt,
          sessionArgs: ["--session-id", sessions.first],
        }),
        second: runClaudeTurn({
          configDir: paths.claudeSecond,
          prompt,
          sessionArgs: ["--session-id", sessions.second],
        }),
      },
      { concurrency: "unbounded" },
    );
    return {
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
