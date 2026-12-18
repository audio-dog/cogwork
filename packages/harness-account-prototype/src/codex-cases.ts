import * as Console from "effect/Console";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import * as Predicate from "effect/Predicate";
import { ChildProcessSpawner } from "effect/process/ChildProcessSpawner";
import * as Ref from "effect/Ref";
import * as Stream from "effect/Stream";

import {
  codexAccountFolderLayout,
  makeAccountFolder,
  readAccountFolder,
  readEntryState,
} from "./account-folder";
import { type CodexAppServer, openCodexAppServer, runCodexTurn, startCodexThread } from "./codex-app-server";
import { makeHarnessProcess, runHarnessCommand } from "./harness-command";
import { scratchPaths, setUpScratch } from "./scratch";

const signInDeadline = "20 minutes";

/** A report must not hold the email or the workspace of the person. */
const readAccount = Effect.fnUntraced(function* (server: CodexAppServer) {
  const read = yield* server.request("account/read", { refreshToken: false });
  if (!Predicate.isObject(read.account))
    return { account: null, requiresOpenaiAuth: read.requiresOpenaiAuth };
  return {
    account: {
      type: read.account.type,
      planType: read.account.planType,
      email: read.account.email === undefined || read.account.email === null ? null : "<present>",
    },
    requiresOpenaiAuth: read.requiresOpenaiAuth,
  };
});

const readAccountOf = (codexHome: string) =>
  openCodexAppServer(codexHome).pipe(Effect.flatMap(readAccount), Effect.scoped);

const readAuthFile = Effect.fnUntraced(function* (codexHome: string) {
  const fileSystem = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const filePath = path.join(codexHome, "auth.json");
  const state = yield* readEntryState(filePath);
  if (state.kind === "missing") return { entry: state.kind };
  const info = yield* fileSystem.stat(filePath);
  return { entry: state.kind, mode: (info.mode & 0o777).toString(8), modified: info.mtime };
});

const makeSecondFolder = (firstFolder: string, accountFolder: string) =>
  makeAccountFolder(codexAccountFolderLayout({ firstFolder, accountFolder }));

const describeUrl = (value: unknown) => {
  const url = typeof value === "string" ? URL.parse(value) : null;
  if (url === null) return undefined;
  return {
    origin: url.origin,
    pathname: url.pathname,
    parameters: [...url.searchParams.keys()],
    redirectUri: url.searchParams.get("redirect_uri"),
  };
};

type SignInType = "chatgpt" | "chatgptDeviceCode";

/**
 * Starts a sign-in on the app-server of one folder, as Cogwork must (HA-08). The script reads no
 * credential: it shows the link, and it waits for `account/login/completed`.
 */
const signInToCodex = Effect.fn("signInToCodex")(function* (
  codexHome: string,
  type: SignInType,
  mode: "complete" | "cancel",
) {
  const server = yield* openCodexAppServer(codexHome);
  const started = yield* server.request("account/login/start", { type });
  const link = type === "chatgpt" ? started.authUrl : started.verificationUrl;
  const response = {
    type: started.type,
    keys: Object.keys(started).toSorted(),
    link: describeUrl(link),
    userCodeLength: typeof started.userCode === "string" ? started.userCode.length : undefined,
  };
  if (mode === "cancel") {
    const cancelled = yield* server.request("account/login/cancel", { loginId: started.loginId });
    return { response, cancelled };
  }
  yield* Console.error(`[link for the browser] ${String(link)}`);
  if (typeof started.userCode === "string") yield* Console.error(`[code for the page] ${started.userCode}`);
  const completed = yield* server.waitForNotification(
    "account/login/completed",
    (params) => params.loginId === started.loginId,
    signInDeadline,
  );
  return {
    response,
    completed: { success: completed.params.success, error: completed.params.error ?? null },
    account: yield* readAccount(server),
    authFile: yield* readAuthFile(codexHome),
  };
}, Effect.scoped);

const rememberPrompt = "Remember the word plum-1747. Reply with the one word: ok";
const recallPrompt = "Which word did I ask you to remember? Reply with that word only.";

const keychainKeyOf = Effect.fnUntraced(function* (codexHome: string) {
  const fileSystem = yield* FileSystem.FileSystem;
  const canonical = yield* fileSystem.realPath(codexHome);
  const digest = yield* Effect.promise(() =>
    crypto.subtle.digest("SHA-256", new TextEncoder().encode(canonical)),
  );
  const hex = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `cli|${hex.slice(0, 16)}`;
});

/** `security find-generic-password` with no `-w` and no `-g` reads the attributes only, not the secret. */
const keychainEntryExists = Effect.fnUntraced(function* (codexHome: string) {
  const paths = yield* scratchPaths;
  const account = yield* keychainKeyOf(codexHome);
  const found = yield* runHarnessCommand({
    command: "security",
    args: ["find-generic-password", "-s", "Codex Auth", "-a", account],
    env: {},
    cwd: paths.project,
    deadline: "15 seconds",
  });
  return { account, exists: found.exitCode === 0 };
});

const keyringSignIn = Effect.fnUntraced(function* (codexHome: string) {
  const server = yield* openCodexAppServer(codexHome);
  yield* server.request("account/login/start", { type: "apiKey", apiKey: "sk-not-a-real-key-1747" });
  return {
    account: yield* readAccount(server),
    authFile: yield* readAuthFile(codexHome),
    keychain: yield* keychainEntryExists(codexHome),
  };
}, Effect.scoped);

const keyringSignOut = Effect.fnUntraced(function* (codexHome: string) {
  const server = yield* openCodexAppServer(codexHome);
  yield* server.request("account/logout", undefined);
  return { account: yield* readAccount(server), keychain: yield* keychainEntryExists(codexHome) };
}, Effect.scoped);

const signInSecond = (type: SignInType) =>
  Effect.gen(function* () {
    const paths = yield* scratchPaths;
    yield* makeSecondFolder(paths.codexFirst, paths.codexSecond);
    const authFileFirstBefore = yield* readAuthFile(paths.codexFirst);
    const signedIn = yield* signInToCodex(paths.codexSecond, type, "complete");
    return {
      ...signedIn,
      authFileFirstBefore,
      authFileFirst: yield* readAuthFile(paths.codexFirst),
      secondFolder: yield* readAccountFolder(paths.codexSecond),
    };
  });

export const codexCases = {
  "codex-sign-in-first": Effect.gen(function* () {
    const paths = yield* setUpScratch();
    return yield* signInToCodex(paths.codexFirst, "chatgpt", "complete");
  }),

  "codex-8-account-read": Effect.gen(function* () {
    const paths = yield* setUpScratch();
    const made = yield* makeSecondFolder(paths.codexFirst, paths.codexSecond);
    return {
      linked: made.linked,
      first: yield* readAccountOf(paths.codexFirst),
      second: yield* readAccountOf(paths.codexSecond),
      authFileFirst: yield* readAuthFile(paths.codexFirst),
      authFileSecond: yield* readAuthFile(paths.codexSecond),
      secondFolder: yield* readAccountFolder(paths.codexSecond),
    };
  }),

  "codex-9-device-code-start": Effect.gen(function* () {
    const paths = yield* scratchPaths;
    return yield* signInToCodex(paths.codexSecond, "chatgptDeviceCode", "cancel");
  }),

  "codex-9-sign-in-second": signInSecond("chatgpt"),
  "codex-9-sign-in-second-device-code": signInSecond("chatgptDeviceCode"),

  "codex-9-cli-login-second": Effect.gen(function* () {
    const spawner = yield* ChildProcessSpawner;
    const paths = yield* scratchPaths;
    yield* makeSecondFolder(paths.codexFirst, paths.codexSecond);
    const authFileFirstBefore = yield* readAuthFile(paths.codexFirst);
    const child = yield* spawner.spawn(
      makeHarnessProcess(
        {
          command: "codex",
          args: ["login"],
          env: { CODEX_HOME: paths.codexSecond },
          cwd: paths.project,
          deadline: signInDeadline,
        },
        "ignore",
      ),
    );
    const printed = yield* Ref.make<ReadonlyArray<string>>([]);
    const forward = (stream: typeof child.stdout, label: string) =>
      stream.pipe(
        Stream.decodeText(),
        Stream.splitLines,
        Stream.runForEach((line) =>
          Effect.gen(function* () {
            const address = line.trim();
            const isLink = address.startsWith("https://");
            yield* Ref.update(printed, (lines) => [
              ...lines,
              isLink ? `${label}: <link>` : `${label}: ${line}`,
            ]);
            yield* Console.error(isLink ? `[link for the browser] ${address}` : `[codex ${label}] ${line}`);
          }),
        ),
        Effect.ignore,
        Effect.forkScoped,
      );
    yield* forward(child.stdout, "stdout");
    yield* forward(child.stderr, "stderr");
    const exitCode = yield* child.exitCode.pipe(
      Effect.map(Number),
      Effect.timeoutOrElse({ duration: signInDeadline, orElse: () => Effect.succeed(-1) }),
    );
    return {
      exitCode,
      printed: yield* Ref.get(printed),
      account: yield* readAccountOf(paths.codexSecond),
      authFile: yield* readAuthFile(paths.codexSecond),
      authFileFirstBefore,
      authFileFirst: yield* readAuthFile(paths.codexFirst),
      secondFolder: yield* readAccountFolder(paths.codexSecond),
    };
  }).pipe(Effect.scoped),

  "codex-10-resume-on-second": Effect.gen(function* () {
    const paths = yield* scratchPaths;
    const first = yield* Effect.gen(function* () {
      const server = yield* openCodexAppServer(paths.codexFirst);
      const thread = yield* startCodexThread(server);
      return { ...thread, turn: yield* runCodexTurn(server, thread.threadId, rememberPrompt) };
    }).pipe(Effect.scoped);
    const second = yield* Effect.gen(function* () {
      const server = yield* openCodexAppServer(paths.codexSecond);
      const resumed = yield* server.request("thread/resume", { threadId: first.threadId });
      const resumedThread = Predicate.isObject(resumed.thread) ? resumed.thread : {};
      return {
        account: yield* readAccount(server),
        resumedThreadId: resumedThread.id,
        turn: yield* runCodexTurn(server, first.threadId, recallPrompt),
      };
    }).pipe(Effect.scoped);
    return { first, second, secondFolder: yield* readAccountFolder(paths.codexSecond) };
  }),

  "codex-11-two-processes": Effect.gen(function* () {
    const paths = yield* scratchPaths;
    const turnOn = (codexHome: string) =>
      Effect.gen(function* () {
        const server = yield* openCodexAppServer(codexHome);
        const thread = yield* startCodexThread(server);
        const turn = yield* runCodexTurn(
          server,
          thread.threadId,
          "Count from 1 to 20, one number on each line.",
        );
        return { threadId: thread.threadId, account: yield* readAccount(server), turn };
      }).pipe(Effect.scoped);
    return yield* Effect.all(
      { first: turnOn(paths.codexFirst), second: turnOn(paths.codexSecond) },
      { concurrency: "unbounded" },
    );
  }),

  "codex-12-keyring": Effect.gen(function* () {
    const paths = yield* setUpScratch();
    const made = yield* makeSecondFolder(paths.codexKeyringFirst, paths.codexKeyringSecond);
    const signedIn = {
      first: yield* keyringSignIn(paths.codexKeyringFirst),
      second: yield* keyringSignIn(paths.codexKeyringSecond),
    };
    const signedOut = {
      first: yield* keyringSignOut(paths.codexKeyringFirst),
      second: yield* keyringSignOut(paths.codexKeyringSecond),
    };
    return { linked: made.linked, signedIn, signedOut };
  }),
};
