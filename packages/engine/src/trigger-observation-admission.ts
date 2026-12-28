import {
  Cause,
  defaultPriority,
  keyOf,
  Lineage,
  LineageId,
  type ParkReason,
  priorityRank,
  type QueuedItem,
  WorkItemId,
  WorkItemRef,
  WorkspaceId,
} from "@cogwork/contracts";
import * as Schema from "effect/Schema";

import { TriggerEvent, TriggerEventWithoutProse, TriggerSubscription } from "./trigger-source";

export const TriggerAdmission = Schema.Struct({
  event: TriggerEvent,
  subscription: TriggerSubscription,
  lineage: Lineage,
});
export type TriggerAdmission = typeof TriggerAdmission.Type;

export const TriggerAdmissionWithoutProse = Schema.Struct({
  ...TriggerAdmission.fields,
  event: TriggerEventWithoutProse,
});
export type TriggerAdmissionWithoutProse = typeof TriggerAdmissionWithoutProse.Type;

export const admittedLineage = (event: TriggerEvent): Lineage => {
  const root = Cause.guards.Clock(event.cause) ? `${keyOf(event.key)}:${event.revision}` : keyOf(event.key);
  if (!Cause.guards.Cogwork(event.cause)) return { root: LineageId.make(root), parent: null, hop: 0 };
  return {
    root: event.cause.lineage.root,
    parent: LineageId.make(event.cause.origin),
    hop: event.cause.lineage.hop + 1,
  };
};

export const lineageActed = (admission: TriggerAdmission) =>
  admission.lineage.parent !== admittedLineage(admission.event).parent;

export const runWorkspaceOf = (admission: TriggerAdmission) =>
  admission.event.workspace ?? WorkspaceId.make(admission.subscription.workflow);
export const runWorkItemOf = (admission: TriggerAdmission) => WorkItemId.make(keyOf(admission.event.key));

export const queueEntryOf = (admission: TriggerAdmission) => {
  const entry = {
    workspace: runWorkspaceOf(admission),
    workItem: runWorkItemOf(admission),
    workflow: admission.subscription.workflow,
    operation: admission.subscription.operation,
  };
  const subject = admission.event.subject;
  return subject ? { ...entry, subject } : entry;
};

export const queuedItemOf = (admission: TriggerAdmission, index: number) => {
  const entry = queueEntryOf(admission);
  return { place: index + 1, ...entry } satisfies QueuedItem;
};

export const subscriptionKey = ({ workflow, trigger }: TriggerSubscription) => `${workflow}:${trigger}`;
export const admissionKey = (admission: TriggerAdmissionWithoutProse) =>
  `${keyOf(admission.event.key)}:${admission.event.revision}:${subscriptionKey(admission.subscription)}`;
export const sameRevision = (left: TriggerAdmission, right: TriggerAdmission) =>
  keyOf(left.event.key) === keyOf(right.event.key) && left.event.revision === right.event.revision;
export const admissionIsOlder = (candidate: TriggerAdmission, current: TriggerAdmission) =>
  candidate.event.atMillis < current.event.atMillis ||
  (candidate.event.atMillis === current.event.atMillis && candidate.event.revision < current.event.revision);
const withOldestRevision = (oldest: Map<string, TriggerAdmission>, admission: TriggerAdmission) => {
  const item = keyOf(admission.event.key);
  const current = oldest.get(item);
  return current === undefined || admissionIsOlder(admission, current)
    ? new Map(oldest).set(item, admission)
    : oldest;
};
const isOldestRevision = (
  oldestByItem: ReadonlyMap<string, TriggerAdmission>,
  admission: TriggerAdmission,
) => {
  const oldest = oldestByItem.get(keyOf(admission.event.key));
  return oldest !== undefined && sameRevision(admission, oldest);
};
export const oldestRevisionAdmissions = (admissions: ReadonlyArray<TriggerAdmission>) => {
  const oldestByItem = admissions.reduce(withOldestRevision, new Map<string, TriggerAdmission>());
  return admissions.filter((admission) => isOldestRevision(oldestByItem, admission));
};

interface QueuedAdmission {
  readonly admission: TriggerAdmission;
  readonly actedOn: boolean;
}

export const queuedAdmissionOrder = (left: QueuedAdmission, right: QueuedAdmission) =>
  Number(right.actedOn) - Number(left.actedOn) ||
  priorityRank.indexOf(left.admission.event.priority ?? defaultPriority) -
    priorityRank.indexOf(right.admission.event.priority ?? defaultPriority) ||
  left.admission.event.atMillis - right.admission.event.atMillis;

export const revisionAdvancedParks = new Set<ParkReason["_tag"]>([
  "AwaitingApproval",
  "MissingOperation",
  "PlanRejected",
]);

export const sameSubscription = (left: TriggerAdmission, right: TriggerAdmission) =>
  keyOf(left.event.key) === keyOf(right.event.key) &&
  left.subscription.workflow === right.subscription.workflow &&
  left.subscription.trigger === right.subscription.trigger;
export const checkpointOf = (admission: TriggerAdmission) =>
  WorkItemRef.guards.ScheduleInstant(admission.event.key)
    ? admission.event.key.instantMillis
    : admission.event.atMillis;
