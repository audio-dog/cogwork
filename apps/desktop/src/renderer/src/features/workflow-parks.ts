import type {
  RunId,
  WorkflowNotificationId,
  WorkflowPark,
  WorkflowParkCommand,
  WorkItemRef,
} from "@cogwork/contracts";

import { plural } from "./format";
import type { CatalogIcon } from "./workflow-catalog";

export interface AnswerChoice {
  readonly id: string;
  readonly label: string;
  readonly answers: Readonly<Record<string, string>>;
  readonly inputs: readonly { readonly id: string; readonly label: string }[];
}

export type ParkReason =
  | { readonly tag: "awaiting-approval"; readonly builtOn: string; readonly digest: string }
  | { readonly tag: "handed-to-you"; readonly question: string; readonly choices: readonly AnswerChoice[] }
  | { readonly tag: "stuck"; readonly summary: string }
  | { readonly tag: "exhausted"; readonly failure: string }
  | { readonly tag: "write-failed"; readonly step: string; readonly error: string }
  | { readonly tag: "hop-cap" }
  | { readonly tag: "missing-operation" }
  | { readonly tag: "plan-rejected"; readonly reason: string }
  | { readonly tag: "draft-outcome-unknown"; readonly step: string }
  | { readonly tag: "no-workspace-recognized" }
  | {
      readonly tag: "worktree-blocked";
      readonly path: string | null;
      readonly unmergedPaths: readonly string[];
    }
  | { readonly tag: "cancelled" }
  | { readonly tag: "stacked-on-closed"; readonly pullRequest: number };

export type ParkTag = ParkReason["tag"];

export type ParkCommand = WorkflowParkCommand;

export type StepState = "planned" | "done" | "failed" | "skipped";

export interface AgentInputText {
  readonly id: string;
  readonly label: string;
  readonly text: string;
}

export interface PlanStep {
  readonly id: string;
  readonly app: CatalogIcon;
  readonly action: string;
  readonly target: string;
  readonly parameters: readonly string[];
  readonly inputs: readonly AgentInputText[];
  readonly state: StepState;
  readonly note: string | null;
}

export interface SourceRef {
  readonly app: CatalogIcon;
  readonly label: string;
}

export interface LineageHop {
  readonly app: CatalogIcon;
  readonly label: string;
  readonly workflow: string | null;
}

export interface Answer {
  readonly question: string;
  readonly choice: string;
}

export interface WorkflowRef {
  readonly id: string;
  readonly name: string;
  readonly revision: number;
}

export interface ParkedItem {
  readonly id: string;
  readonly ref: WorkItemRef;
  readonly attempt: RunId | null;
  readonly title: string;
  readonly source: SourceRef;
  readonly workflow: WorkflowRef;
  readonly operation: string;
  readonly lineage: readonly LineageHop[];
  readonly summary: string;
  readonly changedSinceParked: boolean;
  readonly parkedAtMillis: number;
  readonly reason: ParkReason;
  readonly plan: readonly PlanStep[];
  readonly commands: readonly ParkCommand[];
}

export interface Artifact {
  readonly app: CatalogIcon;
  readonly label: string;
  readonly url: string;
}

export interface NotificationRecord {
  readonly id: WorkflowNotificationId;
  readonly item: WorkItemRef;
  readonly title: string;
  readonly source: SourceRef;
  readonly workflow: WorkflowRef;
  readonly operation: string;
  readonly summary: string;
  readonly answers: readonly Answer[];
  readonly artifacts: readonly Artifact[];
  readonly atMillis: number;
}

export interface SkippedRecord {
  readonly id: string;
  readonly workflow: WorkflowRef;
  readonly kind: "step" | "event";
  readonly app: CatalogIcon;
  readonly what: string;
  readonly reason: string;
  readonly atMillis: number;
}

export type PlanEdits = Readonly<Record<string, string>>;

type ReasonOf<Tag extends ParkTag> = Extract<ParkReason, { readonly tag: Tag }>;

type WorktreeBlocked = ReasonOf<"worktree-blocked">;

export const worktreeBlockedLines = ({ path, unmergedPaths }: WorktreeBlocked) => [
  ...(path === null ? [] : [path]),
  ...unmergedPaths.map((file) => `Unmerged: ${file}`),
];

interface ReasonSpec<Tag extends ParkTag> {
  readonly label: string;
  readonly urgency: number;
  readonly detail: (reason: ReasonOf<Tag>, item: ParkedItem) => string | null;
}

type ReasonSpecs = { readonly [Tag in ParkTag]: ReasonSpec<Tag> };

const reasonSpecs: ReasonSpecs = {
  "awaiting-approval": {
    label: "Approval",
    urgency: 0,
    detail: () => null,
  },
  "handed-to-you": {
    label: "Handed to you",
    urgency: 0,
    detail: (reason) => reason.question,
  },
  stuck: { label: "Stuck", urgency: 1, detail: (reason) => reason.summary },
  exhausted: {
    label: "Failed",
    urgency: 1,
    detail: (reason) => reason.failure,
  },
  "write-failed": {
    label: "Write failed",
    urgency: 1,
    detail: (reason) => `${reason.step}: ${reason.error}`,
  },
  "hop-cap": {
    label: "Hop cap",
    urgency: 2,
    detail: (_reason, item) => `Lineage from ${item.lineage[0]?.label ?? "the root"} reached its hop cap`,
  },
  "missing-operation": {
    label: "Missing Operation",
    urgency: 2,
    detail: (_reason, item) => `Published revision ${item.workflow.revision} no longer has this Operation`,
  },
  "plan-rejected": {
    label: "Plan rejected",
    urgency: 2,
    detail: (reason) => reason.reason,
  },
  "draft-outcome-unknown": {
    label: "Draft outcome unknown",
    urgency: 1,
    detail: (reason) => `${reason.step}: check Slack before continuing`,
  },
  "no-workspace-recognized": {
    label: "No Workspace",
    urgency: 2,
    detail: () => null,
  },
  "worktree-blocked": {
    label: "Worktree blocked",
    urgency: 1,
    detail: () => null,
  },
  cancelled: {
    label: "Cancelled",
    urgency: 2,
    detail: () => null,
  },
  "stacked-on-closed": {
    label: "Pull request below closed",
    urgency: 1,
    detail: (reason) => `Pull request #${reason.pullRequest} closed without a merge`,
  },
};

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
  StackedOnClosed: "stacked-on-closed",
} satisfies Record<WorkflowPark["reason"]["_tag"], ParkTag>;

export const parkReasonLabel = (reason: WorkflowPark["reason"]) => reasonSpecs[parkTags[reason._tag]].label;

export const reasonLabel = (item: ParkedItem) => reasonSpecs[item.reason.tag].label;

export const byUrgency = (items: readonly ParkedItem[]) =>
  items.toSorted(
    (left, right) => reasonSpecs[left.reason.tag].urgency - reasonSpecs[right.reason.tag].urgency,
  );

const detailOf = <Tag extends ParkTag>(reason: { readonly tag: Tag } & ReasonOf<Tag>, item: ParkedItem) =>
  reasonSpecs[reason.tag].detail(reason, item);

export const cardDescription = (item: ParkedItem) => detailOf(item.reason, item) ?? item.summary;

export const workflowLabel = (workflow: WorkflowRef, operation: string) =>
  `${workflow.name} r${workflow.revision} · ${operation}`;

const pastTenses = new Map([
  ["Add", "Added"],
  ["Close", "Closed"],
  ["Comment", "Commented"],
  ["Create", "Created"],
  ["Notify", "Notified"],
  ["Open", "Opened"],
  ["Remove", "Removed"],
  ["Reply", "Replied"],
  ["Request", "Requested"],
  ["Send", "Sent"],
]);

const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

const pastTense = (action: string) => {
  const [verb = "", ...rest] = action.split(" ");
  return [pastTenses.get(verb) ?? verb, ...rest].join(" ");
};

const stepTitles: Record<StepState, (action: string) => string> = {
  planned: (action) => action,
  skipped: (action) => action,
  done: pastTense,
  failed: (action) => `Failed to ${lowerFirst(action)}`,
};

export const stepTitle = (step: PlanStep) => stepTitles[step.state](step.action);

export const editKey = (input: AgentInputText) => input.id;

export const inputText = (edits: PlanEdits, input: AgentInputText) => edits[editKey(input)] ?? input.text;

export const isRunnable = (step: PlanStep) => step.state !== "skipped";

export const runnableSteps = (item: ParkedItem) => item.plan.filter(isRunnable);

export const skippedByWorkflow = (records: readonly SkippedRecord[]) =>
  [...Map.groupBy(records, (record) => record.workflow.id).values()].flatMap(([first, ...rest]) =>
    first ? [{ workflow: first.workflow, records: [first, ...rest] }] : [],
  );

export const skippedSummary = (records: readonly SkippedRecord[]) => {
  const steps = records.filter((record) => record.kind === "step").length;
  const events = records.length - steps;
  return [steps > 0 && plural(steps, "step"), events > 0 && plural(events, "event")]
    .filter(Boolean)
    .join(" · ");
};
