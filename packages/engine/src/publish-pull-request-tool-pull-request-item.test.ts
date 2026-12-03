import { keyOf } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";

import { publishWith, pullRequestItem } from "./publish-pull-request-tool-fixtures";
import { openPullRequest, runBranch } from "./pull-request-publication-fixtures";
import { memoryLayer as workflowArtifactStoreLayer } from "./workflow-artifact-store";

describe("publish-pull-request engine tool on a pull request Work item", () => {
  it.effect(
    "pushes to the Work item's pull request only when the branch is ahead, and opens nothing in the two cases",
    () =>
      Effect.gen(function* () {
        const onPullRequest = {
          item: pullRequestItem,
          existing: openPullRequest,
          remoteBranches: [runBranch],
        };

        const inSyncRound = yield* publishWith({ ...onPullRequest, divergence: { ahead: 0, behind: 0 } }, {});
        const aheadRound = yield* publishWith(onPullRequest, {});

        const samePullRequest = {
          status: "published",
          number: 1490,
          url: "https://github.com/owner/repo/pull/1490",
          base: "main",
          created: false,
          stack: null,
        };
        assert.deepStrictEqual(
          [inSyncRound, aheadRound].map(({ result, pushed, opened, artifacts }) => ({
            result,
            pushed,
            opened,
            artifacts: artifacts.map(({ kind, origin }) => ({ kind, writeKey: origin.writeKey })),
          })),
          [
            { result: samePullRequest, pushed: [], opened: [], artifacts: [] },
            {
              result: samePullRequest,
              pushed: [runBranch],
              opened: [],
              artifacts: [
                {
                  kind: "PullRequestUpdated",
                  writeKey: `${keyOf(pullRequestItem)}:implement:run-1445:publish-pull-request`,
                },
              ],
            },
          ],
        );
      }).pipe(Effect.provide(workflowArtifactStoreLayer)),
  );

  it.effect(
    "returns a failure and pushes nothing when the pull request is closed, not found, or on another branch",
    () =>
      Effect.gen(function* () {
        const cases = [
          { existing: undefined, reason: "pull request #1490 is closed or not found" },
          {
            existing: { ...openPullRequest, headBranch: "my-feature" },
            reason: `pull request #1490 has head my-feature, not this Run's branch ${runBranch}`,
          },
        ];

        const outcomes = yield* Effect.forEach(
          cases,
          ({ existing }) => publishWith({ item: pullRequestItem, existing }, {}),
          { concurrency: 1 },
        );

        assert.deepStrictEqual(
          outcomes,
          cases.map(({ reason }) => ({
            result: { status: "failed", step: "find", reason },
            pushed: [],
            opened: [],
            artifacts: [],
          })),
        );
      }).pipe(Effect.provide(workflowArtifactStoreLayer)),
  );
});
