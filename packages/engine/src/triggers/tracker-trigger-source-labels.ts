import type { WorkItemId } from "@cogwork/contracts";
import * as Arr from "effect/Array";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";

import type { ListedTrackerItem } from "../issue-tracker/issue-tracker";
import { parameterValue } from "./provider-trigger-source";
import { type ItemReads, settled, type WorkspacePollState } from "./tracker-trigger-source-poll-state";
import type { TriggerSubscription } from "./trigger-source";

export const labelMatchesOf = (selected: ReadonlyArray<TriggerSubscription>, item: ListedTrackerItem) => {
  const labelMatch = (subscription: TriggerSubscription) => {
    const label = parameterValue(subscription.parameters, "label");
    return label !== undefined && item.labels.includes(label) ? [{ subscription, label }] : [];
  };
  return selected.flatMap(labelMatch);
};

const refusedLabelsOf = (reads: ItemReads | undefined) =>
  [...(reads?.labelAppliedAt ?? [])].flatMap(([label, application]) =>
    Option.contains(application, "not-permitted") ? [label] : [],
  );

export const newlyRefusedLabels = (
  observed: ReadonlyArray<{ readonly id: WorkItemId; readonly reads: ItemReads }>,
  { kept }: WorkspacePollState,
  now: number,
) =>
  observed
    .filter(({ reads }) => settled(reads, now))
    .flatMap(({ id, reads }) =>
      Arr.difference(refusedLabelsOf(reads), refusedLabelsOf(kept.get(id))).map((label) => ({
        item: id,
        label,
      })),
    );

export const warnOfRefusedLabels = (
  read: { readonly source: string; readonly workspace: string },
  refusedLabels: ReturnType<typeof newlyRefusedLabels>,
) =>
  Effect.forEach(
    refusedLabels,
    (refused) =>
      Effect.logWarning(
        "a label starts no Run, because no person with write access is known to have added it",
        { ...read, ...refused },
      ),
    { concurrency: 1, discard: true },
  );
