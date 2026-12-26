import {
  LineageId,
  RunId,
  WorkflowActionArtifact,
  WorkflowActionOrigin,
  WorkflowId,
  WorkItemId,
  WorkItemKey,
  WorkspaceId,
} from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Struct from "effect/Struct";

import type { PrSignals } from "../source-control";
import type { RawPull } from "./client";
import { isReadyToMerge, readyToMergeArtifact } from "./ready-to-merge";

const pull = (over: Partial<RawPull> = {}): RawPull => ({
  number: 1,
  url: "https://github.com/owner/repo/pull/1",
  authorLogin: "cogwork[bot]",
  authorAssociation: "MEMBER",
  draft: false,
  headSha: "sha",
  headRef: "1-x",
  headRepository: "owner/repo",
  closingIssueNumbers: [],
  updatedAtMillis: 0,
  ...over,
});

const signals = (over: Partial<PrSignals> = {}): PrSignals => ({
  number: 1,
  url: "https://github.com/owner/repo/pull/1",
  review: "ready",
  checks: "passing",
  baseDivergence: "none",
  waitingSinceMillis: 1,
  draft: false,
  ...over,
});

const artifact = WorkflowActionArtifact.make({
  kind: "PullRequestOpened",
  workspace: WorkspaceId.make("workspace"),
  issue: WorkItemId.make("#1"),
  url: "https://github.com/owner/repo/pull/1",
  origin: WorkflowActionOrigin.make({
    item: WorkItemKey.make("issue:workspace:%231"),
    workflow: WorkflowId.make("workflow"),
    attempt: RunId.make("run-1"),
    writeKey: "write-1",
    lineage: { root: LineageId.make("issue:workspace:%231"), parent: null, hop: 0 },
  }),
});

describe("ready to merge", () => {
  it("requires Cogwork origin", () => {
    const updated = WorkflowActionArtifact.make(
      Struct.assign(artifact, { kind: "PullRequestUpdated" as const }),
    );
    assert.deepStrictEqual(readyToMergeArtifact(pull(), [artifact]), artifact);
    assert.deepStrictEqual(readyToMergeArtifact(pull({ authorLogin: "person" }), [artifact]), artifact);
    assert.isNull(readyToMergeArtifact(pull(), [updated]));
    assert.isNull(readyToMergeArtifact(pull({ number: 2 }), [artifact]));
  });

  it("requires a non-draft, green, conflict-free, approved pull request", () => {
    assert.isTrue(isReadyToMerge(signals()));
    [
      signals({ draft: true }),
      signals({ checks: "pending" }),
      signals({ checks: "failing" }),
      signals({ baseDivergence: "conflict" }),
      signals({ review: "pending" }),
      signals({ review: "changes-requested" }),
    ].forEach((candidate) => {
      assert.isFalse(isReadyToMerge(candidate));
    });
  });
});
