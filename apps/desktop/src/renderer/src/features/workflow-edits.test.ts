import {
  WorkflowCatalogEntry,
  WorkflowCatalogKey,
  WorkflowEdit,
  WorkflowNodeId,
  WorkflowOperation,
} from "@cogwork/contracts";
import { describe, expect, it } from "vitest";

import { outcomeEdits } from "./workflow-edits";

const entry = (key: string, permissionProfile: "read-only" | "full") =>
  WorkflowCatalogEntry.make({
    key: WorkflowCatalogKey.make(key),
    name: key,
    kind: "action",
    system: null,
    connection: null,
    requires: [],
    parameters: [],
    itemKind: null,
    actsOn: ["*"],
    requiresWorkspace: false,
    workspaceSource: null,
    permissionProfile,
    agentInputs: [],
    emits: [],
  });

const openPullRequest = entry("github.open-pull-request", "full");
const comment = entry("github.comment-this-item", "read-only");
const entries = [openPullRequest, comment];

const operation = WorkflowOperation.make({
  id: WorkflowNodeId.make("implement"),
  name: "Implement",
  instructionPackage: null,
  instruction: "Do the work.",
  permissionProfile: "read-only",
  commands: { allow: [], deny: [] },
  connections: [],
  requires: [],
  model: { harness: null, model: null, options: [] },
  forEach: null,
  questions: [],
  transitions: [{ when: [], actions: [{ entry: comment.key, parameters: [] }], handOff: null }],
  hints: [],
});

describe("outcomeEdits", () => {
  it("raises the permission profile in the batch that adds an action needing it", () => {
    const answer = [{ question: WorkflowNodeId.make("ready"), choice: WorkflowNodeId.make("yes") }];
    expect(
      outcomeEdits.addAction(operation, answer, { entry: openPullRequest.key, parameters: [] }, entries),
    ).toEqual([
      WorkflowEdit.cases.AddTransition.make({ operation: operation.id, when: answer }),
      WorkflowEdit.cases.SetTransitionActions.make({
        operation: operation.id,
        when: answer,
        actions: [{ entry: openPullRequest.key, parameters: [] }],
      }),
      WorkflowEdit.cases.SetPermissionProfile.make({ operation: operation.id, profile: "full" }),
    ]);
  });

  it("skips an action equal to one the outcome already has", () => {
    const withParameter = WorkflowOperation.make({
      ...operation,
      transitions: [
        {
          when: [],
          actions: [{ entry: comment.key, parameters: [{ id: "body", value: "Done." }] }],
          handOff: null,
        },
      ],
    });
    expect(
      outcomeEdits.addAction(
        withParameter,
        [],
        { entry: comment.key, parameters: [{ id: "body", value: "Done." }] },
        entries,
      ),
    ).toEqual([]);
  });

  it("lowers the permission profile when the last action needing it goes", () => {
    const full = WorkflowOperation.make({
      ...operation,
      permissionProfile: "full",
      transitions: [{ when: [], actions: [{ entry: openPullRequest.key, parameters: [] }], handOff: null }],
    });
    expect(outcomeEdits.removeAction(full, [], 0, entries)).toEqual([
      WorkflowEdit.cases.SetTransitionActions.make({ operation: full.id, when: [], actions: [] }),
      WorkflowEdit.cases.SetPermissionProfile.make({ operation: full.id, profile: "read-only" }),
    ]);
  });
});
