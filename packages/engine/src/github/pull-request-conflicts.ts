import type { WorkItemKey } from "@cogwork/contracts";
import * as HashMap from "effect/HashMap";
import * as Option from "effect/Option";

import type { RawPull } from "./client";
import { mergeabilityComputed } from "./pull-request-read-plan";
import { baseDivergenceOf, headAndBaseRevision } from "./source-control-target";

interface Conflict {
  readonly revision: string;
  readonly atMillis: number;
}

export type SeenConflicts = HashMap.HashMap<WorkItemKey, Conflict | null>;

export const conflictStartOf = (
  seen: HashMap.HashMap<WorkItemKey, { readonly atMillis: number } | null>,
  item: WorkItemKey,
  firstSeenAtMillis: number,
  now: number,
) => {
  // A daemon restart forgets which conflicts it saw; dating them now would wake every parked pull request.
  if (!HashMap.has(seen, item)) return firstSeenAtMillis;
  return Option.getOrNull(HashMap.get(seen, item))?.atMillis ?? now;
};

export const conflictObservation =
  (item: WorkItemKey, pull: RawPull, mergeableState: string | null, now: number) => (seen: SeenConflicts) => {
    const revision = headAndBaseRevision("conflict", pull);
    const known = Option.getOrNull(HashMap.get(seen, item));
    if (!mergeabilityComputed(mergeableState))
      return [known?.revision === revision ? known : null, seen] as const;
    const conflict =
      baseDivergenceOf(mergeableState) === "conflict"
        ? { revision, atMillis: conflictStartOf(seen, item, pull.updatedAtMillis, now) }
        : null;
    return [conflict, HashMap.set(seen, item, conflict)] as const;
  };
