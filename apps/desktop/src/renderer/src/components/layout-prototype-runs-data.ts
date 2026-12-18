// PROTOTYPE — throwaway. The Runs of the prototype "the Workflows and the Runs in the main layout"
// (wayfinder ticket #1755): the status of a Run, its group, and the filters. A Run is still a thread
// with a `run` record in the mock data of the layout prototype; one Run with two threads is not
// shown. Delete this file with the other layout-prototype files.

import {
  RiCheckboxCircleLine,
  RiErrorWarningLine,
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
  { id: "running", label: "Running" },
  { id: "queued", label: "Queued" },
  { id: "finished", label: "Finished" },
];

type RunStatusKey = "approval" | "input" | "stopped" | "failed" | "running" | "queued" | "finished";

interface RunStatus {
  readonly label: string;
  readonly group: RunGroupId;
  readonly icon: RemixiconComponentType;
  readonly className: string;
}

/** NW-05: a Run that ended with work left (stopped, failed) waits for the person, as a Run that asks. */
export const runStatuses: Record<RunStatusKey, RunStatus> = {
  approval: {
    label: "Needs approval",
    group: "needs-you",
    icon: RiShieldKeyholeLine,
    className: "text-warning-foreground",
  },
  input: {
    label: "Needs input",
    group: "needs-you",
    icon: RiQuestionLine,
    className: "text-info-foreground",
  },
  stopped: {
    label: "Stopped",
    group: "needs-you",
    icon: RiStopCircleLine,
    className: "text-warning-foreground",
  },
  failed: { label: "Failed", group: "needs-you", icon: RiErrorWarningLine, className: "text-destructive" },
  running: { label: "Running", group: "running", icon: RiLoader2Line, className: "text-info-foreground" },
  queued: { label: "Queued", group: "queued", icon: RiTimeLine, className: "text-muted-foreground" },
  finished: {
    label: "Finished",
    group: "finished",
    icon: RiCheckboxCircleLine,
    className: "text-success-foreground",
  },
};

const statusRules: ReadonlyArray<{
  readonly key: RunStatusKey;
  readonly holds: (thread: Thread) => boolean;
}> = [
  { key: "stopped", holds: (thread) => thread.run?.state === "cancelled" },
  { key: "failed", holds: (thread) => thread.run?.state === "failed" },
  { key: "approval", holds: (thread) => thread.activity === "approval" },
  { key: "input", holds: (thread) => thread.activity === "input" },
  { key: "queued", holds: (thread) => thread.run?.state === "queued" },
  { key: "finished", holds: (thread) => thread.run?.state === "completed" },
];

export const runStatusOf = (thread: Thread) =>
  runStatuses[statusRules.find((rule) => rule.holds(thread))?.key ?? "running"];

export const isRun = (thread: Thread) => thread.run !== undefined;
export const isQueuedRun = (thread: Thread) => thread.run?.state === "queued";
export const needsYou = (thread: Thread) => isRun(thread) && runStatusOf(thread).group === "needs-you";

/** A chat thread that waits for the person: an approval or a question. */
export const chatNeedsYou = (thread: Thread) =>
  !isRun(thread) && (thread.activity === "approval" || thread.activity === "input");

const groupRank = (thread: Thread) => runGroups.findIndex((group) => group.id === runStatusOf(thread).group);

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
    .filter((thread) => filters.group === "all" || runStatusOf(thread).group === filters.group)
    .toSorted((a, b) => groupRank(a) - groupRank(b));

export const runsInGroup = (runs: ReadonlyArray<Thread>, group: RunGroupId) =>
  runs.filter((thread) => runStatusOf(thread).group === group);

export const workflowsWithRuns = (threads: ReadonlyArray<Thread>) => [
  ...new Set(threads.flatMap((thread) => (thread.run ? [thread.run.workflow] : []))),
];
