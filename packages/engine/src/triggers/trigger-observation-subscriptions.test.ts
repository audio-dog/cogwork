import {
  WorkflowCatalogKey,
  WorkflowId,
  WorkflowNodeId,
  WorkItemId,
  WorkItemRef,
  WorkspaceId,
} from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";

import {
  event,
  otherWorkflowId,
  scheduleParameters,
  selectedEvent,
  selectedWorkspaceId,
  subscription,
} from "./trigger-observation-fixtures";
import { matchTriggerEvent } from "./trigger-observation-subscriptions";

describe("TriggerObservation", () => {
  it("matches a schedule event to one Trigger with the scheduled parameters", () => {
    const other = { ...subscription, workflow: WorkflowId.make("other") };
    const later = {
      ...subscription,
      trigger: WorkflowNodeId.make("later"),
      operation: WorkflowNodeId.make("later-operation"),
      parameters: scheduleParameters.map((parameter) =>
        parameter.id === "hour" ? { ...parameter, value: "1" } : parameter,
      ),
    };

    assert.deepStrictEqual(matchTriggerEvent([later, subscription, other], event), [subscription]);
  });

  it("does not treat an empty Workspace selection as every Workspace", () => {
    const workspaceEvent = {
      ...event,
      key: {
        _tag: "Issue" as const,
        workspace: WorkspaceId.make("selected"),
        id: WorkItemId.make("#1"),
      },
      workspace: WorkspaceId.make("selected"),
    };

    assert.deepStrictEqual(matchTriggerEvent([subscription], workspaceEvent), []);
  });

  it("matches a source event only to the Trigger whose parameters produced it", () => {
    const selected = {
      ...subscription,
      entry: WorkflowCatalogKey.make("slack.i-am-mentioned"),
      parameters: [{ id: "channel", value: "C123" }],
    };
    const other = { ...selected, parameters: [{ id: "channel", value: "C456" }] };
    const slackEvent = {
      ...event,
      key: WorkItemRef.cases.SlackMessage.make({ team: "T123", channel: "C123", ts: "900.000" }),
      entry: selected.entry,
      parameters: selected.parameters,
    };

    assert.deepStrictEqual(matchTriggerEvent([other, selected], slackEvent), [selected]);
  });

  it("matches a targeted sweep item only to its Workflow Trigger", () => {
    const selected = {
      ...subscription,
      entry: WorkflowCatalogKey.make("schedule.sweep"),
      workspaces: [selectedWorkspaceId],
    };
    const other = { ...selected, workflow: otherWorkflowId };
    const sweepEvent = {
      ...selectedEvent,
      entry: selected.entry,
      target: { workflow: selected.workflow, trigger: selected.trigger },
    };

    assert.deepStrictEqual(matchTriggerEvent([other, selected], sweepEvent), [selected]);
  });
});
