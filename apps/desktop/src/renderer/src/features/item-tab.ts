import {
  type Board,
  type BoardItem,
  keyOf,
  type PrSummary,
  type RunId,
  type RunStatus,
  type RunSubject,
  type RunSummary,
  type WorkflowPark,
  type WorkItemId,
  type WorkspaceId,
} from "@cogwork/contracts";

import { type OperationRun, runsForItem, workItemLabel } from "./feed";
import { runStatusLabel } from "./run-status";
import { type ParkTag, parkTagLabel } from "./workflow-parks";

export type StateTone = "live" | "ready" | "muted";

export interface ItemStateDescriptor {
  readonly label: string;
  readonly tone: StateTone;
  readonly running: boolean;
}

export interface ItemTabSubject {
  readonly id: WorkItemId;
  readonly label: string;
  readonly title: string;
  readonly url: string | null;
  readonly pr: PrSummary | null;
}

export const itemTabSubject = (entry: BoardItem | null, workItem: WorkItemId, subject: RunSubject | null) => {
  const label = workItemLabel(workItem);
  if (entry) {
    return {
      id: entry.item.id,
      label,
      title: entry.item.title,
      url: entry.item.url ?? subject?.url ?? null,
      pr: entry.item.pr,
    } satisfies ItemTabSubject;
  }
  return {
    id: workItem,
    label,
    title: subject?.title ?? label,
    url: subject?.url ?? null,
    pr: null,
  } satisfies ItemTabSubject;
};

export const latestRunSubject = (runs: readonly RunSummary[]) =>
  runs.toSorted((a, b) => b.startedAtMillis - a.startedAtMillis).find((run) => run.subject)?.subject ?? null;

const settledItemState = (run: RunSummary | null, subject: ItemTabSubject) =>
  subject.pr
    ? ({ label: "Ready to merge", tone: "ready", running: false } satisfies ItemStateDescriptor)
    : ({
        label: run ? runStatusLabel[run.status] : "No Runs",
        tone: "muted",
        running: false,
      } satisfies ItemStateDescriptor);

export const describeItemState = (
  run: RunSummary | null,
  subject: ItemTabSubject,
  operationName: (run: OperationRun) => string,
) =>
  run?.status === "running"
    ? ({
        label: `Running · ${operationName(run)}`,
        tone: "live",
        running: true,
      } satisfies ItemStateDescriptor)
    : settledItemState(run, subject);

export type SubTabKey = "main" | "run" | "pr";

export interface SubTab {
  readonly key: SubTabKey;
  readonly label: string;
}

const allSubTabs: readonly SubTab[] = [
  { key: "main", label: "Main" },
  { key: "run", label: "Live run" },
  { key: "pr", label: "Pull request" },
];

export const subTabsFor = (subject: ItemTabSubject) =>
  allSubTabs.filter(({ key }) => key !== "pr" || subject.pr !== null);

export const resolveSubTab = (active: SubTabKey, tabs: readonly SubTab[]) =>
  tabs.some((tab) => tab.key === active) ? active : "main";

export type AttemptTone = "succeeded" | "failed" | "abandoned";

export const attemptTone: Record<RunStatus, AttemptTone> = {
  running: "abandoned",
  succeeded: "succeeded",
  declined: "abandoned",
  failed: "failed",
  crashed: "failed",
  exhausted: "abandoned",
  interrupted: "abandoned",
};

export const previousAttempts = (runs: readonly RunSummary[], focalRunId: RunId | null) =>
  runs.filter((run) => run.id !== focalRunId).toSorted((a, b) => b.startedAtMillis - a.startedAtMillis);

export const selectedRunForItem = (
  selectedRun: RunSummary | null | undefined,
  workspace: WorkspaceId,
  workItem: WorkItemId,
) => (selectedRun?.workspace === workspace && selectedRun.workItem === workItem ? selectedRun : null);

const parkTags = {
  Stuck: "stuck",
  Exhausted: "exhausted",
  HopCap: "hop-cap",
  MissingOperation: "missing-operation",
  PlanRejected: "plan-rejected",
  WriteFailed: "write-failed",
  DraftOutcomeUnknown: "draft-outcome-unknown",
  NoWorkspaceRecognized: "no-workspace-recognized",
  WorktreeBlocked: "worktree-blocked",
  AwaitingApproval: "awaiting-approval",
  HandedToYou: "handed-to-you",
  Cancelled: "cancelled",
} satisfies Record<WorkflowPark["reason"]["_tag"], ParkTag>;

export const queueStateOf = (
  board: Board,
  parks: readonly WorkflowPark[],
  workspace: WorkspaceId,
  workItem: WorkItemId,
) => {
  const isItem = (entry: { readonly workspace: WorkspaceId; readonly workItem: WorkItemId }) =>
    entry.workspace === workspace && entry.workItem === workItem;
  const running = runsForItem(board, workspace, workItem).some((run) => run.status === "running");
  const queued = board.queue.queued.find(isItem);
  const waiting = board.queue.waiting.find(isItem);
  const parkKey: string = workItem;
  const park = parks.find(({ item }) => keyOf(item) === parkKey);
  const state = [
    running ? "Running" : null,
    queued ? `Queued · place ${queued.place}` : null,
    waiting ? `Waiting · ${waiting.reason}` : null,
    park ? `Parked · ${parkTagLabel(parkTags[park.reason._tag])}` : null,
  ].find((candidate) => candidate !== null);
  return state ?? "Not admitted";
};
