import type { WorkItemId } from "@cogwork/contracts";

import type { ListedTrackerItem, TrackerProse } from "./issue-tracker";
import { catchUpSince, providerModifiedSinceGraceMillis } from "./provider-trigger-source";
import type { TriggerSubscription } from "./trigger-source";

type TargetCursors = ReadonlyMap<string, number>;

export interface ItemReads {
  readonly changedAtMillis: number | undefined;
  readonly prose: TrackerProse | null;
  readonly labelAppliedAt: ReadonlyMap<string, number>;
  readonly openBlockers: number;
  readonly openBlockerIds: ReadonlyArray<string> | undefined;
}

export interface WorkspacePollState {
  readonly targets: TargetCursors;
  readonly kept: ReadonlyMap<WorkItemId, ItemReads>;
}

export const emptyPollState: WorkspacePollState = { targets: new Map(), kept: new Map() };

export const unchangedReads = (kept: ItemReads | undefined, item: ListedTrackerItem) =>
  kept?.changedAtMillis === item.changedAtMillis ? kept : undefined;

export const knownBlockerIds = (item: ListedTrackerItem, kept: ItemReads | undefined) => {
  if (item.openBlockers === 0) return [];
  const keptIds = kept?.openBlockers === item.openBlockers ? kept.openBlockerIds : undefined;
  return item.openBlockerIds ?? keptIds;
};

// A provider change time has coarse precision and its reads can lag, so an edit close to it may not
// move it or may be missing from the reads; only reads of an item that stood still that long are kept.
export const settled = (reads: ItemReads, now: number) =>
  reads.changedAtMillis !== undefined && reads.changedAtMillis <= now - providerModifiedSinceGraceMillis;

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
