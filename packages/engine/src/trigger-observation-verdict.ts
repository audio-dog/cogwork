import type { WaitingItem } from "@cogwork/contracts";
import * as Data from "effect/Data";

import type { CoordinationGate } from "./coordination";
import {
  admissionKey,
  queuedAdmissionOrder,
  queuedItemOf,
  queueEntryOf,
  type TriggerAdmission,
} from "./triggers/trigger-observation-admission";

export type Verdict = Data.TaggedEnum<{
  Ready: { readonly admission: TriggerAdmission; readonly actedOn: boolean };
  Waiting: { readonly admission: TriggerAdmission; readonly reason: string; readonly readAtMillis: number };
  Done: { readonly admission: TriggerAdmission; readonly gate: CoordinationGate };
  NotMatching: { readonly admission: TriggerAdmission };
}>;
export const Verdict = Data.taggedEnum<Verdict>();

export interface Rejection {
  readonly reason: string;
  readonly readAtMillis: number;
}

export const readyOf = (verdicts: ReadonlyArray<Verdict>) =>
  verdicts
    .filter(Verdict.$is("Ready"))
    .toSorted(queuedAdmissionOrder)
    .map(({ admission }) => admission);

export const liveRejectionsOf = (current: ReadonlyMap<string, Rejection>, live: ReadonlySet<string>) =>
  new Map([...current].filter(([key]) => live.has(key)));

function waitingItemOf(
  admission: TriggerAdmission,
  { reason, readAtMillis }: Pick<WaitingItem, "reason" | "readAtMillis">,
) {
  const entry = queueEntryOf(admission);
  return { ...entry, reason, readAtMillis } satisfies WaitingItem;
}

export const queueOf = (verdicts: ReadonlyArray<Verdict>, rejected: ReadonlyMap<string, Rejection>) => {
  const ready = readyOf(verdicts);
  const rejectionOf = (admission: TriggerAdmission) => rejected.get(admissionKey(admission));
  const heldOf = (admission: TriggerAdmission) => {
    const rejection = rejectionOf(admission);
    return rejection === undefined ? [] : [waitingItemOf(admission, rejection)];
  };
  return {
    queued: ready
      .values()
      .filter((admission) => rejectionOf(admission) === undefined)
      .map(queuedItemOf)
      .toArray(),
    waiting: [
      ...verdicts.flatMap((verdict) =>
        Verdict.$is("Waiting")(verdict) ? [waitingItemOf(verdict.admission, verdict)] : [],
      ),
      ...ready.flatMap(heldOf),
    ],
  };
};
