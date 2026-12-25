import { assert, describe, it, vi } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Result from "effect/Result";

import type { PullRequestState } from "../source-control";
import { GitHubClient } from "./client";
import { fetchLayer, jsonResponse, repo } from "./client-fixtures";

const readRefs = "GET https://api.github.com/repos/colonylabs/cogwork/git/matching-refs/heads/480-work-item";
const deleteRef = "DELETE https://api.github.com/repos/colonylabs/cogwork/git/refs/heads/480-work-item";
const requestLine = (request: Request) => `${request.method} ${request.url}`;

const deletesOnlyTheExactBranch = ({
  refs,
  requests,
}: {
  readonly refs: ReadonlyArray<string>;
  readonly requests: ReadonlyArray<string>;
}) => {
  const fetch = vi.fn<typeof globalThis.fetch>((input, init) =>
    Promise.resolve(
      new Request(input, init).method === "DELETE"
        ? new Response(null, { status: 204 })
        : jsonResponse(refs.map((ref) => ({ ref }))),
    ),
  );

  return Effect.gen(function* () {
    const client = yield* GitHubClient;
    yield* client.deleteBranch(repo, "480-work-item");

    assert.deepStrictEqual(
      fetch.mock.calls.map(([input, init]) => requestLine(new Request(input, init))),
      requests,
    );
  }).pipe(Effect.provide(fetchLayer(fetch)));
};

const readsContainment = ({ status, contains }: { readonly status: string; readonly contains: boolean }) => {
  const fetch = vi.fn<typeof globalThis.fetch>(() => Promise.resolve(jsonResponse({ status })));
  return Effect.gen(function* () {
    const client = yield* GitHubClient;

    assert.deepStrictEqual(
      [
        yield* client.containsCommit(repo, "head-sha", "merge-sha"),
        fetch.mock.calls.map(([input, init]) => requestLine(new Request(input, init))),
      ],
      [
        contains,
        ["GET https://api.github.com/repos/colonylabs/cogwork/compare/merge-sha...head-sha?per_page=1"],
      ],
    );
  }).pipe(Effect.provide(fetchLayer(fetch)));
};

describe("GitHub pull request reads", () => {
  const checkRunFetch = vi.fn<typeof globalThis.fetch>(() =>
    Promise.resolve(
      jsonResponse({
        check_runs: [
          {
            name: "format-and-lint",
            status: "completed",
            conclusion: "failure",
            started_at: "2026-11-18T12:00:00Z",
            completed_at: "2026-11-18T12:01:00Z",
            details_url: "https://github.com/colonylabs/cogwork/actions/runs/1",
            output: { title: "1 lint error", summary: "noUnusedImports in src/index.ts" },
          },
        ],
      }),
    ),
  );

  it.effect("reads the details URL, title, and summary of a check run", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      const [check] = yield* client.listCheckRuns(repo, "head-sha");

      assert.deepStrictEqual(
        [check?.detailsUrl, check?.outputTitle, check?.outputSummary],
        [
          "https://github.com/colonylabs/cogwork/actions/runs/1",
          "1 lint error",
          "noUnusedImports in src/index.ts",
        ],
      );
    }).pipe(Effect.provide(fetchLayer(checkRunFetch))),
  );

  const completedRun = {
    status: "completed",
    conclusion: "failure",
    started_at: "2026-11-18T12:00:00Z",
    completed_at: "2026-11-18T12:01:00Z",
  };
  const actionsCheckRunFetch = vi.fn<typeof globalThis.fetch>(() =>
    Promise.resolve(
      jsonResponse({
        check_runs: [
          { ...completedRun, id: 136510915743, name: "test", app: { slug: "github-actions" } },
          { ...completedRun, id: 42, name: "external-ci", app: { slug: "circleci-checks" } },
        ],
      }),
    ),
  );

  it.effect("identifies a check run from GitHub Actions by its job id", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      const checks = yield* client.listCheckRuns(repo, "head-sha");

      assert.deepStrictEqual(
        checks.map(({ name, actionsJobId }) => [name, actionsJobId]),
        [
          ["test", 136510915743],
          ["external-ci", null],
        ],
      );
    }).pipe(Effect.provide(fetchLayer(actionsCheckRunFetch))),
  );

  const jobLogFetch = vi.fn<typeof globalThis.fetch>(() =>
    Promise.resolve(
      new Response(
        [
          "2026-11-20T19:17:20.7817347Z  FAIL  src/index.test.ts > adds",
          "2026-11-20T19:17:20.7819334Z AssertionError: expected 3 to equal 4",
          "2026-11-20T19:17:21.2746667Z ##[error]Process completed with exit code 1.",
          "2026-11-20T19:17:22.2697674Z Cleaning up orphan processes",
        ].join("\n"),
        { status: 200, headers: { "content-type": "text/plain" } },
      ),
    ),
  );

  it.effect("reads a GitHub Actions job log once and returns its failure excerpt", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      const first = yield* client.getActionsJobLogExcerpt(repo, 136510915743);
      const second = yield* client.getActionsJobLogExcerpt(repo, 136510915743);

      assert.strictEqual(
        first,
        " FAIL  src/index.test.ts > adds\nAssertionError: expected 3 to equal 4\n##[error]Process completed with exit code 1.",
      );
      assert.strictEqual(second, first);
      assert.deepStrictEqual(
        jobLogFetch.mock.calls.map(([input]) => new Request(input).url),
        ["https://api.github.com/repos/colonylabs/cogwork/actions/jobs/136510915743/logs"],
      );
    }).pipe(Effect.provide(fetchLayer(jobLogFetch))),
  );

  const pullDetailFetch = vi.fn<typeof globalThis.fetch>(() =>
    Promise.resolve(
      jsonResponse({
        number: 480,
        title: "Review this change",
        body: "Please review the implementation.",
        user: { login: "cogwork[bot]" },
        head: { sha: "head-sha", ref: "480-work-item" },
        base: { sha: "base-sha", ref: "main" },
        mergeable_state: "dirty",
      }),
    ),
  );

  it.effect("reads the mergeable state and description of a pull request", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      const pull = yield* client.getPull(repo, 480);

      assert.deepStrictEqual(
        [pull.mergeableState, pull.body],
        ["dirty", "Please review the implementation."],
      );
    }).pipe(Effect.provide(fetchLayer(pullDetailFetch))),
  );

  const respondingWith = (response: Response) =>
    vi.fn<typeof globalThis.fetch>(() => Promise.resolve(response));

  const pullState = (fields: { readonly state: string; readonly merged: boolean }) => ({
    head: { ref: "1451-work-item" },
    base: { ref: "main" },
    merge_commit_sha: "test-merge-sha",
    merged_at: "2026-12-02T10:00:00Z",
    ...fields,
  });
  const branches = { headBranch: "1451-work-item", baseBranch: "main" };

  it.effect.each([
    {
      case: "reads an open pull request as open",
      response: jsonResponse(pullState({ state: "open", merged: false })),
      outcome: Result.succeed<PullRequestState>({ ...branches, state: "open" }),
    },
    {
      case: "reads a pull request closed without a merge as closed",
      response: jsonResponse(pullState({ state: "closed", merged: false })),
      outcome: Result.succeed<PullRequestState>({ ...branches, state: "closed" }),
    },
    {
      case: "reads a merged pull request as merged, with its merge commit",
      response: jsonResponse(pullState({ state: "closed", merged: true })),
      outcome: Result.succeed<PullRequestState>({
        ...branches,
        state: "merged",
        mergeCommit: "test-merge-sha",
        mergedAtMillis: Date.parse("2026-12-02T10:00:00Z"),
      }),
    },
    {
      case: "fails a failed read of a pull request state, and does not report closed",
      response: jsonResponse({ message: "Not Found" }, 404),
      outcome: Result.fail("unavailable: GitHub request failed (404)"),
    },
  ])("$case", ({ response, outcome }) =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      const result = yield* Effect.result(client.getPullState(repo, 1451));

      assert.deepStrictEqual(
        Result.mapError(result, ({ reason, message }) => `${reason}: ${message}`),
        outcome,
      );
    }).pipe(Effect.provide(fetchLayer(respondingWith(response)))),
  );

  it.effect.each([
    { status: "ahead", contains: true },
    { status: "identical", contains: true },
    { status: "behind", contains: false },
    { status: "diverged", contains: false },
  ])("reads a head whose compare with a commit is $status as containing it: $contains", readsContainment);

  it.effect.each([
    {
      case: "deletes a branch that exists",
      refs: ["refs/heads/480-work-item"],
      requests: [readRefs, deleteRef],
    },
    { case: "accepts a branch that is already gone", refs: [], requests: [readRefs] },
    {
      case: "keeps a branch that only shares the prefix",
      refs: ["refs/heads/480-work-item-2"],
      requests: [readRefs],
    },
  ])("$case", deletesOnlyTheExactBranch);
});

describe("GitHub pull request states", () => {
  const mergeOf = {
    OPEN: { mergedAt: null, mergeCommit: null },
    CLOSED: { mergedAt: null, mergeCommit: null },
    MERGED: { mergedAt: "2026-12-02T10:00:00Z", mergeCommit: { oid: "test-merge-sha" } },
  };
  const stateNode = (number: number, state: keyof typeof mergeOf) => ({
    number,
    state,
    headRefName: `${number}-work-item`,
    baseRefName: "main",
    ...mergeOf[state],
  });

  const statesFetch = vi.fn<typeof globalThis.fetch>(() =>
    Promise.resolve(
      jsonResponse({
        data: {
          repository: {
            pull0: stateNode(1450, "OPEN"),
            pull1: stateNode(1451, "CLOSED"),
            pull2: stateNode(1452, "MERGED"),
            pull3: null,
          },
        },
      }),
    ),
  );

  it.effect("reads the states of several pull requests in one request, and leaves out a missing one", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      const states = yield* client.getPullStates(repo, [1450, 1451, 1452, 1453]);

      assert.deepStrictEqual(
        [...states],
        [
          [1450, { headBranch: "1450-work-item", baseBranch: "main", state: "open" }],
          [1451, { headBranch: "1451-work-item", baseBranch: "main", state: "closed" }],
          [
            1452,
            {
              headBranch: "1452-work-item",
              baseBranch: "main",
              state: "merged",
              mergeCommit: "test-merge-sha",
              mergedAtMillis: Date.parse("2026-12-02T10:00:00Z"),
            },
          ],
        ],
      );
      assert.deepStrictEqual(
        statesFetch.mock.calls.map(([input, init]) => requestLine(new Request(input, init))),
        ["POST https://api.github.com/graphql"],
      );
    }).pipe(Effect.provide(fetchLayer(statesFetch))),
  );

  const emptyStatesFetch = vi.fn<typeof globalThis.fetch>(() =>
    Promise.resolve(jsonResponse({ data: { repository: {} } })),
  );

  it.effect("reads at most 100 pull request states in one request", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      yield* client.getPullStates(
        repo,
        Array.from({ length: 101 }, (_, index) => index + 1),
      );

      assert.strictEqual(emptyStatesFetch.mock.calls.length, 2);
    }).pipe(Effect.provide(fetchLayer(emptyStatesFetch))),
  );
});
