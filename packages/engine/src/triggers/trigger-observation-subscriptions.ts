import {
  type WorkflowCatalogKey,
  type WorkflowRecord,
  WorkflowWorkspaceSelection,
  WorkItemRef,
} from "@cogwork/contracts";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";

import { matchesScheduledInstant } from "./clock-source";
import type { TriggerAdmission } from "./trigger-observation-admission";
import type {
  TriggerEvent,
  TriggerEventWithoutProse,
  TriggerSource,
  TriggerSubscription,
} from "./trigger-source";

export const failingTriggerFilters = (subscription: TriggerSubscription, event: TriggerEvent) =>
  subscription.filters.filter((filter) => !event.passes?.includes(filter));

export const failingFilterReasons = (
  subscription: TriggerSubscription,
  event: TriggerEvent,
  filterNames: ReadonlyMap<WorkflowCatalogKey, string>,
) =>
  failingTriggerFilters(subscription, event).map(
    (filter) =>
      event.failureReasons?.find((failure) => failure.filter === filter)?.reason ??
      filterNames.get(filter) ??
      filter,
  );

export const passesTriggerFilters = (subscription: TriggerSubscription, event: TriggerEvent) =>
  failingTriggerFilters(subscription, event).length === 0;

const addressesSubscription = (
  subscription: TriggerSubscription,
  event: TriggerEventWithoutProse,
  observed: ReadonlyMap<string, string>,
) => {
  const sameScheduleWorkflow =
    !WorkItemRef.guards.ScheduleInstant(event.key) || event.key.workflow === subscription.workflow;
  const sameWorkspace = event.workspace === null || subscription.workspaces.includes(event.workspace);
  const sameSchedule =
    !WorkItemRef.guards.ScheduleInstant(event.key) ||
    matchesScheduledInstant(subscription, event.key.instantMillis);
  const sameTarget =
    event.target === undefined ||
    (event.target.workflow === subscription.workflow && event.target.trigger === subscription.trigger);
  const sameParameters = [...observed].every(([id, value]) =>
    subscription.parameters.some((parameter) => parameter.id === id && parameter.value === value),
  );
  const afterCatchUp = subscription.catchUp === null || event.atMillis >= subscription.catchUp.since;
  return (
    subscription.entry === event.entry &&
    sameScheduleWorkflow &&
    sameWorkspace &&
    sameSchedule &&
    sameTarget &&
    sameParameters &&
    afterCatchUp
  );
};

export const addressedSubscriptions = (
  subscriptions: ReadonlyArray<TriggerSubscription>,
  event: TriggerEventWithoutProse,
) => {
  const observed = new Map((event.parameters ?? []).map(({ id, value }) => [id, value]));
  return subscriptions.filter((subscription) => addressesSubscription(subscription, event, observed));
};

export const matchTriggerEvent = (subscriptions: ReadonlyArray<TriggerSubscription>, event: TriggerEvent) => {
  const matched = addressedSubscriptions(subscriptions, event).filter((subscription) =>
    passesTriggerFilters(subscription, event),
  );
  return WorkItemRef.guards.ScheduleInstant(event.key) ? matched.slice(0, 1) : matched;
};

const recordSubscriptions = (
  record: WorkflowRecord,
  everyWorkspace: ReadonlyArray<TriggerSubscription["workspaces"][number]>,
  conditionEntries: ReadonlySet<WorkflowCatalogKey>,
) => {
  const document = record.publishedCopy;
  if (!record.enabled || document === null) return [];
  const workspaces = WorkflowWorkspaceSelection.guards.Listed(document.workspaces)
    ? document.workspaces.workspaces
    : everyWorkspace;
  return document.triggers.map(
    (trigger) =>
      ({
        workflow: record.id,
        trigger: trigger.id,
        operation: trigger.start,
        entry: trigger.entry,
        parameters: trigger.parameters,
        filters: trigger.filters.map(({ entry }) => entry),
        workspaces,
        catchUp: conditionEntries.has(trigger.entry) ? null : { since: 0 },
      }) satisfies TriggerSubscription,
  );
};

export const subscriptionsOf = (
  records: ReadonlyArray<WorkflowRecord>,
  everyWorkspace: ReadonlyArray<TriggerSubscription["workspaces"][number]>,
  conditionEntries: ReadonlySet<WorkflowCatalogKey>,
) => records.flatMap((record) => recordSubscriptions(record, everyWorkspace, conditionEntries));

export const startsSamePublishedTrigger = (
  published: TriggerSubscription,
  { subscription }: TriggerAdmission,
) =>
  published.workflow === subscription.workflow &&
  published.trigger === subscription.trigger &&
  published.entry === subscription.entry &&
  published.operation === subscription.operation;

export const sourceSubscriptions = (
  source: TriggerSource,
  subscriptions: ReadonlyArray<TriggerSubscription>,
) => {
  const entries = new Set(source.entries.map(({ key }) => key));
  return subscriptions.filter(({ entry }) => entries.has(entry));
};

const encodeJson = Schema.encodeOption(Schema.fromJsonString(Schema.Unknown));

export const subscriptionIdentity = ({
  workflow,
  trigger,
  operation,
  entry,
  parameters,
  filters,
  workspaces,
}: TriggerSubscription) =>
  Option.getOrThrow(encodeJson({ workflow, trigger, operation, entry, parameters, filters, workspaces }));

export const fingerprintOf = (subscriptions: ReadonlyArray<TriggerSubscription>) =>
  Option.getOrThrow(
    encodeJson(
      subscriptions.map(({ workflow, trigger, operation, entry, parameters, filters, workspaces }) => ({
        workflow,
        trigger,
        operation,
        entry,
        parameters,
        filters,
        workspaces,
      })),
    ),
  );
