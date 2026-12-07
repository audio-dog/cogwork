import { assert, describe, it, vi } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as HttpClient from "effect/http/HttpClient";
import type * as HttpClientRequest from "effect/http/HttpClientRequest";
import * as HttpClientResponse from "effect/http/HttpClientResponse";
import * as Layer from "effect/Layer";
import type * as Schema from "effect/Schema";
import { TestClock } from "effect/testing";

import * as RequestBudget from "../request-budget";
import { runCriticalCaller } from "../testing/request-caller";
import { layer as clientLayer, GitHubClient } from "./client";
import {
  configLayer,
  hangingResponse,
  jsonResponse,
  pageOf,
  repo,
  requestUrl,
  withFetchClient,
} from "./client-fixtures";

const pullResponse = (number: number) => ({
  number,
  title: `Pull ${number}`,
  html_url: `https://github.com/colonylabs/cogwork/pull/${number}`,
  user: { login: "cogwork[bot]" },
  head: {
    sha: `sha-${number}`,
    ref: `${number}-work-item`,
    repo: { full_name: "colonylabs/cogwork" },
  },
  author_association: "MEMBER",
});

const emptyClosingReferences = {
  data: {
    repository: {
      pullRequests: {
        pageInfo: { hasNextPage: false, endCursor: null },
        nodes: [],
      },
    },
  },
};

const pullPageLink = (page: number) =>
  `<https://api.github.com/repositories/1333127441/pulls?state=open&per_page=100&sort=updated&direction=desc&page=${page}>; rel="next"`;

const withHttpClient =
  (client: HttpClient.HttpClient) =>
  <A, E, R>(effect: Effect.Effect<A, E, R>) =>
    Effect.provide(
      effect,
      Layer.mergeAll(
        clientLayer.pipe(
          Layer.provide(Layer.succeed(HttpClient.HttpClient, client)),
          Layer.provide(RequestBudget.layer),
        ),
        configLayer,
        runCriticalCaller,
      ),
    );

const delayedJsonClient = (bodyOf: (request: HttpClientRequest.HttpClientRequest) => Schema.Json) => {
  const requests = vi.fn<
    (request: HttpClientRequest.HttpClientRequest) => HttpClientResponse.HttpClientResponse
  >((request) => HttpClientResponse.fromWeb(request, jsonResponse(bodyOf(request))));
  const client = HttpClient.make((request) =>
    Effect.void.pipe(
      Effect.delay("20 seconds"),
      Effect.map(() => requests(request)),
    ),
  );
  return { client, requests };
};

const afterPaginationDeadline = <A, E, R>(effect: Effect.Effect<A, E, R>) =>
  Effect.gen(function* () {
    const operation = yield* Effect.forkChild(effect);
    yield* TestClock.adjust("6 minutes");
    return yield* Fiber.join(operation);
  });

describe("GitHub client", () => {
  const check = (name: string) => ({
    name,
    status: "completed",
    conclusion: "failure",
    started_at: "2026-09-09T12:00:00Z",
    completed_at: "2026-09-09T12:01:00Z",
  });
  const firstCheckPage = Array.from({ length: 100 }, (_, index) => check(`check-${index + 1}`));
  const checkRunPagesFetch = vi.fn<typeof globalThis.fetch>((input) =>
    Promise.resolve(
      jsonResponse({ check_runs: pageOf(input) === "1" ? firstCheckPage : [check("check-101")] }),
    ),
  );

  it.effect("lists every check run across GitHub pages", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      const checks = yield* client.listCheckRuns(repo, "head-sha");

      assert.strictEqual(checks.length, 101);
      assert.strictEqual(checks.at(-1)?.name, "check-101");
      assert.deepStrictEqual(
        checkRunPagesFetch.mock.calls.map(([input]) => pageOf(input)),
        ["1", "2"],
      );
    }).pipe(withFetchClient(checkRunPagesFetch)),
  );

  const emptyBodyReferenceFetch = vi.fn<typeof globalThis.fetch>(() =>
    Promise.resolve(
      jsonResponse({
        data: {
          repository: {
            issue: {
              timelineItems: {
                pageInfo: { hasNextPage: false, endCursor: null },
                nodes: [
                  {
                    source: {
                      body: null,
                      merged: true,
                      repository: { nameWithOwner: "colonylabs/cogwork" },
                    },
                  },
                ],
              },
            },
          },
        },
      }),
    ),
  );

  it.effect("reads pull request references with an empty body", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;

      assert.deepStrictEqual(yield* client.issuePullReferences(repo, 416), [
        { body: "", merged: true, repository: "colonylabs/cogwork" },
      ]);
    }).pipe(withFetchClient(emptyBodyReferenceFetch)),
  );

  const headFilteredPullsFetch = vi.fn<typeof globalThis.fetch>((input) =>
    Promise.resolve(
      requestUrl(input).href.endsWith("/graphql") ? jsonResponse(emptyClosingReferences) : jsonResponse([]),
    ),
  );

  it.effect(
    "filters open pull requests by the exact repository head without loading closing references",
    () =>
      Effect.gen(function* () {
        const client = yield* GitHubClient;
        yield* client.listPulls(repo, "474-ready");
        const request = headFilteredPullsFetch.mock.calls
          .map(([input]) => requestUrl(input))
          .find((url) => url.pathname.endsWith("/pulls"));
        assert.strictEqual(headFilteredPullsFetch.mock.calls.length, 1);
        assert.strictEqual(request?.searchParams.get("head"), "colonylabs:474-ready");
        assert.strictEqual(request?.searchParams.get("state"), "open");
      }).pipe(withFetchClient(headFilteredPullsFetch)),
  );

  const firstPullPage = Array.from({ length: 100 }, (_, index) => pullResponse(index + 1));
  const pullPageResponse = (input: RequestInfo | URL) => {
    const url = requestUrl(input);
    if (url.pathname.endsWith("/graphql")) return jsonResponse(emptyClosingReferences);
    if (url.searchParams.get("page") === "2") return jsonResponse([pullResponse(100), pullResponse(101)]);
    return jsonResponse(firstPullPage, 200, { link: pullPageLink(2) });
  };
  const pullPagesFetch = vi.fn<typeof globalThis.fetch>((input) => Promise.resolve(pullPageResponse(input)));

  it.effect("lists every open pull request once across GitHub pages", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      const pulls = yield* client.listPulls(repo);

      assert.strictEqual(pulls.length, 101);
      assert.strictEqual(pulls.at(-1)?.number, 101);
    }).pipe(withFetchClient(pullPagesFetch)),
  );

  const stackedPull = pullResponse(1);
  const unstackedPull = pullResponse(2);
  const stackedPullsFetch = vi.fn<typeof globalThis.fetch>((input) =>
    Promise.resolve(
      requestUrl(input).pathname.endsWith("/graphql")
        ? jsonResponse(emptyClosingReferences)
        : jsonResponse([
            { ...stackedPull, stack: { id: 7, number: 3, size: 2, position: 1, base: "main" } },
            { ...unstackedPull, stack: null },
            pullResponse(3),
          ]),
    ),
  );

  it.effect("reads the GitHub stack of an open pull request, and no stack when it is null or absent", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      const pulls = yield* client.listPulls(repo);

      assert.deepStrictEqual(
        pulls.map(({ stack }) => stack),
        [{ number: 3, position: 1, size: 2 }, undefined, undefined],
      );
    }).pipe(withFetchClient(stackedPullsFetch)),
  );

  const openedPullFetch = vi.fn<typeof globalThis.fetch>(() =>
    Promise.resolve(
      jsonResponse({ number: 480, html_url: "https://github.com/colonylabs/cogwork/pull/480" }, 201),
    ),
  );

  it.effect("opens a pull request and returns its number and URL", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      const opened = yield* client.createPull(repo, {
        headBranch: "472-open-pull-request",
        baseBranch: "main",
        title: "Open pull requests from the engine",
        body: "Closes #472",
      });

      assert.deepStrictEqual(opened, {
        number: 480,
        url: "https://github.com/colonylabs/cogwork/pull/480",
      });
      assert.strictEqual(openedPullFetch.mock.calls.length, 1);
      const [input, init] = openedPullFetch.mock.calls[0] ?? [];
      assert.isDefined(input);
      const request = new Request(input, init);
      assert.strictEqual(request.method, "POST");
      assert.strictEqual(request.url, "https://api.github.com/repos/colonylabs/cogwork/pulls");
      assert.strictEqual(request.headers.get("authorization"), "Bearer test-token");
      assert.deepStrictEqual(yield* Effect.promise(() => request.json()), {
        head: "472-open-pull-request",
        base: "main",
        title: "Open pull requests from the engine",
        body: "Closes #472",
      });
    }).pipe(withFetchClient(openedPullFetch)),
  );

  const reviewedPull = pullResponse(480);
  const pullReviewResponse = (request: Request) => {
    if (request.headers.get("accept") === "application/vnd.github.v3.diff") {
      return new Response("diff --git a/src/index.ts b/src/index.ts\n");
    }
    if (request.url.endsWith("/compare/base-sha...head-sha")) {
      return jsonResponse({
        files: [
          {
            filename: "src/index.ts",
            status: "modified",
            additions: 1,
            deletions: 0,
            changes: 1,
            patch: "@@ -10,0 +11,1 @@\n+const answer = 42;",
          },
        ],
      });
    }
    return jsonResponse({
      ...reviewedPull,
      title: "Review this change",
      body: "Please review the implementation.",
      base: { sha: "base-sha", ref: "main" },
    });
  };
  const pullReviewFetch = vi.fn<typeof globalThis.fetch>((input, init) =>
    Promise.resolve(pullReviewResponse(new Request(input, init))),
  );

  it.effect("reads pull request description, diff, and changed files", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      const [pull, diff, files] = yield* Effect.all(
        [
          client.getPull(repo, 480),
          client.getPullDiff(repo, "base-sha", "head-sha"),
          client.listPullFiles(repo, "base-sha", "head-sha"),
        ],
        { concurrency: 1 },
      );

      assert.strictEqual(pull.title, "Review this change");
      assert.strictEqual(pull.body, "Please review the implementation.");
      assert.strictEqual(diff, "diff --git a/src/index.ts b/src/index.ts\n");
      assert.deepStrictEqual(files, [
        {
          path: "src/index.ts",
          status: "modified",
          additions: 1,
          deletions: 0,
          changes: 1,
          patch: "@@ -10,0 +11,1 @@\n+const answer = 42;",
        },
      ]);
      assert.deepStrictEqual(
        pullReviewFetch.mock.calls.map(([input, init]) => new Request(input, init).url),
        [
          "https://api.github.com/repos/colonylabs/cogwork/pulls/480",
          "https://api.github.com/repos/colonylabs/cogwork/compare/base-sha...head-sha",
          "https://api.github.com/repos/colonylabs/cogwork/compare/base-sha...head-sha",
        ],
      );
    }).pipe(withFetchClient(pullReviewFetch)),
  );

  const rejectedPullFetch = vi.fn<typeof globalThis.fetch>(() => Promise.resolve(jsonResponse({}, 422)));

  it.effect("surfaces a rejected pull request write as a typed error", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      const error = yield* Effect.flip(
        client.createPull(repo, {
          headBranch: "472-open-pull-request",
          baseBranch: "main",
          title: "Open pull requests from the engine",
          body: "Closes #472",
        }),
      );
      assert.strictEqual(error.reason, "unavailable");
      assert.strictEqual(rejectedPullFetch.mock.calls.length, 1);
    }).pipe(withFetchClient(rejectedPullFetch)),
  );

  const stalledPullResponse = vi
    .fn<() => Response>()
    .mockReturnValueOnce(hangingResponse("{", 201))
    .mockReturnValue(
      jsonResponse([{ number: 480, html_url: "https://github.com/colonylabs/cogwork/pull/480" }]),
    );
  const stalledPullFetch = vi.fn<typeof globalThis.fetch>(() => Promise.resolve(stalledPullResponse()));

  it.effect("recovers an accepted pull request when its response body stalls", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      const operation = yield* Effect.forkChild(
        client.createPull(repo, {
          headBranch: "472-open-pull-request",
          baseBranch: "main",
          title: "Open pull requests from the engine",
          body: "Closes #472",
        }),
      );
      yield* TestClock.adjust("1 minute");
      assert.deepStrictEqual(yield* Fiber.join(operation), {
        number: 480,
        url: "https://github.com/colonylabs/cogwork/pull/480",
      });
      assert.strictEqual(stalledPullFetch.mock.calls.length, 2);
      const requests = stalledPullFetch.mock.calls.map(([input, init]) => new Request(input, init));
      assert.deepStrictEqual(
        requests.map((request) => request.method),
        ["POST", "GET"],
      );
      assert.strictEqual(
        requests[1]?.url,
        "https://api.github.com/repos/colonylabs/cogwork/pulls?state=open&head=colonylabs%3A472-open-pull-request&base=main&per_page=1",
      );
    }).pipe(withFetchClient(stalledPullFetch)),
  );

  const repeatedClosingReferencePage = {
    data: {
      repository: {
        pullRequests: {
          pageInfo: { hasNextPage: true, endCursor: "same-cursor" },
          nodes: [],
        },
      },
    },
  };
  const { client: slowClosingReferenceClient } = delayedJsonClient((request) =>
    request.url.endsWith("/graphql") ? repeatedClosingReferencePage : [],
  );

  it.effect("bounds pull closing-reference pagination as one operation", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      const error = yield* afterPaginationDeadline(Effect.flip(client.listPulls(repo)));
      assert.strictEqual(error.reason, "unavailable");
      assert.include(error.message, "pagination timed out");
    }).pipe(withHttpClient(slowClosingReferenceClient)),
  );

  const endlessPullPage = (request: HttpClientRequest.HttpClientRequest) => {
    const currentPage = Number(new URL(request.url).searchParams.get("page") ?? "1");
    return HttpClientResponse.fromWeb(
      request,
      jsonResponse([pullResponse(currentPage)], 200, { link: pullPageLink(currentPage + 1) }),
    );
  };
  const slowEndlessPullClient = HttpClient.make((request) =>
    Effect.void.pipe(
      Effect.delay("20 seconds"),
      Effect.map(() => endlessPullPage(request)),
    ),
  );

  it.effect("fails an open-pull pagination timeout without returning a partial page", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      const error = yield* afterPaginationDeadline(Effect.flip(client.listPulls(repo)));
      assert.strictEqual(error.reason, "unavailable");
      assert.include(error.message, "pagination timed out");
    }).pipe(withHttpClient(slowEndlessPullClient)),
  );

  const repeatedPullLinkFetch = vi.fn<typeof globalThis.fetch>(() =>
    Promise.resolve(jsonResponse([pullResponse(1)], 200, { link: pullPageLink(2) })),
  );

  it.effect("rejects a repeated open-pull pagination link", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      const error = yield* Effect.flip(client.listPulls(repo));
      assert.strictEqual(error.reason, "unavailable");
      assert.include(error.message, "repeated next link");
    }).pipe(withFetchClient(repeatedPullLinkFetch)),
  );
});
