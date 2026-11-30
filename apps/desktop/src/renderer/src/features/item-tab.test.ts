import {
  applyDaemonEvent,
  type Board,
  type BoardItem,
  initialBoard,
  RunSummary,
  SchedulerQueue,
  WorkflowPark,
  WorkItemId,
  WorkspaceId,
} from "@cogwork/contracts";
import * as Schema from "effect/Schema";
import { describe, expect, it } from "vitest";

import { describeItemState, itemTabSubject, queueStateOf, startOverItemOf, subTabsFor } from "./item-tab";

const workItem = Schema.decodeSync(WorkItemId)("issue:acme:%237");

const run = (status: RunSummary["status"]) =>
  Schema.decodeSync(RunSummary)({
    id: "run-1",
    workspace: "acme",
    workItem,
    operation: "triage",
    harness: "codex",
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
  workspace: Schema.decodeSync(WorkspaceId)("acme"),
  item: {
    _tag: "ReadyToMerge",
    id: Schema.decodeSync(WorkItemId)("#7"),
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
  },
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
  const acme = Schema.decodeSync(WorkspaceId)("acme");
  const entry = { workspace: "acme", workItem, workflow: "triage", operation: "triage" };
  const otherEntry = { ...entry, workItem: "issue:acme:%238" };
  const withQueue = (board: Board, picture: Partial<typeof SchedulerQueue.Encoded>) =>
    applyDaemonEvent(board, {
      _tag: "QueueChanged",
      emittedAtMillis: 1,
      queue: Schema.decodeSync(SchedulerQueue)({ queued: [], waiting: [], ...picture }),
    });
  const withRun = (status: RunSummary["status"]) => ({
    ...initialBoard,
    runs: new Map([["run-1", run(status)]]),
  });
  const stuck = Schema.decodeUnknownSync(WorkflowPark)({
    item: { _tag: "Issue", workspace: "acme", id: "#7" },
    workflow: "triage",
    publishedRevision: 1,
    operation: "triage",
    lineage: { root: workItem, parent: null, hop: 0 },
    parentRun: null,
    summary: "Tests fail",
    changedSinceParked: false,
    commands: ["hand-back"],
    reason: { _tag: "Stuck", summary: "Tests fail" },
    attempt: null,
    parkedAtMillis: 1,
    plan: null,
  });
  const queued = { queued: [{ place: 2, ...entry }] };
  const waiting = { waiting: [{ ...entry, reason: "blocked by #1050" }] };

  it.each([
    ["a live Run first", withQueue(withRun("running"), queued), [stuck], "Running"],
    ["its place in the queue", withQueue(withRun("succeeded"), queued), [stuck], "Queued · place 2"],
    ["why it waits", withQueue(initialBoard, waiting), [stuck], "Waiting · blocked by #1050"],
    ["its park reason", initialBoard, [stuck], "Parked · Stuck"],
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
  const decodeWorkItem = Schema.decodeSync(WorkItemId);

  it.each([
    ["a GitHub issue", "issue:acme:%237", { _tag: "Issue", workspace: "acme", id: "#7" }],
    ["a Linear issue", "issue:acme:AUD-1", { _tag: "Issue", workspace: "acme", id: "AUD-1" }],
    ["a pull request", "pull-request:acme:9", { _tag: "PullRequest", workspace: "acme", number: 9 }],
    ["no Slack message", "slack-message:T1:C1:1.2", null],
    ["no scheduled instant", "schedule:nightly:1000", null],
    ["no unreadable key", "#7", null],
  ])("offers start over for %s", (_case, key, expected) => {
    expect(startOverItemOf(decodeWorkItem(key))).toStrictEqual(expected);
  });
});
