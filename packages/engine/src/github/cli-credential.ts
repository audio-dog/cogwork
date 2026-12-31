import * as Cache from "effect/Cache";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import type * as PlatformError from "effect/PlatformError";
import * as Predicate from "effect/Predicate";
import * as ChildProcess from "effect/process/ChildProcess";
import type * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";
import * as Redacted from "effect/Redacted";
import * as Ref from "effect/Ref";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";

import { CredentialError } from "../connections/credential-store";

const commandDeadline = "10 seconds";
const successLifetime = Duration.minutes(10);
const capacity = 1;
const outputLimit = 65_536;
const loginRequired = "Run `gh auth login` and retry";
const entryFields = "{login, state, error}";
const activeStatusQuery = `[(.hosts["github.com"] // [])[] | select(.active == true) | ${entryFields}]`;
const encodeJqString = Schema.encodeEffect(Schema.fromJsonString(Schema.String));
const accountStatusQuery = (account: string) =>
  encodeJqString(account.toLowerCase()).pipe(
    Effect.orDie,
    Effect.map(
      (login) =>
        `[(.hosts["github.com"] // [])[] | select((.login | ascii_downcase) == ${login}) | ${entryFields}]`,
    ),
  );

const AuthEntry = Schema.Struct({
  login: Schema.String,
  state: Schema.String,
  error: Schema.NullOr(Schema.String),
});
type AuthEntry = typeof AuthEntry.Type;
const decodeAuthEntries = Schema.decodeUnknownEffect(Schema.fromJsonString(Schema.Array(AuthEntry)));

const failure = (account: string, message: string) =>
  new CredentialError({ account, message, retryable: false });

const retryableFailure = (account: string, message: string) =>
  new CredentialError({ account, message, retryable: true });

const firstLineLimit = 200;
const firstLine = (output: string) => output.split("\n", 1)[0]?.slice(0, firstLineLimit) || "no output";

const exitFailure = (account: string, result: Captured) =>
  failure(account, `GitHub CLI (\`gh\`) exited with code ${result.exitCode}: ${firstLine(result.stderr)}`);

// `gh auth status` reports a failed check in the entry's `error` text, not in its exit code: an HTTP
// refusal reads `HTTP <status>: <message>`, and a request that never got a response reads
// `Get "<url>": <cause>` (Go's url.Error).
const statusFailures: ReadonlyArray<{
  readonly matches: (entry: AuthEntry) => boolean;
  readonly message: (detail: string) => string;
  readonly retryable: boolean;
}> = [
  { matches: (entry) => entry.state === "refresh_expired", message: () => loginRequired, retryable: false },
  {
    matches: (entry) => /rate limit|^HTTP 429/i.test(entry.error ?? ""),
    message: (detail) => `GitHub CLI (\`gh\`) is rate-limited by GitHub: ${detail}`,
    retryable: true,
  },
  {
    matches: (entry) => entry.state === "timeout" || /^[A-Z][a-z]+ "https?:\/\//.test(entry.error ?? ""),
    message: (detail) => `GitHub CLI (\`gh\`) could not reach GitHub: ${detail}`,
    retryable: true,
  },
];

const statusFailure = (account: string, entry: AuthEntry) => {
  const detail = entry.error ?? entry.state;
  const known = statusFailures.find((candidate) => candidate.matches(entry));
  if (!known) return failure(account, `GitHub CLI (\`gh\`) could not check the account: ${detail}`);
  return new CredentialError({ account, message: known.message(detail), retryable: known.retryable });
};

const processFailure = (account: string, error: PlatformError.PlatformError | CredentialError) => {
  if (Predicate.isTagged(error, "CredentialError")) return error;
  return failure(
    account,
    Predicate.isTagged(error.reason, "NotFound")
      ? "GitHub CLI (`gh`) not found"
      : "GitHub CLI (`gh`) could not run",
  );
};

const collectOutput = (account: string, stream: Stream.Stream<Uint8Array, PlatformError.PlatformError>) =>
  Stream.runFoldEffect(
    stream,
    () => Buffer.alloc(0),
    (buffer, chunk) =>
      Effect.succeed(Buffer.concat([buffer, chunk])).pipe(
        Effect.filterOrFail(
          (combined) => combined.length <= outputLimit,
          () => failure(account, "GitHub CLI (`gh`) output exceeds 64 KiB"),
        ),
      ),
  ).pipe(Effect.map((output) => output.toString("utf8").trim()));

const capture = (
  spawner: ChildProcessSpawner.ChildProcessSpawner["Service"],
  account: string,
  args: ReadonlyArray<string>,
) =>
  spawner.spawn(ChildProcess.make("gh", [...args], { forceKillAfter: "1 second" })).pipe(
    Effect.flatMap((handle) =>
      Effect.all(
        {
          stdout: collectOutput(account, handle.stdout),
          stderr: collectOutput(account, handle.stderr),
          exitCode: handle.exitCode,
        },
        { concurrency: "unbounded" },
      ),
    ),
    Effect.scoped,
    Effect.mapError((error) => processFailure(account, error)),
    Effect.timeoutOrElse({
      duration: commandDeadline,
      orElse: () => retryableFailure(account, `GitHub CLI (\`gh\`) timed out after ${commandDeadline}`),
    }),
  );

type Captured = Effect.Success<ReturnType<typeof capture>>;

const requireOutput = Effect.fn("github.cliCredential.requireOutput")(function* (
  account: string,
  result: Captured,
) {
  if (result.exitCode !== 0) return yield* exitFailure(account, result);
  if (result.stdout === "") return yield* failure(account, loginRequired);
  return result.stdout;
});

const authenticatedLogin = Effect.fn("github.cliCredential.authenticatedLogin")(function* (
  account: string,
  result: Captured,
) {
  if (result.exitCode !== 0) return yield* exitFailure(account, result);
  const entries = yield* decodeAuthEntries(result.stdout).pipe(
    Effect.mapError(() => failure(account, "GitHub CLI (`gh`) printed an unreadable auth status")),
  );
  const entry = entries.find((candidate) => candidate.state === "success") ?? entries[0];
  if (!entry) return yield* failure(account, loginRequired);
  if (entry.state !== "success") return yield* statusFailure(account, entry);
  return entry.login;
});

const acquisitionLifetime = (exit: Exit.Exit<Redacted.Redacted<string>, CredentialError>) =>
  Exit.isSuccess(exit) ? successLifetime : Duration.zero;

export const makeCliCredentialSource = Effect.fn("github.cliCredential.make")(function* (
  spawner: ChildProcessSpawner.ChildProcessSpawner["Service"],
) {
  const lastWorkingTokens = yield* Ref.make<ReadonlyMap<string, Redacted.Redacted<string>>>(new Map());
  const loadToken = Effect.fn("github.cliCredential.loadToken")(function* (account: string) {
    const result = yield* capture(spawner, account, [
      "auth",
      "token",
      "--hostname",
      "github.com",
      "--user",
      account,
    ]);
    return Redacted.make(yield* requireOutput(account, result));
  });
  const readToken = (account: string, accountSelector: ReadonlyArray<string>, query: string) =>
    capture(spawner, account, [
      "auth",
      "status",
      "--hostname",
      "github.com",
      ...accountSelector,
      "--json",
      "hosts",
      "--jq",
      query,
    ]).pipe(
      Effect.flatMap((result) => authenticatedLogin(account, result)),
      Effect.flatMap(loadToken),
    );
  const rememberToken = (account: string, token: Redacted.Redacted<string>) =>
    Ref.update(lastWorkingTokens, (tokens) => new Map(tokens).set(account, token));
  const dropToken = (account: string) =>
    Ref.update(lastWorkingTokens, (tokens) => new Map([...tokens].filter(([key]) => key !== account)));
  const lastWorkingToken = Effect.fn("github.cliCredential.lastWorkingToken")(function* (
    account: string,
    error: CredentialError,
  ) {
    const token = (yield* Ref.get(lastWorkingTokens)).get(account);
    if (!token) return yield* error;
    yield* Effect.logWarning("GitHub CLI status read failed; the last working token stays in use", {
      cause: error.message,
    });
    return token;
  });
  const load = Effect.fn("github.cliCredential.acquire")(function* (account: string) {
    return yield* readToken(account, [], yield* accountStatusQuery(account)).pipe(
      Effect.tap((token) => rememberToken(account, token)),
      Effect.tapError((error) => (error.retryable ? Effect.void : dropToken(account))),
      Effect.catchIf(
        (error) => error.retryable,
        (error) => lastWorkingToken(account, error),
      ),
    );
  });
  const cache = yield* Cache.makeWith(load, { capacity, timeToLive: acquisitionLifetime });
  return {
    acquire: (account: string) => Cache.get(cache, account),
    forget: (account: string) => Cache.invalidate(cache, account).pipe(Effect.andThen(dropToken(account))),
    discover: readToken("github.com", ["--active"], activeStatusQuery),
  };
});
