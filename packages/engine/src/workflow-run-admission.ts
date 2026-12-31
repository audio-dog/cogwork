import {
  Cause,
  keyOf,
  LineageId,
  RunPlanWorkContextProse,
  WorkItemRef,
  type RunId,
  type WorkflowActionPlan,
  type WorkflowOperationElement,
  type WorkflowRecord,
} from "@cogwork/contracts";
import * as Effect from "effect/Effect";
import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";

import type { TriggerAdmission } from "./triggers/trigger-observation-admission";

export const operationKeyOf = (admission: TriggerAdmission, operation: string) => ({
  workflow: admission.subscription.workflow,
  operation,
});

export const handOffAdmission = (
  admission: TriggerAdmission,
  operation: TriggerAdmission["subscription"]["operation"],
  attempt: RunId,
) => ({
  ...admission,
  subscription: { ...admission.subscription, operation },
  lineage: {
    root: admission.lineage.root,
    parent: LineageId.make(attempt),
    hop: admission.lineage.hop + 1,
  },
});

export const withWorkContext = (
  admission: TriggerAdmission,
  workContext: TriggerAdmission["event"]["workContext"],
): TriggerAdmission =>
  workContext === undefined ? admission : { ...admission, event: { ...admission.event, workContext } };

export const actedAdmission = (admission: TriggerAdmission, attempt: RunId): TriggerAdmission => ({
  ...admission,
  lineage: { ...admission.lineage, parent: LineageId.make(attempt) },
});

export const resumedLineageParentOf = (admission: TriggerAdmission, plan: WorkflowActionPlan) =>
  Predicate.isTagged(admission.event.key, "FanOutChild") ? null : plan.attempt;

export const replannedAdmission = (admission: TriggerAdmission, plan: WorkflowActionPlan) => {
  const parent = resumedLineageParentOf(admission, plan);
  return parent === null ? admission : actedAdmission(admission, parent);
};

const encodeElement = Schema.encodeEffect(Schema.fromJsonString(Schema.Unknown, { space: 2 }));

const fanOutChildAdmission = (
  admission: TriggerAdmission,
  attempt: RunId,
  position: number,
  body: string,
) => {
  const parent = keyOf(admission.event.key);
  return {
    event: {
      key: WorkItemRef.cases.FanOutChild.make({ parent, run: attempt, position }),
      revision: `${admission.event.revision}:${attempt}:${position}`,
      cause: Cause.cases.Cogwork.make({ origin: parent, lineage: admission.lineage }),
      atMillis: admission.event.atMillis,
      entry: admission.event.entry,
      workspace: admission.event.workspace,
      subject: admission.event.subject,
      workContext: RunPlanWorkContextProse.make({ body, comments: [] }),
    },
    subscription: admission.subscription,
    lineage: {
      root: admission.lineage.root,
      parent: LineageId.make(attempt),
      hop: admission.lineage.hop + 1,
    },
  } satisfies TriggerAdmission;
};

export const fanOutAdmission = (
  admission: TriggerAdmission,
  attempt: RunId,
  position: number,
  element: WorkflowOperationElement,
) =>
  encodeElement(element).pipe(
    Effect.orDie,
    Effect.map((body) => fanOutChildAdmission(admission, attempt, position, body)),
  );

export const startableOperation = (
  record: WorkflowRecord,
  admission: TriggerAdmission,
  operationId: TriggerAdmission["subscription"]["operation"],
) => {
  const document = record.publishedCopy;
  const hasTrigger = document?.triggers.some(({ id }) => id === admission.subscription.trigger);
  const operation = document?.operations.find(({ id }) => id === operationId);
  return record.enabled && document !== null && hasTrigger && operation !== undefined
    ? { document, operation }
    : null;
};
