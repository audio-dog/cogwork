// PROTOTYPE of wayfinder ticket #1728

import { ThreadListItem, type ThreadState, type ThreadSummary } from "@cogwork/contracts";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";

import type { Thread, ThreadActivity, ThreadShelf } from "./layout-prototype-data";

export const noThreadSummaries: ReadonlyArray<ThreadSummary> = [];

export const withListItem = (
  summaries: ReadonlyArray<ThreadSummary>,
  item: ThreadListItem,
): ReadonlyArray<ThreadSummary> =>
  ThreadListItem.match(item, {
    Snapshot: ({ threads }) => threads,
    Changed: ({ thread }) => [
      thread,
      ...summaries.filter((candidate) => candidate.threadId !== thread.threadId),
    ],
    Removed: ({ threadId }) => summaries.filter((candidate) => candidate.threadId !== threadId),
  });

const CogworkFacts = Schema.Struct({
  cogwork: Schema.Struct({ project: Schema.optional(Schema.String) }),
});
const decodeCogworkFacts = Schema.decodeUnknownOption(CogworkFacts);

const projectOf = (summary: ThreadSummary) =>
  Option.getOrUndefined(decodeCogworkFacts(summary.metadata))?.cogwork.project ?? null;

const activities: Readonly<Record<ThreadState["status"], ThreadActivity>> = {
  running: "working",
  requires_action: "input",
  idle: "idle",
};

const shelves: ReadonlyArray<{
  readonly shelf: ThreadShelf;
  readonly holds: (summary: ThreadSummary) => boolean;
}> = [
  { shelf: "archived", holds: (summary) => summary.archived },
  { shelf: "pinned", holds: (summary) => summary.pinned },
];

const timeUnits = [
  { millis: 86_400_000, suffix: "d" },
  { millis: 3_600_000, suffix: "h" },
  { millis: 60_000, suffix: "m" },
];

function relativeTime(at: number, now: number) {
  const elapsed = Math.max(0, now - at);
  const unit = timeUnits.find(({ millis }) => elapsed >= millis);
  return unit ? `${Math.floor(elapsed / unit.millis)}${unit.suffix}` : "now";
}

const untitled = "New thread";
const unknownModel = "Opus 5";

type DaemonThreadFacts = Pick<Thread, "id" | "title" | "project" | "activity" | "shelf" | "time">;

const daemonThread = (facts: DaemonThreadFacts): Thread => ({
  ...facts,
  worktree: null,
  harness: "claude",
  model: unknownModel,
  unread: false,
});

export const startedThread = (id: string, title: string, project: string | null) =>
  daemonThread({ id, title, project, activity: "working", shelf: "active", time: "now" });

const listedThread = (summary: ThreadSummary, now: number) =>
  daemonThread({
    id: summary.threadId,
    title: summary.title ?? untitled,
    project: projectOf(summary),
    activity: activities[summary.status],
    shelf: shelves.find(({ holds }) => holds(summary))?.shelf ?? "active",
    time: relativeTime(summary.updatedAt, now),
  });

export function daemonThreads(
  summaries: ReadonlyArray<ThreadSummary>,
  started: ReadonlyArray<Thread>,
  now: number,
): ReadonlyArray<Thread> {
  const listed = new Set<string>(summaries.map(({ threadId }) => threadId));
  return [
    ...started.filter(({ id }) => !listed.has(id)),
    ...summaries
      .toSorted((left, right) => right.updatedAt - left.updatedAt)
      .map((summary) => listedThread(summary, now)),
  ];
}

export function withDaemonThreads(scripted: ReadonlyArray<Thread>, daemon: ReadonlyArray<Thread>) {
  const daemonIds = new Set(daemon.map(({ id }) => id));
  return [...daemon, ...scripted.filter(({ id }) => !daemonIds.has(id))];
}
