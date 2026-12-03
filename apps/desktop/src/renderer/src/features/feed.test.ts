import {
  applyDaemonEvent,
  BranchName,
  DaemonEvent,
  HarnessName,
  initialBoard,
  PrincipalId,
  RunId,
  RunSummary,
  SchedulerQueue,
  WorkflowDocument,
  WorkflowId,
  type WorkflowRecord,
  WorkflowWorkspaceSelection,
  WorkItemId,
  WorkspaceId,
} from "@cogwork/contracts";
import { assert, describe, expect, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

import { operationNameOf, queuedItems, recentlyDone, waitingItems } from "./feed";

const decodeWorkflowDocument = Schema.decodeEffect(WorkflowDocument);

describe("recentlyDone", () => {
  it("includes a pull request creation decline", () => {
    const board = applyDaemonEvent(
      initialBoard,
      DaemonEvent.cases.RunChanged.make({
        emittedAtMillis: 0,
        run: RunSummary.make({
          id: RunId.make("run-1"),
          workspace: WorkspaceId.make("acme"),
          workItem: WorkItemId.make("1"),
          operation: "implement",
          harness: HarnessName.make("codex"),
          branch: BranchName.make("1-fix"),
          session: null,
          usage: null,
          status: "declined",
          startedAtMillis: 1,
          endedAtMillis: 2,
          eventCount: 0,
          eventsPrunedAtMillis: null,
        }),
      }),
    );

    expect(recentlyDone(board, null).map(({ run }) => run.status)).toEqual(["declined"]);
  });
});

describe("queuedItems", () => {
  it("keeps the scheduler's order and place inside the Workspace filter", () => {
    const queued = (place: number, workspace: string, workItem: string) => ({
      place,
      workspace: WorkspaceId.make(workspace),
      workItem: WorkItemId.make(workItem),
      workflow: WorkflowId.make("coding"),
      operation: "implement",
    });
    const board = applyDaemonEvent(
      initialBoard,
      DaemonEvent.cases.QueueChanged.make({
        emittedAtMillis: 0,
        queue: SchedulerQueue.make({
          queued: [queued(1, "acme", "3"), queued(2, "beta", "1"), queued(3, "acme", "2")],
          waiting: [],
        }),
      }),
    );

    expect(queuedItems(board, null).map(({ item }) => item.workItem)).toEqual(["3", "1", "2"]);
    expect(
      queuedItems(board, WorkspaceId.make("acme")).map(({ item }) => [item.place, item.workItem]),
    ).toEqual([
      [1, "3"],
      [3, "2"],
    ]);
  });
});

describe("waitingItems", () => {
  it("keeps each Waiting item's reason inside the Workspace filter", () => {
    const waiting = (workspace: string, workItem: string, reason: string) => ({
      workspace: WorkspaceId.make(workspace),
      workItem: WorkItemId.make(workItem),
      workflow: WorkflowId.make("coding"),
      operation: "implement",
      reason,
      readAtMillis: 0,
    });
    const board = applyDaemonEvent(
      initialBoard,
      DaemonEvent.cases.QueueChanged.make({
        emittedAtMillis: 0,
        queue: SchedulerQueue.make({
          queued: [],
          waiting: [
            waiting("acme", "3", "Issue is not blocked"),
            waiting("beta", "1", "Issue is not blocked"),
          ],
        }),
      }),
    );

    expect(
      waitingItems(board, WorkspaceId.make("acme")).map(({ item }) => [item.workItem, item.reason]),
    ).toEqual([["3", "Issue is not blocked"]]);
  });
});

const workflowWithOperation = (id: string, name: string) =>
  Effect.gen(function* () {
    const document = yield* decodeWorkflowDocument({
      name: id,
      workspaces: WorkflowWorkspaceSelection.cases.Every.make({}),
      triggers: [],
      operations: [
        {
          id: "operation",
          name,
          instructionPackage: null,
          instruction: "",
          permissionProfile: "read-only",
          commands: { allow: [], deny: [] },
          connections: [],
          requires: [],
          model: { harness: null, model: null, options: [] },
          forEach: null,
          questions: [],
          transitions: [],
          hints: [],
        },
      ],
    });
    return {
      id: WorkflowId.make(id),
      principal: PrincipalId.make("person"),
      workingCopy: document,
      workingRevision: 1,
      publishedCopy: document,
      publishedRevision: 1,
      enabled: true,
      diagnostics: [],
      readiness: [],
    } satisfies WorkflowRecord;
  });

describe("operationNameOf", () => {
  it.effect("names an Operation from the Run's own Workflow when two Workflows reuse its id", () =>
    Effect.gen(function* () {
      const triage = yield* workflowWithOperation("triage", "Triage Issue");
      const implement = yield* workflowWithOperation("implement", "Implement Issue");
      const workflows = new Map([
        [triage.id, triage],
        [implement.id, implement],
      ]);

      assert.strictEqual(
        operationNameOf(workflows, { workflow: implement.id, operation: "operation" }),
        "Implement Issue",
      );
      assert.strictEqual(operationNameOf(workflows, { operation: "operation" }), "operation");
    }),
  );
});
