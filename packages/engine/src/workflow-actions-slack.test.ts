import {
  Cause,
  keyOf,
  LineageId,
  SlackChannelId,
  SlackMessageTs,
  SlackTeamId,
  WorkflowActionTarget,
  WorkflowCatalogKey,
  WorkflowId,
  WorkflowNodeId,
  WorkItemId,
  WorkItemRef,
  WorkspaceId,
} from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";

import { RequestCaller } from "./request-budget";
import type { TriggerAdmission } from "./trigger-observation-admission";
import { actionEntryFor } from "./workflow-action-registry";

const admissionFor = (ref: WorkItemRef): TriggerAdmission => {
  const entry = WorkflowCatalogKey.make("slack.i-am-mentioned");
  return {
    event: {
      key: ref,
      revision: "1",
      cause: Cause.cases.Unknown.make({}),
      atMillis: 1,
      entry,
      workspace: null,
    },
    subscription: {
      workflow: WorkflowId.make("slack-writes"),
      trigger: WorkflowNodeId.make("mentioned"),
      operation: WorkflowNodeId.make("write"),
      entry,
      parameters: [],
      filters: [],
      workspaces: [],
      catchUp: { since: 0 },
    },
    lineage: {
      root: LineageId.make(keyOf(ref)),
      parent: null,
      hop: 0,
    },
  };
};

const targetOf = (action: string, ref: WorkItemRef) => {
  const entry = actionEntryFor(`slack.${action}`);
  assert.isDefined(entry);
  return entry.target({
    entry: entry.row,
    admission: admissionFor(ref),
    workspaces: [],
    inputs: {},
    parameters: [],
    workspace: undefined,
    sourceControl: undefined,
    stackedOn: null,
  });
};

const threadReply = WorkItemRef.cases.SlackMessage.make({
  team: "T1",
  channel: "C1",
  ts: "901.000",
  threadTs: "900.000",
});
const conversation = WorkItemRef.cases.SlackConversation.make({
  team: "T1",
  channel: "C1",
  threadTs: "900.000",
});
const issue = WorkItemRef.cases.Issue.make({
  workspace: WorkspaceId.make("repo"),
  id: WorkItemId.make("#904"),
});
const threadTarget = (ts: string) =>
  WorkflowActionTarget.cases.SlackMessage.make({
    team: SlackTeamId.make("T1"),
    channel: SlackChannelId.make("C1"),
    ts: SlackMessageTs.make(ts),
    threadTs: SlackMessageTs.make("900.000"),
  });

describe("Slack Action entries", () => {
  it.effect("freezes the thread root of a threaded Slack item", () =>
    Effect.gen(function* () {
      assert.deepStrictEqual(yield* targetOf("reply-in-thread", threadReply), threadTarget("901.000"));
      assert.deepStrictEqual(yield* targetOf("draft-reply-in-slack", conversation), threadTarget("900.000"));
    }).pipe(Effect.provideService(RequestCaller, "run-critical")),
  );

  it.effect("refuses a Slack item action on a non-Slack item", () =>
    Effect.gen(function* () {
      const failure = yield* Effect.flip(targetOf("add-reaction", issue));
      assert.deepStrictEqual(
        { reason: failure.reason, message: failure.message },
        { reason: "invalid", message: "The Slack action needs a Slack item" },
      );
    }).pipe(Effect.provideService(RequestCaller, "run-critical")),
  );
});
