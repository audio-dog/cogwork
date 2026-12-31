import {
  keyOf,
  matchWorkflowTransitions,
  type RunId,
  type WorkflowActionPlan,
  type WorkflowAgentInputValue,
  WorkflowTouchpointFailure,
  type WorkItemRef,
} from "@cogwork/contracts";
import * as Effect from "effect/Effect";
import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";

import { Coordination } from "./coordination";
import { WorkspaceRegistry } from "./registry-service";
import { RunCompletionRoute } from "./run-completion";
import { RunLedger } from "./run-ledger";
import { RunRecorder } from "./run-recorder";
import type { TriggerAdmission } from "./triggers/trigger-observation-admission";
import { TriggerObservationStore } from "./triggers/trigger-observation-store";
import { Workflows } from "./workflow";
import { buildWorkflowActionPlan, type WorkflowActionPlanExecution } from "./workflow-action-plan";
import { WorkflowActionPlanStore } from "./workflow-action-plan-store";
import { executeAndReadWrittenItems } from "./workflow-action-plan-written-items";
import { handOffAdmission, operationKeyOf } from "./workflow-run-admission";
import type { PullRequestBuildInput, WorkflowRunAttempts } from "./workflow-run-attempts";
import { make as makePlanCompletion } from "./workflow-run-plan-completion";

const encodeDecision = Schema.encodeEffect(Schema.fromJsonString(Schema.JsonObject));

const agentInputIsMissing = (value: WorkflowAgentInputValue | undefined) =>
  value === undefined || (Predicate.isString(value) && value.trim().length === 0);

export const touchpointFailure = (reason: WorkflowTouchpointFailure["reason"], message: string) =>
  new WorkflowTouchpointFailure({ reason, message });

export const failTouchpoint = (reason: WorkflowTouchpointFailure["reason"], message: string) =>
  Effect.fail(touchpointFailure(reason, message));

export interface PendingPlanDependencies<E, R> {
  readonly complete: WorkflowRunAttempts["complete"];
  readonly executeAdmission: (admission: TriggerAdmission) => Effect.Effect<unknown, E, R>;
  readonly pullRequestBuildInput: PullRequestBuildInput;
}

export const make = Effect.fn("WorkflowRun.makePendingPlans")(function* <E, R>({
  complete,
  executeAdmission,
  pullRequestBuildInput,
}: PendingPlanDependencies<E, R>) {
  const workflows = yield* Workflows;
  const coordination = yield* Coordination;
  const ledger = yield* RunLedger;
  const recorder = yield* RunRecorder;
  const actionPlans = yield* WorkflowActionPlanStore;
  const registry = yield* WorkspaceRegistry;
  const observationStore = yield* TriggerObservationStore;
  const planCompletion = yield* makePlanCompletion;

  const currentPlan = Effect.fn("WorkflowRun.currentPlan")(function* (item: WorkItemRef, attempt: RunId) {
    const itemKey = keyOf(item);
    const plan = yield* actionPlans.find(itemKey, attempt);
    if (plan === null) {
      const hasCurrentPlan = (yield* actionPlans.list).some((candidate) => candidate.item === itemKey);
      return yield* failTouchpoint(
        hasCurrentPlan ? "stale-attempt" : "not-found",
        hasCurrentPlan ? `Attempt ${attempt} is no longer current` : "No pending plan exists for this item",
      );
    }
    const view = yield* coordination.read(item);
    const observedRevision = view.revision?.observed;
    if (observedRevision !== undefined && observedRevision !== plan.revision) {
      return yield* failTouchpoint("stale-attempt", `Attempt ${attempt} is no longer current`);
    }
    const admissions = yield* observationStore.admissions;
    const admission = admissions.find(
      (candidate) =>
        keyOf(candidate.event.key) === itemKey &&
        candidate.subscription.workflow === plan.workflow &&
        candidate.event.revision === plan.revision,
    );
    if (admission === undefined) {
      return yield* failTouchpoint("stale-attempt", `Attempt ${attempt} is no longer current`);
    }
    return { plan, admission };
  });

  const rebuildPlan = Effect.fn("WorkflowRun.rebuildPlan")(function* (
    plan: WorkflowActionPlan,
    admission: TriggerAdmission,
    answers: Readonly<Record<string, string>>,
    inputs: Readonly<Record<string, WorkflowAgentInputValue>>,
    createdAtMillis: number,
  ) {
    const record = yield* workflows.get({ id: plan.workflow });
    const document = record.publishedCopy;
    const operation = document?.operations.find(({ id }) => id === plan.operation);
    if (document === null || document === undefined || operation === undefined) {
      return yield* failTouchpoint("unavailable", "The published Workflow operation is unavailable");
    }
    if (record.publishedRevision !== plan.workflowRevision) {
      return yield* failTouchpoint(
        "stale-digest",
        "The published Workflow changed after this plan was displayed",
      );
    }
    const catalogResult = yield* workflows.catalog;
    const registryState = yield* registry.state;
    const unknownAnswer = Object.keys(answers).find(
      (answer) => !operation.questions.some(({ id }) => id === answer),
    );
    const invalidAnswer = operation.questions.find(
      (question) => !question.choices.some(({ id }) => id === answers[question.id]),
    );
    const matchedTransitions = matchWorkflowTransitions(operation, answers);
    const invalidAnswers =
      unknownAnswer !== undefined || invalidAnswer !== undefined || matchedTransitions.length === 0;
    if (invalidAnswers) {
      return yield* failTouchpoint("invalid-edits", "The answers do not match the published Operation");
    }
    const matchedEntries = new Set(
      matchedTransitions.flatMap(({ actions }) => actions.map(({ entry }) => entry)),
    );
    const missingInput = catalogResult.catalog.entries
      .filter(({ key }) => matchedEntries.has(key))
      .flatMap(({ agentInputs }) => agentInputs)
      .find((input) => agentInputIsMissing(inputs[input]));
    if (missingInput !== undefined) {
      return yield* failTouchpoint("invalid-edits", `The plan needs input ${missingInput}`);
    }
    const attemptRun = yield* ledger.getRun(plan.attempt);
    const pullRequestInput = pullRequestBuildInput(attemptRun?.branch ?? null);
    return yield* buildWorkflowActionPlan({
      admission,
      document,
      operation,
      catalog: catalogResult.catalog,
      workspaces: registryState.workspaces,
      output: {
        summary: plan.summary,
        answers,
        inputs,
        workspace: plan.workspace ?? undefined,
      },
      attempt: plan.attempt,
      createdAtMillis,
      workflowRevision: plan.workflowRevision,
      ...pullRequestInput,
    }).pipe(Effect.mapError((error) => touchpointFailure("invalid-edits", error.message)));
  });

  const recordDecision = Effect.fn("WorkflowRun.recordDecision")(function* (
    plan: WorkflowActionPlan,
    name: string,
    value: Schema.JsonObject,
  ) {
    const run = yield* ledger.getRun(plan.attempt);
    if (run === null) return;
    yield* recorder.record(run, {
      type: "CUSTOM",
      name,
      value: { object: value, raw: yield* encodeDecision(value).pipe(Effect.orDie) },
    });
  });

  const finishTouchpointPlan = Effect.fn("WorkflowRun.finishTouchpointPlan")(function* (
    plan: WorkflowActionPlan,
    admission: TriggerAdmission,
    execution: WorkflowActionPlanExecution,
  ) {
    const { attempt, route } = yield* planCompletion(plan, admission, execution);
    if (attempt === null) return;
    const operation = operationKeyOf(admission, plan.operation);
    yield* coordination.recordAttempt(admission.event.key, {
      operation,
      ...attempt,
      lineage: admission.lineage,
    });
    yield* RunCompletionRoute.$match(route, {
      Complete: () => complete(admission),
      HandOff: ({ node }) => executeAdmission(handOffAdmission(admission, node, plan.attempt)),
      Retry: () => Effect.void,
      Replan: () => Effect.void,
      Park: () => Effect.void,
      Exhaust: () => Effect.void,
      ParkStuck: ({ park }) => coordination.park(admission.event.key, park, operation),
      FanOut: () => Effect.void,
    });
  });

  const executeClaimedPlan = Effect.fn("WorkflowRun.executeClaimedPlan")(
    (plan: WorkflowActionPlan, admission: TriggerAdmission) =>
      Effect.acquireUseRelease(
        coordination.claim(admission.event.key, {
          operation: operationKeyOf(admission, plan.operation),
          lineage: admission.lineage,
        }),
        () => executeAndReadWrittenItems(plan, admission),
        (claim) => coordination.release(admission.event.key, claim).pipe(Effect.ignore),
      ),
  );

  return { currentPlan, rebuildPlan, recordDecision, finishTouchpointPlan, executeClaimedPlan };
});
