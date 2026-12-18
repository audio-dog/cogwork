// PROTOTYPE — throwaway. The Runs of the prototype "the Workflows and the Runs in the main layout"
// (wayfinder ticket #1755): the status of a Run, its group, and the filters. A Run is still a thread
// with a `run` record in the mock data of the layout prototype; one Run with two threads is not
// shown. Delete this file with the other layout-prototype files.

import { cn } from "@cogwork/ui/lib/utils";
import {
  RiCheckboxCircleLine,
  RiCloseCircleLine,
  RiErrorWarningLine,
  RiFileListLine,
  RiLoader2Line,
  RiQuestionLine,
  RiShieldKeyholeLine,
  RiStopCircleLine,
  RiTimeLine,
  type RemixiconComponentType,
} from "@remixicon/react";

import type { Thread } from "./layout-prototype-data";
import { inProjectScope } from "./layout-prototype-sidebar-views";

export type RunGroupId = "needs-you" | "running" | "queued" | "finished";

export const runGroups: ReadonlyArray<{ readonly id: RunGroupId; readonly label: string }> = [
  { id: "needs-you", label: "Needs you" },
  { id: "running", label: "Working" },
  { id: "queued", label: "Queued" },
  { id: "finished", label: "Finished" },
];

type RunStatusKey =
  | "stopped"
  | "failed"
  | "notDone"
  | "approval"
  | "input"
  | "plan"
  | "queued"
  | "done"
  | "working";

export type StatusTone = "info" | "warning" | "muted" | "destructive" | "success";

export const toneClassName = (tone: StatusTone) =>
  cn(
    tone === "info" && "text-info-foreground",
    tone === "warning" && "text-warning-foreground",
    tone === "muted" && "text-muted-foreground",
    tone === "destructive" && "text-destructive",
    tone === "success" && "text-success-foreground",
  );

interface RunStatus {
  readonly label: string;
  /** WR-Q2: the Run banner has a longer word for a state that waits for the person. */
  readonly bannerLabel?: string;
  /** "ended": the group depends on the Park. A Park is in "Needs you"; each other ended Run is in "Finished". */
  readonly group: RunGroupId | "ended";
  readonly icon: RemixiconComponentType;
  readonly tone: StatusTone;
}

const runStatuses: Record<RunStatusKey, RunStatus> = {
  stopped: { label: "Stopped", group: "ended", icon: RiStopCircleLine, tone: "warning" },
  failed: { label: "Failed", group: "ended", icon: RiErrorWarningLine, tone: "destructive" },
  notDone: { label: "Not done", group: "ended", icon: RiCloseCircleLine, tone: "warning" },
  approval: {
    label: "Approval",
    bannerLabel: "Needs approval",
    group: "needs-you",
    icon: RiShieldKeyholeLine,
    tone: "warning",
  },
  input: {
    label: "Input",
    bannerLabel: "Needs input",
    group: "needs-you",
    icon: RiQuestionLine,
    tone: "info",
  },
  plan: {
    label: "Plan",
    bannerLabel: "Plan ready",
    group: "needs-you",
    icon: RiFileListLine,
    tone: "warning",
  },
  queued: { label: "Queued", group: "queued", icon: RiTimeLine, tone: "muted" },
  done: { label: "Done", group: "finished", icon: RiCheckboxCircleLine, tone: "success" },
  working: { label: "Working", group: "running", icon: RiLoader2Line, tone: "info" },
};

// The mock data holds the end "not done" as a failed Run with a flag, so its rule is before "failed".
const statusRules: ReadonlyArray<{
  readonly key: RunStatusKey;
  readonly holds: (thread: Thread) => boolean;
}> = [
  { key: "stopped", holds: (thread) => thread.run?.state === "cancelled" },
  { key: "notDone", holds: (thread) => thread.run?.notDone === true },
  { key: "failed", holds: (thread) => thread.run?.state === "failed" },
  { key: "approval", holds: (thread) => thread.activity === "approval" },
  { key: "input", holds: (thread) => thread.activity === "input" },
  { key: "plan", holds: (thread) => thread.run?.planReady === true },
  { key: "queued", holds: (thread) => thread.run?.state === "queued" },
  { key: "done", holds: (thread) => thread.run?.state === "completed" },
];

export const runStatusOf = (thread: Thread) =>
  runStatuses[statusRules.find((rule) => rule.holds(thread))?.key ?? "working"];

/**
 * WR-A1, WM-46: a Park is a Run that ended with work left. WR-Q6: Settle, or Archive, of its thread is
 * the dismiss, and a snoozed Park is not in "Needs you" until it wakes.
 */
export const isPark = (thread: Thread) =>
  thread.run?.parkCause !== undefined && (thread.shelf === "active" || thread.shelf === "pinned");

const endedGroupOf = (thread: Thread): RunGroupId => (isPark(thread) ? "needs-you" : "finished");

export const runGroupOf = (thread: Thread) => {
  const { group } = runStatusOf(thread);
  return group === "ended" ? endedGroupOf(thread) : group;
};

export const isRun = (thread: Thread) => thread.run !== undefined;
export const isQueuedRun = (thread: Thread) => thread.run?.state === "queued";
export const needsYou = (thread: Thread) => isRun(thread) && runGroupOf(thread) === "needs-you";

/** A chat thread that waits for the person: an approval or a question. */
export const chatNeedsYou = (thread: Thread) =>
  !isRun(thread) && (thread.activity === "approval" || thread.activity === "input");

const groupRank = (thread: Thread) => runGroups.findIndex((group) => group.id === runGroupOf(thread));

export interface RunFilters {
  readonly group: RunGroupId | "all";
  readonly workflow: string | null;
  readonly projectScope: ReadonlyArray<string>;
}

export const filterRuns = (threads: ReadonlyArray<Thread>, filters: RunFilters) =>
  threads
    .filter(isRun)
    .filter(inProjectScope(filters.projectScope))
    .filter((thread) => filters.workflow === null || thread.run?.workflow === filters.workflow)
    .filter((thread) => filters.group === "all" || runGroupOf(thread) === filters.group)
    .toSorted((a, b) => groupRank(a) - groupRank(b));

export const runsInGroup = (runs: ReadonlyArray<Thread>, group: RunGroupId) =>
  runs.filter((thread) => runGroupOf(thread) === group);

export const workflowsWithRuns = (threads: ReadonlyArray<Thread>) => [
  ...new Set(threads.flatMap((thread) => (thread.run ? [thread.run.workflow] : []))),
];
