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
        const onPullRequest = { item: pullRequestItem, existing: openPullRequest, remoteBranches: [runBranch] };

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
          [aheadRound, inSyncRound].map(({ result, pushed, opened, artifacts }) => ({
            result,
            pushed,
            opened,
            artifacts: artifacts.length,
          })),
          [
            { result: samePullRequest, pushed: [runBranch], opened: [], artifacts: 1 },
            { result: samePullRequest, pushed: [], opened: [], artifacts: 0 },
          ],
        );
        assert.deepStrictEqual(
          aheadRound.artifacts.map(({ kind, origin }) => ({ kind, writeKey: origin.writeKey })),
          [
            {
              kind: "PullRequestUpdated",
              writeKey: `${keyOf(pullRequestItem)}:implement:run-1445:publish-pull-request`,
            },
          ],
        );
      }).pipe(Effect.provide(workflowArtifactStoreLayer)),
  );

  it.effect("returns a failure and pushes nothing when the Work item's pull request is closed or not found", () =>
    Effect.gen(function* () {
      const published = yield* publishWith({ item: pullRequestItem }, {});

      assert.deepStrictEqual(published, {
        result: {
          status: "failed",
          step: "find",
          reason: "pull request #1490 is closed or not found, so the tool pushes nothing",
        },
        pushed: [],
        opened: [],
        artifacts: [],
      });
    }).pipe(Effect.provide(workflowArtifactStoreLayer)),
  );
});
