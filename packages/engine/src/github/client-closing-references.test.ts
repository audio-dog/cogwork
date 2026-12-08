import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";

import { countingFetch } from "../testing/provider-request-counting";
import { GitHubClient } from "./client";
import { fetchLayer } from "./client-fixtures";
import { type FakeGitHub, type FakeGitHubItem, fakeGitHub } from "./request-count-fixtures";

const repo = { owner: "acme", name: "example", tokenEnv: "GITHUB_TOKEN" };
const openPulls = 500;
const changedPull = 240;

const pull = (number: number): FakeGitHubItem => ({
  number,
  createdAtMillis: number * 1_000,
  updatedAtMillis: number * 1_000,
  headSha: `head-${number}`,
  labels: [],
  blockers: [],
  closes: [number],
  comments: 0,
});

const repository = (): FakeGitHub => ({
  pulls: new Map(Array.from({ length: openPulls }, (_, index) => [index + 1, pull(index + 1)] as const)),
  issues: new Map(),
});

const closingReferencesAfterChange = (change: (pull: FakeGitHubItem) => FakeGitHubItem, reads: number) => {
  const github = repository();
  return Effect.gen(function* () {
    const client = yield* GitHubClient;
    const closingOfChangedPull = () =>
      client
        .listPulls(repo)
        .pipe(Effect.map((pulls) => pulls.find(({ number }) => number === changedPull)?.closingIssueNumbers));
    yield* closingOfChangedPull();
    const current = github.pulls.get(changedPull);
    if (current) github.pulls.set(changedPull, change(current));
    return yield* Effect.forEach(Array.from({ length: reads }), closingOfChangedPull, {
      concurrency: 1,
    });
  }).pipe(Effect.provide(fetchLayer(countingFetch(fakeGitHub(github)).fetch)));
};

describe("GitHub pull request closing references", () => {
  it.effect("reads the closing references of a pull request whose update time moved in the next read", () =>
    Effect.gen(function* () {
      const reads = yield* closingReferencesAfterChange(
        (current) => ({ ...current, closes: [7], updatedAtMillis: current.updatedAtMillis + 1 }),
        1,
      );

      assert.deepStrictEqual(reads, [[7]]);
    }),
  );

  it.effect("reads a closing reference that changed with no new update time within one rolling pass", () =>
    Effect.gen(function* () {
      const reads = yield* closingReferencesAfterChange((current) => ({ ...current, closes: [7] }), 5);

      assert.deepStrictEqual(reads.at(0), [changedPull]);
      assert.deepStrictEqual(reads.at(-1), [7]);
    }),
  );
});
