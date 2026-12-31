import { issueTrackerErrorIsPermanent } from "@cogwork/contracts";
import { assert, describe, it, vi } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as Layer from "effect/Layer";
import * as Redacted from "effect/Redacted";
import { TestClock } from "effect/testing";

import {
  CredentialError,
  CredentialStore,
  type CredentialStoreService,
  make as makeCredentialStore,
  StoredConnectionCredential,
} from "../connections/credential-store";
import { connectionId } from "../connections/credential-store-fixtures";
import type { IssueTrackerError } from "../issue-tracker/issue-tracker";
import type { RequestCaller } from "../request-budget";
import { GitHubClient, type GitHubClientService } from "./client";
import {
  fetchLayer,
  hangingResponse,
  jsonResponse,
  repo,
  requestUrl,
  withFetchClient,
} from "./client-fixtures";

const controlledJsonResponse = (status: number) => {
  const body = Promise.withResolvers<ReadableStreamDefaultController<Uint8Array>>();
  const response = new Response(
    new ReadableStream<Uint8Array>({ start: (controller) => body.resolve(controller) }),
    { status, headers: { "content-type": "application/json" } },
  );
  return { body: body.promise, response };
};

const rejectedWrite = (status: number, reason: "auth" | "unavailable") => {
  const fetch = vi.fn<typeof globalThis.fetch>(() => Promise.resolve(jsonResponse({}, status)));
  return Effect.gen(function* () {
    const client = yield* GitHubClient;
    const error = yield* Effect.flip(client.createComment(repo, 287, "claim"));
    assert.strictEqual(error.reason, reason);
    assert.strictEqual(fetch.mock.calls.length, 1);
  }).pipe(withFetchClient(fetch));
};

const transientWrite = (
  firstStatus: number,
  write: (client: GitHubClientService) => Effect.Effect<void, IssueTrackerError, RequestCaller>,
) => {
  const status = vi.fn<() => number>().mockReturnValueOnce(firstStatus).mockReturnValue(201);
  const fetch = vi.fn<typeof globalThis.fetch>(() => Promise.resolve(jsonResponse({}, status())));
  return Effect.gen(function* () {
    const client = yield* GitHubClient;
    const operation = yield* Effect.forkChild(write(client));
    yield* TestClock.adjust("1 second");
    yield* Fiber.join(operation);
    assert.strictEqual(fetch.mock.calls.length, 2);
  }).pipe(withFetchClient(fetch));
};

describe("GitHub client", () => {
  const stalledReadResponse = vi
    .fn<() => Response>()
    .mockReturnValueOnce(hangingResponse("["))
    .mockReturnValue(jsonResponse([]));
  const stalledReadFetch = vi.fn<typeof globalThis.fetch>(() => Promise.resolve(stalledReadResponse()));

  it.effect("retries a read after its response body reaches the attempt deadline", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      const operation = yield* Effect.forkChild(client.listIssues(repo));
      yield* TestClock.adjust("1 minute");
      assert.strictEqual(stalledReadFetch.mock.calls.length, 2);
      assert.deepStrictEqual(yield* Fiber.join(operation), []);
    }).pipe(withFetchClient(stalledReadFetch)),
  );

  it.effect.each([
    {
      name: "a transient label removal",
      status: 503,
      write: (client: GitHubClientService) => client.removeLabel(repo, 287, "cogwork:claimed"),
    },
    {
      name: "an idempotent write rejected with a transient HTTP status",
      status: 408,
      write: (client: GitHubClientService) => client.editComment(repo, 287, "claim"),
    },
  ])("retries $name", ({ status, write }) => transientWrite(status, write));

  it.effect.each([
    { name: "a rejected write", status: 401, reason: "auth" },
    { name: "a permanent write failure", status: 422, reason: "unavailable" },
  ] as const)("does not retry $name", ({ status, reason }) => rejectedWrite(status, reason));

  const refusedWriteFetch = vi.fn<typeof globalThis.fetch>(() =>
    Promise.resolve(jsonResponse({ message: "Resource not accessible by integration" }, 403)),
  );

  it.effect("marks a refused write permanent", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      const error = yield* Effect.flip(client.createComment(repo, 287, "claim"));
      assert.strictEqual(error.reason, "unavailable");
      assert.strictEqual(error.retryable, false);
      assert.isTrue(issueTrackerErrorIsPermanent(error));
    }).pipe(withFetchClient(refusedWriteFetch)),
  );

  const throttledResponse = jsonResponse(
    { message: "You have exceeded a secondary rate limit. Please wait before retrying." },
    403,
  );
  const throttledWriteFetch = vi.fn<typeof globalThis.fetch>(() => Promise.resolve(throttledResponse));

  it.effect("keeps a throttled write non-permanent", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      const error = yield* Effect.flip(client.createComment(repo, 287, "claim"));
      assert.strictEqual(error.reason, "rate-limited");
      assert.isFalse(issueTrackerErrorIsPermanent(error));
    }).pipe(withFetchClient(throttledWriteFetch)),
  );

  const secondaryLimitResponse = vi
    .fn<() => Response>()
    .mockReturnValueOnce(
      jsonResponse(
        { message: "You have exceeded a secondary rate limit. Please wait before retrying." },
        403,
        { "x-ratelimit-reset": "4102444800" },
      ),
    )
    .mockReturnValue(jsonResponse());
  const secondaryLimitFetch = vi.fn<typeof globalThis.fetch>(() => Promise.resolve(secondaryLimitResponse()));

  it.effect("uses the default cooldown for a secondary limit without retry-after", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      yield* Effect.flip(client.createComment(repo, 287, "claim"));
      yield* TestClock.adjust("1 minute");
      yield* client.createComment(repo, 287, "claim");
      assert.strictEqual(secondaryLimitFetch.mock.calls.length, 2);
    }).pipe(withFetchClient(secondaryLimitFetch)),
  );

  const slowSecondaryLimit = controlledJsonResponse(403);
  const slowSecondaryLimitFetch = vi.fn<typeof globalThis.fetch>(() =>
    Promise.resolve(slowSecondaryLimit.response),
  );

  it.effect("waits for a slow secondary-limit response body", () =>
    Effect.gen(function* () {
      const controller = yield* Effect.promise(() => slowSecondaryLimit.body);
      const client = yield* GitHubClient;
      const operation = yield* Effect.forkChild(client.createComment(repo, 287, "claim"));
      yield* TestClock.adjust("2 seconds");
      controller.enqueue(
        new TextEncoder().encode(
          '{"message":"You have exceeded a secondary rate limit. Please wait before retrying."}',
        ),
      );
      controller.close();
      const error = yield* Effect.flip(Fiber.join(operation));
      assert.strictEqual(error.reason, "rate-limited");
      assert.isFalse(issueTrackerErrorIsPermanent(error));
    }).pipe(withFetchClient(slowSecondaryLimitFetch)),
  );

  const unreadableForbiddenFetch = vi.fn<typeof globalThis.fetch>(() =>
    Promise.resolve(hangingResponse("{", 403, { "x-accepted-github-permissions": "issues=write" })),
  );

  it.effect("keeps an unreadable forbidden response non-permanent", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      const operation = yield* Effect.forkChild(client.createComment(repo, 287, "claim"));
      yield* TestClock.adjust("3 minutes");
      const error = yield* Effect.flip(Fiber.join(operation));
      assert.isFalse(issueTrackerErrorIsPermanent(error));
      assert.strictEqual(unreadableForbiddenFetch.mock.calls.length, 1);
    }).pipe(withFetchClient(unreadableForbiddenFetch)),
  );
});

describe("GitHub response cache", () => {
  const mebibytes = 1024 * 1024;

  const headOf = (input: RequestInfo | URL) => requestUrl(input).pathname.split("...").at(-1) ?? "";

  const compareFetch = (patchBytes: (head: string) => number) =>
    vi.fn<typeof globalThis.fetch>((input, init) =>
      Promise.resolve(
        new Request(input, init).headers.has("if-none-match")
          ? new Response(null, { status: 304 })
          : jsonResponse(
              {
                files: [
                  {
                    filename: "src/index.ts",
                    status: "modified",
                    additions: 1,
                    deletions: 0,
                    changes: 1,
                    patch: "x".repeat(patchBytes(headOf(input))),
                  },
                ],
              },
              200,
              { etag: `"${requestUrl(input).pathname}"` },
            ),
      ),
    );

  const conditionalReads = (fetch: ReturnType<typeof compareFetch>) =>
    fetch.mock.calls.map(([input, init]) => [
      headOf(input),
      new Request(input, init).headers.has("if-none-match"),
    ]);

  const readHeads = (heads: ReadonlyArray<string>) =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      return yield* Effect.forEach(heads, (head) => client.listPullFiles(repo, "base", head), {
        concurrency: 1,
      });
    });

  const overBudgetTogetherFetch = compareFetch(() => 12 * mebibytes);

  it.effect("evicts the least recently used response when the cache exceeds its byte budget", () =>
    Effect.gen(function* () {
      yield* readHeads(["a", "b", "a", "c", "a", "b"]);
      assert.deepStrictEqual(conditionalReads(overBudgetTogetherFetch), [
        ["a", false],
        ["b", false],
        ["a", true],
        ["c", false],
        ["a", true],
        ["b", false],
      ]);
    }).pipe(withFetchClient(overBudgetTogetherFetch)),
  );

  const tinyHeads = Array.from({ length: 10 }, (_, index) => `tiny-${index}`);
  const headroomForTinyBodiesNotTinyEntries = 4096;
  const overheadFetch = compareFetch((head) =>
    head === "large" ? 32 * mebibytes - headroomForTinyBodiesNotTinyEntries : 1,
  );

  it.effect("counts each entry's overhead, not only its body, against the byte budget", () =>
    Effect.gen(function* () {
      yield* readHeads(["large", ...tinyHeads, "large"]);
      assert.deepStrictEqual(conditionalReads(overheadFetch).at(-1), ["large", false]);
    }).pipe(withFetchClient(overheadFetch)),
  );

  const overBudgetAloneFetch = compareFetch((head) => (head === "large" ? 33 * mebibytes : 1));

  it.effect("returns a response larger than the byte budget without caching it", () =>
    Effect.gen(function* () {
      const reads = yield* readHeads(["small", "large", "large", "small"]);
      assert.strictEqual(reads[2]?.[0]?.patch?.length, 33 * mebibytes);
      assert.deepStrictEqual(conditionalReads(overBudgetAloneFetch), [
        ["small", false],
        ["large", false],
        ["large", false],
        ["small", true],
      ]);
    }).pipe(withFetchClient(overBudgetAloneFetch)),
  );

  const cliConnection = connectionId("github/octocat");

  const gitHubCliStore = (
    acquired: Effect.Effect<Redacted.Redacted<string>, CredentialError>,
    forget: (account: string) => Effect.Effect<void>,
    configured: StoredConnectionCredential = StoredConnectionCredential.cases.GitHubCli.make({
      connectionId: cliConnection,
    }),
  ) =>
    makeCredentialStore({
      stored: {
        load: Effect.succeed([]),
        save: () => Effect.void,
        loadConnectionCredentials: Effect.succeed([configured]),
      },
      githubCli: { discover: Effect.die("unexpected discovery"), acquire: () => acquired, forget },
    });

  const withGitHubCliClient =
    (store: CredentialStoreService, fetch: typeof globalThis.fetch) =>
    <A, E, R>(effect: Effect.Effect<A, E, R>) =>
      Effect.provide(effect, Layer.provide(fetchLayer(fetch), Layer.succeed(CredentialStore, store)));

  const unauthorizedFetch = vi.fn<typeof globalThis.fetch>(() => Promise.resolve(jsonResponse({}, 401)));

  const forgetRefused = vi.fn<(account: string) => Effect.Effect<void>>(() => Effect.void);

  it.effect("forgets the GitHub CLI token that GitHub refuses", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      const error = yield* Effect.flip(
        client.createComment({ ...repo, connectionId: cliConnection }, 287, "claim"),
      );

      assert.strictEqual(error.reason, "auth");
      assert.deepStrictEqual(forgetRefused.mock.calls, [["octocat"]]);
    }).pipe(
      withGitHubCliClient(
        gitHubCliStore(Effect.succeed(Redacted.make("refused-token")), forgetRefused),
        unauthorizedFetch,
      ),
    ),
  );

  const forgetRefusedLogin = vi.fn<(account: string) => Effect.Effect<void>>(() => Effect.void);

  it.effect("forgets the GitHub CLI token that GitHub refuses on the account login read", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      const error = yield* Effect.flip(client.authenticatedLogin({ ...repo, connectionId: cliConnection }));

      assert.strictEqual(error.reason, "auth");
      assert.deepStrictEqual(forgetRefusedLogin.mock.calls, [["octocat"]]);
    }).pipe(
      withGitHubCliClient(
        gitHubCliStore(Effect.succeed(Redacted.make("refused-token")), forgetRefusedLogin),
        unauthorizedFetch,
      ),
    ),
  );

  const forgetUnused = vi.fn<(account: string) => Effect.Effect<void>>(() => Effect.void);

  it.effect("keeps the GitHub CLI token when GitHub refuses a token from another source", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      const error = yield* Effect.flip(
        client.createComment({ ...repo, connectionId: cliConnection }, 287, "claim"),
      );

      assert.strictEqual(error.reason, "auth");
      assert.deepStrictEqual(forgetUnused.mock.calls, []);
    }).pipe(
      withGitHubCliClient(
        gitHubCliStore(
          Effect.die("unexpected GitHub CLI read"),
          forgetUnused,
          StoredConnectionCredential.cases.ApiKey.make({
            connectionId: cliConnection,
            key: Redacted.make("api-key"),
          }),
        ),
        unauthorizedFetch,
      ),
    ),
  );

  const rateLimitedCredential = new CredentialError({
    account: "octocat",
    message: "GitHub CLI (`gh`) is rate-limited by GitHub: HTTP 403: API rate limit exceeded",
    retryable: true,
  });

  it.effect("keeps a retryable credential failure out of the auth pause", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      const error = yield* Effect.flip(
        client.createComment({ ...repo, connectionId: cliConnection }, 287, "claim"),
      );

      assert.strictEqual(error.reason, "unavailable");
    }).pipe(
      withGitHubCliClient(
        gitHubCliStore(Effect.fail(rateLimitedCredential), () => Effect.void),
        unauthorizedFetch,
      ),
    ),
  );
});
