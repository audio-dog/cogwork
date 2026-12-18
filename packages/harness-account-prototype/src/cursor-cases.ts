import {
  Agent,
  Cursor,
  FileCredentialStore,
  InMemoryCredentialStore,
  JsonlLocalAgentStore,
} from "@cursor/sdk";
import * as Console from "effect/Console";
import * as DateTime from "effect/DateTime";
import type * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import * as Schema from "effect/Schema";

import { scratchPaths, setUpScratch } from "./scratch";

export class CursorSdkError extends Schema.TaggedError<CursorSdkError>()("CursorSdkError", {
  reason: Schema.Literals(["rejected", "timeout", "no-key"]),
  call: Schema.String,
  message: Schema.optional(Schema.String),
}) {}

const signInDeadline = "20 minutes";
const turnDeadline = "3 minutes";
const keyName = "Cogwork - prototype 1747 key B";

const callSdk = <A>(
  call: string,
  run: (signal: AbortSignal) => Promise<A>,
  deadline: Duration.Input = "60 seconds",
) =>
  Effect.tryPromise({
    try: run,
    catch: (cause) =>
      new CursorSdkError({
        reason: "rejected",
        call,
        message: cause instanceof Error ? cause.message : String(cause),
      }),
  }).pipe(
    Effect.timeoutOrElse({
      duration: deadline,
      orElse: () => Effect.fail(new CursorSdkError({ reason: "timeout", call })),
    }),
  );

const endDate = (expiresAtMs: number | undefined) =>
  expiresAtMs === undefined ? null : DateTime.formatIso(DateTime.makeUnsafe(expiresAtMs));

const readKey = Effect.fnUntraced(function* (storeFile: string) {
  const stored = yield* callSdk("FileCredentialStore.load", () => new FileCredentialStore(storeFile).load());
  if (stored === undefined) return yield* new CursorSdkError({ reason: "no-key", call: storeFile });
  return stored;
});

/** A report must not hold the email or the name of the person. */
const readUser = Effect.fnUntraced(function* (apiKey: string) {
  const user = yield* callSdk("Cursor.me", () => Cursor.me({ apiKey }));
  return {
    apiKeyName: user.apiKeyName,
    userId: user.userId,
    userEmail: user.userEmail === undefined ? null : "<present>",
    createdAt: user.createdAt,
  };
});

const runTurn = Effect.fnUntraced(function* (
  agent: Awaited<ReturnType<typeof Agent.create>>,
  prompt: string,
) {
  const result = yield* callSdk(
    "agent.send",
    async () => {
      const run = await agent.send(prompt);
      return run.wait();
    },
    turnDeadline,
  );
  return { status: result.status, error: result.error ?? null, reply: result.result?.slice(0, 300) };
});

export const cursorCases = {
  "cursor-13-sign-in-key-b": Effect.gen(function* () {
    const fileSystem = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const paths = yield* setUpScratch();
    const sdkFile = path.join(paths.home, ".cursor", "sdk", "auth.json");
    const sdkFileBefore = yield* fileSystem.exists(sdkFile);
    const pending = new InMemoryCredentialStore();
    const signedIn = yield* callSdk(
      "Cursor.auth.login",
      (signal) =>
        Cursor.auth.login({
          openBrowser: false,
          store: pending,
          signal,
          apiKeyName: keyName,
          onLoginUrl: (url) => console.error(`[link for the browser] ${url}`),
        }),
      signInDeadline,
    );
    yield* fileSystem.makeDirectory(path.dirname(paths.cursorKeyB), { recursive: true, mode: 0o700 });
    const stored = yield* callSdk("InMemoryCredentialStore.load", () => pending.load());
    if (stored === undefined)
      return yield* new CursorSdkError({ reason: "no-key", call: "Cursor.auth.login" });
    yield* callSdk("FileCredentialStore.save", () => new FileCredentialStore(paths.cursorKeyB).save(stored));
    return {
      resultKeys: Object.keys(signedIn).toSorted(),
      keyEnds: endDate(signedIn.apiKeyExpiresAtMs),
      email: signedIn.email === undefined ? null : "<present>",
      storedKeys: Object.keys(stored).toSorted(),
      sdkFileExists: { before: sdkFileBefore, after: yield* fileSystem.exists(sdkFile) },
      user: yield* readUser(signedIn.apiKey),
    };
  }),

  "cursor-13-two-keys": Effect.gen(function* () {
    const paths = yield* scratchPaths;
    const keyA = yield* readKey(paths.cursorKeyA);
    const keyB = yield* readKey(paths.cursorKeyB);
    return {
      keyA: { user: yield* readUser(keyA.apiKey), keyEnds: endDate(keyA.apiKeyExpiresAtMs) },
      keyB: { user: yield* readUser(keyB.apiKey), keyEnds: endDate(keyB.apiKeyExpiresAtMs) },
      keysAreDifferent: keyA.apiKey !== keyB.apiKey,
    };
  }),

  "cursor-14-resume-with-key-b": Effect.gen(function* () {
    const path = yield* Path.Path;
    const paths = yield* scratchPaths;
    const keyA = yield* readKey(paths.cursorKeyA);
    const keyB = yield* readKey(paths.cursorKeyB);
    const local = {
      cwd: paths.project,
      store: new JsonlLocalAgentStore(path.join(paths.root, "cursor", "agents")),
      settingSources: [],
      sandboxOptions: { enabled: false },
      autoReview: false,
    };
    const first = yield* Effect.gen(function* () {
      const agent = yield* callSdk("Agent.create", () =>
        Agent.create({ apiKey: keyA.apiKey, model: { id: "default" }, name: "prototype 1747", local }),
      );
      yield* Effect.addFinalizer(() => Effect.sync(() => agent.close()));
      return {
        agentId: agent.agentId,
        turn: yield* runTurn(agent, "Remember the word plum-1747. Reply with the one word: ok"),
      };
    }).pipe(Effect.scoped);
    yield* Console.error(`[cursor] the agent of key A is ${first.agentId}`);
    const second = yield* Effect.gen(function* () {
      const agent = yield* callSdk("Agent.resume", () =>
        Agent.resume(first.agentId, { apiKey: keyB.apiKey, model: { id: "default" }, local }),
      );
      yield* Effect.addFinalizer(() => Effect.sync(() => agent.close()));
      return {
        agentId: agent.agentId,
        turn: yield* runTurn(agent, "Which word did I ask you to remember? Reply with that word only."),
      };
    }).pipe(Effect.scoped);
    return { first, second };
  }),
};
