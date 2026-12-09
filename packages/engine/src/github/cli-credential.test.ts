import { assert, describe, it } from "@effect/vitest";
import * as Context from "effect/Context";
import * as Data from "effect/Data";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as PlatformError from "effect/PlatformError";
import * as ChildProcess from "effect/process/ChildProcess";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";
import * as Redacted from "effect/Redacted";
import * as Ref from "effect/Ref";
import * as Result from "effect/Result";
import * as Sink from "effect/Sink";
import * as Stream from "effect/Stream";
import { TestClock } from "effect/testing";

import { makeCliCredentialSource } from "./cli-credential";

const { Exited } = Data.taggedEnum<ChildProcessSpawner.ExitStatus>();

type SystemErrorReason = Data.TaggedEnum<{
  NotFound: Omit<ConstructorParameters<typeof PlatformError.SystemError>[0], "_tag">;
}>;
const SystemErrorReason = Data.taggedEnum<SystemErrorReason>();

const output = (value: string) => Stream.make(new TextEncoder().encode(value));

const handle = (exitCode: number, stdout = "", stderr = "") =>
  ChildProcessSpawner.makeHandle({
    pid: ChildProcessSpawner.ProcessId(1),
    stdin: Sink.drain,
    stdout: stdout === "" ? Stream.empty : output(stdout),
    stderr: stderr === "" ? Stream.empty : output(stderr),
    all: Stream.empty,
    exitCode: Effect.succeed(ChildProcessSpawner.ExitCode(exitCode)),
    exitStatus: Effect.succeed(Exited({ code: ChildProcessSpawner.ExitCode(exitCode) })),
    isRunning: Effect.succeed(false),
    kill: () => Effect.void,
    getInputFd: () => Sink.drain,
    getOutputFd: () => Stream.empty,
    unref: Effect.sync(() => Effect.void),
  });

const authEntry = (state: string, error: string) =>
  `[{"login":"octocat","state":"${state}","error":"${error.replaceAll('"', '\\"')}"}]`;
const loggedIn = '[{"login":"octocat","state":"success","error":null}]';

const respond = (command: string, status: string, token: string) =>
  command.includes("auth status") ? handle(0, status) : handle(0, `${token}\n`);

const commandText = (command: ChildProcess.Command) => {
  if (!ChildProcess.isStandardCommand(command)) throw new Error("expected a standard command");
  return [
    command.command,
    ...command.args.map((word) => (Redacted.isRedacted(word) ? "<redacted>" : word)),
  ].join(" ");
};

class SpawnedCommands extends Context.Service<SpawnedCommands, Ref.Ref<ReadonlyArray<string>>>()(
  "@cogwork/engine/github/cli-credential.test/SpawnedCommands",
) {
  static readonly layer = Layer.effect(SpawnedCommands, Ref.make<ReadonlyArray<string>>([]));
}

const spawnerLayer = (
  response: (command: string, attempt: number) => ChildProcessSpawner.ChildProcessHandle,
) =>
  Layer.effect(
    ChildProcessSpawner.ChildProcessSpawner,
    Effect.gen(function* () {
      const commands = yield* SpawnedCommands;
      const attempts = yield* Ref.make(0);
      const spawnRecorded = (text: string) =>
        Ref.update(commands, (current) => [...current, text]).pipe(
          Effect.andThen(Ref.updateAndGet(attempts, (current) => current + 1)),
          Effect.map((attempt) => response(text, attempt)),
        );
      return ChildProcessSpawner.make((command) => spawnRecorded(commandText(command)));
    }),
  ).pipe(Layer.provideMerge(SpawnedCommands.layer));

describe("GitHub CLI credential source", () => {
  it.effect("discovers the active github.com account before acquiring its token", () =>
    Effect.gen(function* () {
      const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
      const commands = yield* SpawnedCommands;
      const source = yield* makeCliCredentialSource(spawner);
      const token = yield* source.discover;

      assert.strictEqual(Redacted.value(token), "gho_secret");
      assert.deepStrictEqual(yield* Ref.get(commands), [
        'gh auth status --hostname github.com --active --json hosts --jq [(.hosts["github.com"] // [])[] | select(.active == true) | {login, state, error}]',
        "gh auth token --hostname github.com --user octocat",
      ]);
    }).pipe(
      Effect.provide(
        spawnerLayer((command) =>
          command.includes("auth status") ? handle(0, loggedIn) : handle(0, "gho_secret\n"),
        ),
      ),
    ),
  );

  it.effect("resolves stored casing before acquiring the fixed account token", () =>
    Effect.gen(function* () {
      const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
      const commands = yield* SpawnedCommands;
      const source = yield* makeCliCredentialSource(spawner);
      const token = yield* source.acquire("OctoCat");

      assert.strictEqual(Redacted.value(token), "fixed-token");
      assert.deepStrictEqual(yield* Ref.get(commands), [
        'gh auth status --hostname github.com --json hosts --jq [(.hosts["github.com"] // [])[] | select((.login | ascii_downcase) == "octocat") | {login, state, error}]',
        "gh auth token --hostname github.com --user octocat",
      ]);
    }).pipe(
      Effect.provide(
        spawnerLayer((command) =>
          command.includes("auth status") ? handle(0, loggedIn) : handle(0, "fixed-token\n"),
        ),
      ),
    ),
  );

  it.effect("does not cache a discovered token before GitHub verifies it", () =>
    Effect.gen(function* () {
      const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
      const source = yield* makeCliCredentialSource(spawner);

      const stale = yield* source.discover;
      const fresh = yield* source.discover;

      assert.strictEqual(Redacted.value(stale), "token-2");
      assert.strictEqual(Redacted.value(fresh), "token-4");
    }).pipe(
      Effect.provide(
        spawnerLayer((command, attempt) =>
          command.includes("auth status") ? handle(0, loggedIn) : handle(0, `token-${attempt}\n`),
        ),
      ),
    ),
  );

  it.effect("holds successful acquisition for ten minutes and shares concurrent work", () =>
    Effect.gen(function* () {
      const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
      const source = yield* makeCliCredentialSource(spawner);
      const first = yield* Effect.all([source.acquire("octocat"), source.acquire("octocat")], {
        concurrency: "unbounded",
      });
      yield* TestClock.adjust("9 minutes");
      const held = yield* source.acquire("octocat");
      yield* TestClock.adjust("1 minute");
      const refreshed = yield* source.acquire("octocat");

      assert.deepStrictEqual([...first, held, refreshed].map(Redacted.value), [
        "token-2",
        "token-2",
        "token-2",
        "token-4",
      ]);
    }).pipe(
      Effect.provide(
        spawnerLayer((command, attempt) =>
          command.includes("auth status") ? handle(0, loggedIn) : handle(0, `token-${attempt}\n`),
        ),
      ),
    ),
  );

  it.effect("forgets a held token after a verified re-connect", () =>
    Effect.gen(function* () {
      const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
      const source = yield* makeCliCredentialSource(spawner);
      const held = yield* source.acquire("octocat");
      const verified = yield* source.discover;
      yield* source.forget("octocat");
      const refreshed = yield* source.acquire("octocat");

      assert.deepStrictEqual([held, verified, refreshed].map(Redacted.value), [
        "token-2",
        "token-4",
        "token-6",
      ]);
    }).pipe(
      Effect.provide(
        spawnerLayer((command, attempt) =>
          command.includes("auth status") ? handle(0, loggedIn) : handle(0, `token-${attempt}\n`),
        ),
      ),
    ),
  );

  it.effect("does not hold a failed acquisition", () =>
    Effect.gen(function* () {
      const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
      const source = yield* makeCliCredentialSource(spawner);

      const failure = yield* Effect.flip(source.acquire("octocat"));
      const token = yield* source.acquire("octocat");

      assert.strictEqual(failure.message, "Run `gh auth login` and retry");
      assert.isFalse(failure.retryable);
      assert.strictEqual(Redacted.value(token), "fresh-token");
    }).pipe(
      Effect.provide(
        spawnerLayer((command, attempt) =>
          attempt === 1 ? handle(0, "[]") : respond(command, loggedIn, "fresh-token"),
        ),
      ),
    ),
  );

  it.effect("reports an absent GitHub CLI without exposing the process failure", () =>
    Effect.gen(function* () {
      const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
      const source = yield* makeCliCredentialSource(spawner);
      const failure = yield* Effect.flip(source.acquire("octocat"));

      assert.strictEqual(failure.message, "GitHub CLI (`gh`) not found");
    }).pipe(
      Effect.provide(
        Layer.succeed(
          ChildProcessSpawner.ChildProcessSpawner,
          ChildProcessSpawner.make(() =>
            Effect.fail(
              PlatformError.systemError(
                SystemErrorReason.NotFound({
                  module: "ChildProcess",
                  method: "spawn",
                  description: "sensitive host detail",
                }),
              ),
            ),
          ),
        ),
      ),
    ),
  );

  it.effect("reports an empty active login with the recovery command", () =>
    Effect.gen(function* () {
      const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
      const source = yield* makeCliCredentialSource(spawner);
      const failure = yield* Effect.flip(source.discover);

      assert.strictEqual(failure.message, "Run `gh auth login` and retry");
    }).pipe(Effect.provide(spawnerLayer(() => handle(0, "[]")))),
  );

  it.effect.each([
    {
      name: "a rate limit",
      entry: authEntry("error", "HTTP 403: API rate limit exceeded for user ID 1. (https://api.github.com/)"),
      message:
        "GitHub CLI (`gh`) is rate-limited by GitHub: HTTP 403: API rate limit exceeded for user ID 1. (https://api.github.com/)",
      retryable: true,
    },
    {
      name: "a failed connection",
      entry: authEntry(
        "error",
        'Get "https://api.github.com/": dial tcp: lookup api.github.com: no such host',
      ),
      message:
        'GitHub CLI (`gh`) could not reach GitHub: Get "https://api.github.com/": dial tcp: lookup api.github.com: no such host',
      retryable: true,
    },
    {
      name: "a timed-out check",
      entry: authEntry("timeout", "context deadline exceeded"),
      message: "GitHub CLI (`gh`) could not reach GitHub: context deadline exceeded",
      retryable: true,
    },
    {
      name: "a rejected token",
      entry: authEntry("error", "HTTP 401: Bad credentials (https://api.github.com/)"),
      message:
        "GitHub CLI (`gh`) could not check the account: HTTP 401: Bad credentials (https://api.github.com/)",
      retryable: false,
    },
    {
      name: "a removed refresh token",
      entry: authEntry("refresh_expired", "refresh token for github.com was rejected"),
      message: "Run `gh auth login` and retry",
      retryable: false,
    },
  ])("reports $name as its cause", ({ entry, message, retryable }) =>
    Effect.gen(function* () {
      const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
      const source = yield* makeCliCredentialSource(spawner);
      const failure = yield* Effect.flip(source.acquire("octocat"));

      assert.strictEqual(failure._tag, "CredentialError");
      assert.strictEqual(failure.message, message);
      assert.strictEqual(failure.retryable, retryable);
    }).pipe(Effect.provide(spawnerLayer(() => handle(0, entry)))),
  );

  const rateLimited = authEntry("error", "HTTP 403: API rate limit exceeded for user ID 1.");
  const rateLimitedMessage =
    "GitHub CLI (`gh`) is rate-limited by GitHub: HTTP 403: API rate limit exceeded for user ID 1.";
  const failureMessage = (result: Result.Result<unknown, { readonly message: string }>) =>
    Result.isFailure(result) ? result.failure.message : "succeeded";

  it.effect("keeps the last working token through a rate-limited status read until it is forgotten", () =>
    Effect.gen(function* () {
      const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
      const commands = yield* SpawnedCommands;
      const source = yield* makeCliCredentialSource(spawner);
      const working = yield* source.acquire("octocat");
      yield* TestClock.adjust("10 minutes");
      const kept = yield* source.acquire("octocat");
      yield* source.forget("octocat");
      const afterForget = yield* Effect.result(source.acquire("octocat"));

      assert.deepStrictEqual([working, kept].map(Redacted.value), ["token-2", "token-2"]);
      assert.strictEqual(failureMessage(afterForget), rateLimitedMessage);
      assert.strictEqual((yield* Ref.get(commands)).length, 4);
    }).pipe(
      Effect.provide(
        spawnerLayer((command, attempt) =>
          respond(command, attempt === 1 ? loggedIn : rateLimited, `token-${attempt}`),
        ),
      ),
    ),
  );

  it.effect("drops the last working token once gh reports the account logged out", () =>
    Effect.gen(function* () {
      const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
      const source = yield* makeCliCredentialSource(spawner);
      yield* source.acquire("octocat");
      yield* TestClock.adjust("10 minutes");
      const loggedOut = yield* Effect.result(source.acquire("octocat"));
      const afterLogout = yield* Effect.result(source.acquire("octocat"));

      assert.strictEqual(failureMessage(loggedOut), "Run `gh auth login` and retry");
      assert.strictEqual(failureMessage(afterLogout), rateLimitedMessage);
    }).pipe(
      Effect.provide(
        spawnerLayer((command, attempt) =>
          respond(command, [loggedIn, "", "[]", rateLimited][attempt - 1] ?? rateLimited, `token-${attempt}`),
        ),
      ),
    ),
  );

  it.effect("reports a failed token read with the first line of its output", () =>
    Effect.gen(function* () {
      const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
      const source = yield* makeCliCredentialSource(spawner);
      const failure = yield* Effect.flip(source.acquire("octocat"));

      assert.strictEqual(failure._tag, "CredentialError");
      assert.strictEqual(failure.message, "GitHub CLI (`gh`) exited with code 1: keyring is locked");
    }).pipe(
      Effect.provide(
        spawnerLayer((command) =>
          command.includes("auth status") ? handle(0, loggedIn) : handle(1, "", "keyring is locked\ntrace"),
        ),
      ),
    ),
  );

  it.effect("bounds GitHub CLI output", () =>
    Effect.gen(function* () {
      const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
      const source = yield* makeCliCredentialSource(spawner);
      const failure = yield* Effect.flip(source.acquire("octocat"));

      assert.strictEqual(failure.message, "GitHub CLI (`gh`) output exceeds 64 KiB");
    }).pipe(Effect.provide(spawnerLayer(() => handle(0, "x".repeat(65_537))))),
  );
});
