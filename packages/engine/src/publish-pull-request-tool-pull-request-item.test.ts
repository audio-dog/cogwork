import { keyOf, WorkItemRef } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";

import { ownPullRequest, publishWith, urlOf } from "./publish-pull-request-tool-fixtures";
import { runBranch, workspace } from "./pull-request-publication-fixtures";
import { memoryLayer as workflowArtifactStoreLayer } from "./workflow-artifact-store";

const pullRequestItem = WorkItemRef.cases.PullRequest.make({ workspace: workspace.config.id, number: 1490 });
const itemWriteKey = `${keyOf(pullRequestItem)}:implement:run-1445:publish-pull-request`;

describe("publish-pull-request engine tool on a pull request Work item", () => {
  it.effect(
    "pushes to the Work item's pull request only when the branch is ahead, keeps its base, and opens nothing",
    () =>
      Effect.gen(function* () {
        const onPullRequest = {
          item: pullRequestItem,
          open: [ownPullRequest()],
          remoteBranches: [runBranch, "main"],
        };

        const inSyncRound = yield* publishWith({ ...onPullRequest, divergence: { ahead: 0, behind: 0 } }, {});
        const aheadRound = yield* publishWith(onPullRequest, {});

        const samePullRequest = {
          status: "published",
          number: 1490,
          url: urlOf(1490),
          headBranch: runBranch,
          baseBranch: "main",
          created: false,
          base: "main",
          stack: null,
        };
        assert.deepStrictEqual(
          [inSyncRound, aheadRound].map(({ result, pushed, writes, artifacts }) => ({
            result,
            pushed,
            writes,
            artifacts: artifacts.map(({ kind, origin }) => ({ kind, writeKey: origin.writeKey })),
          })),
          [
            {
              result: samePullRequest,
              pushed: [],
              writes: [],
              artifacts: [{ kind: "PullRequestUpdated", writeKey: `${itemWriteKey}:publication` }],
            },
            {
              result: samePullRequest,
              pushed: [runBranch],
              writes: [],
              artifacts: [
                { kind: "PullRequestUpdated", writeKey: `${itemWriteKey}:publication` },
                { kind: "PullRequestUpdated", writeKey: itemWriteKey },
              ],
            },
          ],
        );
      }).pipe(Effect.provide(workflowArtifactStoreLayer)),
  );

  it.effect(
    "returns a failure and pushes nothing when the pull request is closed, on another branch, or opened by another person",
    () =>
      Effect.gen(function* () {
        const cases = [
          { open: [], step: "find", reason: "pull request #1490 is closed or not found" },
          {
            open: [ownPullRequest({ headBranch: "my-feature" })],
            step: "find",
            reason: `pull request #1490 has head my-feature, not this Run's branch ${runBranch}`,
          },
          {
            open: [ownPullRequest({ author: "person", byConnectedAccount: false })],
            step: "author",
            reason:
              "pull request #1490 was opened by person, not by the connected account, so the tool changes nothing on it",
          },
        ];

        const outcomes = yield* Effect.forEach(
          cases,
          ({ open }) => publishWith({ item: pullRequestItem, open }, {}),
          {
            concurrency: 1,
          },
        );

        assert.deepStrictEqual(
          outcomes,
          cases.map(({ step, reason }) => ({
            result: { status: "failed", step, reason, reached: [] },
            pushed: [],
            writes: [],
            artifacts: [],
          })),
        );
      }).pipe(Effect.provide(workflowArtifactStoreLayer)),
  );
});
