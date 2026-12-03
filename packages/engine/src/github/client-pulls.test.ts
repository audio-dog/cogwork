import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Result from "effect/Result";
import { vi } from "vitest";

import type { PullRequestState } from "../source-control";
import { GitHubClient } from "./client";
import { fetchLayer, jsonResponse, repo } from "./client-fixtures";

describe("GitHub pull request reads", () => {
  it.effect("reads the details URL, title, and summary of a check run", () => {
    const fetch = vi.fn<typeof globalThis.fetch>(() =>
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

    return Effect.gen(function* () {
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
    }).pipe(Effect.provide(fetchLayer(fetch)));
  });

  it.effect("identifies a check run from GitHub Actions by its job id", () => {
    const run = {
      status: "completed",
      conclusion: "failure",
      started_at: "2026-11-18T12:00:00Z",
      completed_at: "2026-11-18T12:01:00Z",
    };
    const fetch = vi.fn<typeof globalThis.fetch>(() =>
      Promise.resolve(
        jsonResponse({
          check_runs: [
            { ...run, id: 136510915743, name: "test", app: { slug: "github-actions" } },
            { ...run, id: 42, name: "external-ci", app: { slug: "circleci-checks" } },
          ],
        }),
      ),
    );

    return Effect.gen(function* () {
      const client = yield* GitHubClient;
      const checks = yield* client.listCheckRuns(repo, "head-sha");

      assert.deepStrictEqual(
        checks.map(({ name, actionsJobId }) => [name, actionsJobId]),
        [
          ["test", 136510915743],
          ["external-ci", null],
        ],
      );
    }).pipe(Effect.provide(fetchLayer(fetch)));
  });

  it.effect("reads a GitHub Actions job log once and returns its failure excerpt", () => {
    const fetch = vi.fn<typeof globalThis.fetch>(() =>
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

    return Effect.gen(function* () {
      const client = yield* GitHubClient;
      const first = yield* client.getActionsJobLogExcerpt(repo, 136510915743);
      const second = yield* client.getActionsJobLogExcerpt(repo, 136510915743);

      assert.strictEqual(
        first,
        " FAIL  src/index.test.ts > adds\nAssertionError: expected 3 to equal 4\n##[error]Process completed with exit code 1.",
      );
      assert.strictEqual(second, first);
      assert.deepStrictEqual(
        fetch.mock.calls.map(([input]) => new Request(input).url),
        ["https://api.github.com/repos/colonylabs/cogwork/actions/jobs/136510915743/logs"],
      );
    }).pipe(Effect.provide(fetchLayer(fetch)));
  });

  it.effect("reads the mergeable state and description of a pull request", () => {
    const fetch = vi.fn<typeof globalThis.fetch>(() =>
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

    return Effect.gen(function* () {
      const client = yield* GitHubClient;
      const pull = yield* client.getPull(repo, 480);

      assert.deepStrictEqual(
        [pull.mergeableState, pull.body],
        ["dirty", "Please review the implementation."],
      );
    }).pipe(Effect.provide(fetchLayer(fetch)));
  });

  const pullState = (fields: { readonly state: string; readonly merged: boolean }) => ({
    head: { ref: "1451-work-item" },
    base: { ref: "main" },
    merge_commit_sha: "test-merge-sha",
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
      }),
    },
    {
      case: "fails a failed read of a pull request state, and does not report closed",
      response: jsonResponse({ message: "Not Found" }, 404),
      outcome: Result.fail("unavailable: GitHub request failed (404)"),
    },
  ])("$case", ({ response, outcome }) => {
    const fetch = vi.fn<typeof globalThis.fetch>(() => Promise.resolve(response));

    return Effect.gen(function* () {
      const client = yield* GitHubClient;
      const result = yield* Effect.result(client.getPullState(repo, 1451));

      assert.deepStrictEqual(
        Result.mapError(result, ({ reason, message }) => `${reason}: ${message}`),
        outcome,
      );
    }).pipe(Effect.provide(fetchLayer(fetch)));
  });

  const readRefs =
    "GET https://api.github.com/repos/colonylabs/cogwork/git/matching-refs/heads/480-work-item";
  const deleteRef = "DELETE https://api.github.com/repos/colonylabs/cogwork/git/refs/heads/480-work-item";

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
  ])("$case", ({ refs, requests }) => {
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
        fetch.mock.calls.map(([input, init]) => {
          const request = new Request(input, init);
          return `${request.method} ${request.url}`;
        }),
        requests,
      );
    }).pipe(Effect.provide(fetchLayer(fetch)));
  });
});
