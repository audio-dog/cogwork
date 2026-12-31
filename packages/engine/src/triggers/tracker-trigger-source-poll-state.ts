import type { WorkItemId } from "@cogwork/contracts";
import * as Option from "effect/Option";

import type {
  LabelApplication,
  LabelTimesAndBlockers,
  ListedTrackerItem,
  TrackerProse,
} from "../issue-tracker/issue-tracker";
import { catchUpSince, providerModifiedSinceGraceMillis } from "./provider-trigger-source";
import type { TriggerSubscription } from "./trigger-source";

export type TrackerSystem = "github" | "linear";

type TargetCursors = ReadonlyMap<string, number>;

export interface ItemReads {
  readonly changedAtMillis: number | undefined;
  readonly prose: TrackerProse | null;
  readonly labelAppliedAt: ReadonlyMap<string, Option.Option<LabelApplication>>;
  readonly openBlockers: number;
  readonly openBlockerIds: ReadonlyArray<string> | undefined;
}

export interface WorkspacePollState {
  readonly targets: TargetCursors;
  readonly kept: ReadonlyMap<WorkItemId, ItemReads>;
  readonly deferred: ReadonlyArray<WorkItemId>;
}

export const emptyPollState: WorkspacePollState = { targets: new Map(), kept: new Map(), deferred: [] };

export const unchangedReads = (kept: ItemReads | undefined, item: ListedTrackerItem) =>
  kept?.changedAtMillis === item.changedAtMillis ? kept : undefined;

export const knownBlockerIds = (item: ListedTrackerItem, kept: ItemReads | undefined) => {
  if (item.openBlockers === 0) return [];
  const keptIds = kept?.openBlockers === item.openBlockers ? kept.openBlockerIds : undefined;
  return item.openBlockerIds ?? keptIds;
};

const blockedItemsReadTogetherPerPoll = 1_000;
const blockedItemsReadAlonePerPoll = 50;

export interface NeededReads {
  readonly conditionLabels: ReadonlySet<string>;
  readonly readsComments: boolean;
}

const reusesConditionReads = (
  item: ListedTrackerItem,
  kept: ItemReads | undefined,
  conditionLabels: ReadonlySet<string>,
) => {
  const unchanged = unchangedReads(kept, item);
  if (unchanged === undefined || knownBlockerIds(item, unchanged) === undefined) return false;
  return [...conditionLabels].every((label) => unchanged.labelAppliedAt.has(label));
};

export const itemReadPlanOf = (
  items: ReadonlyArray<ListedTrackerItem>,
  { kept, deferred }: WorkspacePollState,
  neededReadsOf: (item: ListedTrackerItem) => NeededReads,
) => {
  const canWait = (item: ListedTrackerItem) => {
    const { conditionLabels, readsComments } = neededReadsOf(item);
    const blockedWithoutComments = item.openBlockers > 0 && !readsComments;
    return blockedWithoutComments && !reusesConditionReads(item, kept.get(item.id), conditionLabels);
  };
  const waiting = new Map(items.flatMap((item) => (canWait(item) ? [[item.id, item] as const] : [])));
  const changedSinceRead = [...waiting.keys()].filter((id) => kept.has(id));
  const queue = [...new Set([...changedSinceRead, ...deferred, ...waiting.keys()])].flatMap(
    (id) => waiting.get(id) ?? [],
  );
  return {
    first: items.filter(({ id }) => !waiting.has(id)),
    blocked: queue.slice(0, blockedItemsReadTogetherPerPoll),
    later: queue.slice(blockedItemsReadTogetherPerPoll),
  };
};

export const blockedReadPlanOf = (
  { blocked, later }: Pick<ReturnType<typeof itemReadPlanOf>, "blocked" | "later">,
  readTogether: ReadonlyMap<WorkItemId, LabelTimesAndBlockers>,
) => {
  const alone = blocked.filter(({ id }) => !readTogether.has(id));
  return {
    read: [
      ...blocked.filter(({ id }) => readTogether.has(id)),
      ...alone.slice(0, blockedItemsReadAlonePerPoll),
    ],
    deferred: [...later, ...alone.slice(blockedItemsReadAlonePerPoll)].map(({ id }) => id),
  };
};

// A provider change time has coarse precision and its reads can lag, so an edit close to it may not
// move it or may be missing from the reads; only reads of an item that stood still that long are kept.
export const settled = ({ changedAtMillis }: Pick<ListedTrackerItem, "changedAtMillis">, now: number) =>
  changedAtMillis !== undefined && changedAtMillis <= now - providerModifiedSinceGraceMillis;

const changedWithinGrace = (item: ListedTrackerItem, now: number) =>
  item.changedAtMillis !== undefined && !settled(item, now);

const applicationWithNoEvent = {
  github: () => "not-permitted",
  linear: ({ createdAtMillis }) => createdAtMillis,
} satisfies Record<TrackerSystem, (item: ListedTrackerItem) => LabelApplication>;

// A label stays undated while a later read can still date it: a fallback now and the real time later
// would be two revisions for one application of the label.
export const labelApplicationOf = (
  system: TrackerSystem,
  item: ListedTrackerItem,
  application: LabelApplication | null,
  now: number,
) => {
  const canStillBeDated = application === null && changedWithinGrace(item, now);
  return canStillBeDated
    ? Option.none<LabelApplication>()
    : Option.some(application ?? applicationWithNoEvent[system](item));
};

export const itemReadsOf = (
  system: TrackerSystem,
  item: ListedTrackerItem,
  { labelAppliedAt, openBlockerIds }: LabelTimesAndBlockers,
  conditionLabels: ReadonlySet<string>,
  now: number,
) => ({
  changedAtMillis: item.changedAtMillis,
  prose: null,
  labelAppliedAt: new Map(
    [...conditionLabels].map((label) => [
      label,
      labelApplicationOf(system, item, labelAppliedAt.get(label) ?? null, now),
    ]),
  ),
  openBlockers: item.openBlockers,
  openBlockerIds,
});

export const modifiedSinceLowerBound = (
  cursor: number | undefined,
  occurrences: ReadonlyArray<TriggerSubscription>,
  now: number,
) => {
  const earliestCatchUp = Math.min(
    ...occurrences.map(({ parameters, catchUp }) => catchUpSince(parameters, catchUp?.since ?? now, now)),
  );
  return Math.max(cursor ?? 0, earliestCatchUp) - providerModifiedSinceGraceMillis;
};
