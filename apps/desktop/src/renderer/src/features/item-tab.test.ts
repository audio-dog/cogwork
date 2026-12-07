import {
  applyDaemonEvent,
  type Board,
  type BoardItem,
  DaemonEvent,
  HarnessName,
  initialBoard,
  LineageId,
  ParkReason,
  ReadModelItem,
  RunId,
  RunSummary,
  SchedulerQueue,
  WorkflowId,
  WorkflowNodeId,
  WorkflowPark,
  WorkItemId,
  WorkItemRef,
  WorkspaceId,
} from "@cogwork/contracts";
import { describe, expect, it } from "vitest";

import { describeItemState, itemTabSubject, queueStateOf, subTabsFor, trackerItemOfKey } from "./item-tab";

const workItem = WorkItemId.make("issue:acme:%237");

const run = (status: RunSummary["status"]) =>
  RunSummary.make({
    id: RunId.make("run-1"),
    workspace: WorkspaceId.make("acme"),
    workItem,
    operation: "triage",
    harness: HarnessName.make("codex"),
    branch: null,
    session: null,
    usage: null,
    status,
    startedAtMillis: 1,
    endedAtMillis: null,
    eventCount: 0,
    eventsPrunedAtMillis: null,
  });

const readyEntry: BoardItem = {
  workspace: WorkspaceId.make("acme"),
  item: ReadModelItem.cases.ReadyToMerge.make({
    id: WorkItemId.make("#7"),
    title: "Fix login",
    url: "https://github.com/acme/web/pull/9",
    pr: {
      number: 9,
      url: "https://github.com/acme/web/pull/9",
      checks: "passing",
      review: "ready",
      baseDivergence: "clean",
      waitingSinceMillis: 1,
    },
  }),
};

const operationNames = ({ operation }: { readonly operation: string }) =>
  operation === "triage" ? "Triage" : operation;

describe("item tab subject", () => {
  it("opens a Run-only item by its number, its Run's title, and a link to the issue", () => {
    const subject = itemTabSubject(null, workItem, {
      title: "Remove the instruction package",
      url: "https://github.com/acme/web/issues/7",
    });
    expect(subject).toStrictEqual({
      id: workItem,
      label: "#7",
      title: "Remove the instruction package",
      url: "https://github.com/acme/web/issues/7",
      pr: null,
    });
    expect(subTabsFor(subject).map(({ key }) => key)).toStrictEqual(["main", "run"]);
  });

  it("uses the item number as the title when no Run carries a subject", () => {
    expect(itemTabSubject(null, workItem, null)).toMatchObject({ label: "#7", title: "#7", url: null });
  });

  it("labels a settled Run-only item by its Run status and a board item as ready to merge", () => {
    const runOnly = itemTabSubject(null, workItem, null);
    const ready = itemTabSubject(readyEntry, readyEntry.item.id, null);
    expect(describeItemState(run("crashed"), runOnly, operationNames).label).toBe("Crashed");
    expect(describeItemState(null, ready, operationNames).label).toBe("Ready to merge");
    expect(describeItemState(run("running"), ready, operationNames)).toStrictEqual({
      label: "Running · Triage",
      tone: "live",
      running: true,
    });
  });
});

describe("queue state", () => {
  const acme = WorkspaceId.make("acme");
  const triage = WorkflowId.make("triage");
  const entry = { workspace: acme, workItem, workflow: triage, operation: "triage" };
  const otherEntry = { ...entry, workItem: WorkItemId.make("issue:acme:%238") };
  const withQueue = (board: Board, picture: Partial<SchedulerQueue>) =>
    applyDaemonEvent(
      board,
      DaemonEvent.cases.QueueChanged.make({
        emittedAtMillis: 1,
        queue: SchedulerQueue.make({ queued: [], waiting: [], ...picture }),
      }),
    );
  const withRun = (status: RunSummary["status"]) => ({
    ...initialBoard,
    runs: new Map([["run-1", run(status)]]),
  });
  const stuck = WorkflowPark.make({
    item: WorkItemRef.cases.Issue.make({ workspace: acme, id: WorkItemId.make("#7") }),
    workflow: triage,
    publishedRevision: 1,
    operation: WorkflowNodeId.make("triage"),
    lineage: { root: LineageId.make(workItem), parent: null, hop: 0 },
    parentRun: null,
    summary: "Tests fail",
    changedSinceParked: false,
    commands: ["hand-back"],
    reason: ParkReason.cases.Stuck.make({ summary: "Tests fail" }),
    attempt: null,
    parkedAtMillis: 1,
    plan: null,
  });
  const queued = { queued: [{ place: 2, ...entry }] };
  const waiting = { waiting: [{ ...entry, reason: "blocked by #1050", readAtMillis: 1 }] };

  it.each([
    ["a live Run first", withQueue(withRun("running"), queued), [stuck], "Running"],
    ["its place in the queue", withQueue(withRun("succeeded"), queued), [stuck], "Queued · place 2"],
    ["why it waits", withQueue(initialBoard, waiting), [stuck], "Waiting · blocked by #1050"],
    ["its park reason", initialBoard, [stuck], "Parked · Stuck"],
    [
      "a closed pull request below with a plain label",
      initialBoard,
      [{ ...stuck, commands: [], reason: ParkReason.cases.StackedOnClosed.make({ pullRequest: 1450 }) }],
      "Parked · Pull request below closed",
    ],
    [
      "not admitted when no Run, queue entry, or park holds it",
      withQueue(withRun("succeeded"), { queued: [{ place: 1, ...otherEntry }] }),
      [],
      "Not admitted",
    ],
  ])("shows %s", (_case, board, parks, expected) => {
    expect(queueStateOf(board, parks, acme, workItem)).toBe(expected);
  });
});

describe("start over", () => {
  it.each([
    [
      "reads an issue",
      "issue:acme:%237",
      WorkItemRef.cases.Issue.make({ workspace: WorkspaceId.make("acme"), id: WorkItemId.make("#7") }),
    ],
    [
      "reads a pull request",
      "pull-request:acme:9",
      WorkItemRef.cases.PullRequest.make({ workspace: WorkspaceId.make("acme"), number: 9 }),
    ],
    ["refuses a Slack message", "slack-message:T1:C1:1.2", null],
  ])("%s as a tracker item", (_case, key, expected) => {
    expect(trackerItemOfKey(WorkItemId.make(key))).toStrictEqual(expected);
  });
});
