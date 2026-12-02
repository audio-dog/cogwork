import {
  type AgUiEvent,
  agUiIsStructuredOutputComplete,
  keyOf,
  ParkReason,
  RunId,
  type RunRecord,
  WorkflowTouchpointFailure,
  workflowOperationResultSchema,
} from "@cogwork/contracts";
import * as Cause from "effect/Cause";
import * as Clock from "effect/Clock";
import * as Context from "effect/Context";
import * as SecureRandom from "effect/crypto/SecureRandom";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Predicate from "effect/Predicate";
import * as Ref from "effect/Ref";
import * as Result from "effect/Result";
import * as Schema from "effect/Schema";
import * as Semaphore from "effect/Semaphore";
import * as Stream from "effect/Stream";

import { Coordination, maxLineageHops } from "./coordination";
import { Harness } from "./harness";
import { acceptOperationResult, harnessStreamFailed, retryableLaunchFailure } from "./operation-result";
import { defaultRunBudget } from "./provider-runner";
import { WorkspaceRegistry } from "./registry-service";
import { actionPlanCompletion, RunCompletionRoute, stuckCompletion } from "./run-completion";
import { type ManualCancellation, RunControl } from "./run-control";
import { RunLedger } from "./run-ledger";
import {
  type RunPlanRejection,
  RunPlanResolution,
  readyHarness,
  resolveRunPlan,
} from "./run-plan-resolution";
import { CheckoutRefused, make as makeRunPreparation, selectedWorkspaceIds } from "./run-preparation";
import { RunRecorder } from "./run-recorder";
import { ToolGate } from "./tool-gate";
import { TriggerObservation } from "./trigger-observation";
import { runWorkItemOf, runWorkspaceOf, type TriggerAdmission } from "./trigger-observation-admission";
import { TriggerObservationStore } from "./trigger-observation-store";
import { Recheck } from "./trigger-source";
import { Workflows } from "./workflow";
import { itemWorkspaceOf } from "./workflow-action-entry";
import { executeWorkflowActionPlan } from "./workflow-action-plan";
import { WorkflowActionPlanStore } from "./workflow-action-plan-store";
import { admittedRunAccess } from "./workflow-run-access";
import {
  actedAdmission,
  operationKeyOf,
  replannedAdmission,
  resumedLineageParentOf,
  startableOperation,
} from "./workflow-run-admission";
import * as RunAttempts from "./workflow-run-attempts";
import { make as makeRunEngineTools } from "./workflow-run-engine-tools";
import * as RunExecutionContext from "./workflow-run-execution-context";
import { touchpointFailure } from "./workflow-run-pending-plan";
import * as RunTouchpoints from "./workflow-run-touchpoints";

const failedTerminal: AgUiEvent = { type: "RUN_FINISHED", finishReason: "failed" };

export type WorkflowRunOutcome = "completed" | "retry" | "skipped" | "waiting";

interface AdmissionExecutionState {
  readonly current: TriggerAdmission | null;
  readonly outcome: WorkflowRunOutcome;
}

export const make = Effect.gen(function* () {
  const workflows = yield* Workflows;
  const coordination = yield* Coordination;
  const harness = yield* Harness;
  const ledger = yield* RunLedger;
  const recorder = yield* RunRecorder;
  const actionPlans = yield* WorkflowActionPlanStore;
  const registry = yield* WorkspaceRegistry;
  const observationStore = yield* TriggerObservationStore;
  const triggerObservation = yield* TriggerObservation;
  const runControl = yield* RunControl;
  const toolGate = yield* ToolGate;
  const { executionContext, pullRequestBuildInput } = yield* RunExecutionContext.make();
  const {
    previousRefusals,
    takePriorRefusal,
    settleClaimed,
    claimItem,
    complete,
    parkCappedLineage,
    skipNoLongerMatching,
    rejectPlan,
    refuseResult,
    declineLaunch,
    refusePreparation,
    recoverClaimed,
    settleCompletion,
    followCompletion,
    actOnResult,
  } = yield* RunAttempts.make(pullRequestBuildInput);
  const preparation = yield* makeRunPreparation;
  const runEngineTools = yield* makeRunEngineTools;
  const touchpointGate = Semaphore.makeUnsafe(1);

  const settleInterrupted = (claimed: Ref.Ref<RunAttempts.ClaimState>) =>
    Effect.flatMap(Ref.get(claimed), (state) =>
      settleClaimed(claimed, RunAttempts.ClaimState.$is("Attempted")(state) ? state.status : "interrupted"),
    );

  const parkRun = (
    admission: TriggerAdmission,
    reason: ParkReason,
    key: RunAttempts.ClaimedWork["key"],
    run: RunId,
  ) =>
    coordination
      .park(admission.event.key, reason, key)
      .pipe(Effect.andThen(observationStore.putAll([actedAdmission(admission, run)])));

  const parkCancelled =
    (admission: TriggerAdmission, claimed: Ref.Ref<RunAttempts.ClaimState>, run: RunId) =>
    ({ note }: ManualCancellation) =>
      Effect.flatMap(Ref.get(claimed), (state) =>
        RunAttempts.ClaimState.$is("Idle")(state)
          ? Effect.void
          : parkRun(admission, ParkReason.cases.Cancelled.make({ note }), state.key, run).pipe(
              Effect.andThen(settleInterrupted(claimed)),
            ),
      ).pipe(Effect.catchCause((cause) => Effect.logError("cancelled Run could not be parked", { cause })));

  const declineRun = (reason: RunPlanRejection) =>
    Effect.logDebug("Run Plan rejected", { reason }).pipe(Effect.map(() => "waiting" as const));

  const executeRaw = Effect.fn("WorkflowRun.execute")(function* (
    admitted: TriggerAdmission,
    claimed: Ref.Ref<RunAttempts.ClaimState>,
    id: RunId,
    runStarted: Effect.Effect<void>,
  ) {
    const pendingPlan = yield* actionPlans.pending(keyOf(admitted.event.key), admitted.subscription.workflow);
    const stalePlan = pendingPlan !== null && pendingPlan.revision !== admitted.event.revision;
    const operationId =
      pendingPlan?.revision === admitted.event.revision
        ? pendingPlan.operation
        : admitted.subscription.operation;
    if (stalePlan) {
      yield* actionPlans.remove(pendingPlan.item, pendingPlan.workflow, pendingPlan.attempt);
    }
    const resumesPendingPlan = pendingPlan !== null && !stalePlan;
    const resumed = resumesPendingPlan
      ? {
          plan: pendingPlan,
          work: RunAttempts.ClaimState.Claimed({
            key: operationKeyOf(admitted, pendingPlan.operation),
            run: null,
            lineageParent: resumedLineageParentOf(admitted, pendingPlan),
          }),
        }
      : null;
    const pendingClaim = resumed === null ? null : yield* claimItem(admitted, claimed, resumed.work);
    if (resumed !== null) {
      if (yield* parkCappedLineage(admitted, resumed.work.key)) return "completed" as const;
      const completion = actionPlanCompletion(yield* executeWorkflowActionPlan(resumed.plan, admitted));
      yield* settleCompletion(admitted, claimed, resumed.work, completion);
      if (!RunCompletionRoute.$is("Replan")(completion.route)) {
        return yield* followCompletion(admitted, resumed.work, completion, resumed.plan.attempt);
      }
    }
    const admission = resumed === null ? admitted : replannedAdmission(admitted, resumed.plan);

    const record = yield* workflows.get({ id: admission.subscription.workflow });
    const startable = startableOperation(record, admission, operationId);
    if (startable === null) {
      yield* observationStore.complete(admission, "withdrawn");
      return "skipped" as const;
    }
    const { document, operation } = startable;
    if (admission.event.payload?._tag === "GranolaNoteRejected") {
      return yield* rejectPlan(admission, admission.event.payload.reason);
    }
    const current = yield* triggerObservation.recheck(admission);
    if (Recheck.$is("Ended")(current)) return yield* skipNoLongerMatching(admission, current.reason);
    if (Recheck.$is("Waiting")(current)) return "waiting" as const;

    const key = operationKeyOf(admission, operation.id);
    const catalogResult = yield* workflows.catalog;
    const registryState = yield* registry.state;
    const workspace =
      registryState.workspaces.find(({ config }) => config.id === admission.event.workspace) ?? null;
    const outputWorkspaces = selectedWorkspaceIds(document, registryState.workspaces);
    const resultSchema = workflowOperationResultSchema(
      operation,
      catalogResult.catalog,
      outputWorkspaces,
      itemWorkspaceOf(admission),
    );
    const toolWorkspaces = registryState.workspaces.filter(({ config }) =>
      outputWorkspaces.includes(config.id),
    );
    const preflight = yield* preparation.preflight(operation, catalogResult.machine);
    const ready = readyHarness(preflight);
    if (Result.isFailure(ready)) return yield* declineRun(ready.failure);
    const selectedHarness = ready.success.name;
    const skills = yield* preparation.admittedSkills(workspace, operation.requires);
    const requiredSkill = skills.find(({ identity }) => operation.requires.some((need) => need === identity));
    const requiredSkillUnsupplied =
      requiredSkill !== undefined && !ready.success.projectedMembers.includes("Skills");
    if (requiredSkillUnsupplied) {
      return yield* rejectPlan(
        admission,
        `${selectedHarness} does not project Skills, so it cannot supply the required Skill ${requiredSkill.identity}`,
      );
    }

    const preparing = RunAttempts.ClaimState.Claimed({ key, run: null, lineageParent: null });
    const claim = pendingClaim ?? (yield* claimItem(admission, claimed, preparing));
    if (yield* parkCappedLineage(admission, key)) return "completed" as const;
    const startedAtMillis = yield* Clock.currentTimeMillis;
    const runWorkspace = runWorkspaceOf(admission);
    const priorRefusal = yield* takePriorRefusal(keyOf(admission.event.key));
    const prepared = yield* preparation
      .prepare({
        admission,
        workspace,
        operation,
        harness: selectedHarness,
        run: { id, workspace: runWorkspace, startedAtMillis },
        pendingPlanAttempt: resumed?.plan.attempt ?? null,
        resend: RunAttempts.resendOf(priorRefusal, key),
      })
      .pipe(Effect.catchTag("CheckoutRefused", Effect.succeed));
    if (prepared instanceof CheckoutRefused) {
      return yield* refusePreparation(admission, claimed, preparing, prepared.message, prepared.park);
    }
    const resolution = resolveRunPlan({
      id,
      operation,
      harness: preflight,
      admission,
      workflow: record,
      catalog: catalogResult.catalog,
      outputWorkspaces,
      workspaceCheckout: workspace === null ? null : prepared.checkout.path,
      worktreeSetup: workspace?.config.worktrees?.setup ?? [],
      instructions: prepared.instructions,
      previousResultIssues: priorRefusal?.agentText ?? null,
      resendRequest: prepared.resendRequest,
      lineageArtifacts: prepared.lineageArtifacts,
      claim,
      handback: prepared.handback,
      gitOperationInProgress: prepared.checkout.operationInProgress,
      skills,
      mcp: prepared.mcp,
      subagents: prepared.subagents,
    });
    if (RunPlanResolution.$is("Rejected")(resolution)) return yield* declineRun(resolution.reason);
    const { plan, toolNeeds } = resolution;
    const access = yield* admittedRunAccess(admission, plan.sandbox, workspace);
    if (Result.isFailure(access)) {
      const { message, park } = access.failure;
      return yield* refusePreparation(admission, claimed, preparing, message, park);
    }
    const runFields: RunRecord = {
      id,
      workspace: runWorkspace,
      workItem: runWorkItemOf(admission),
      workflow: record.id,
      operation: operation.id,
      harness: selectedHarness,
      branch: prepared.checkout.branch,
      session: prepared.session,
      usage: null,
      status: "running",
      startedAtMillis,
      endedAtMillis: null,
    };
    const subject = admission.event.subject;
    const run = subject ? { ...runFields, subject } : runFields;
    const accepted = RunAttempts.ClaimState.Claimed({ key, run: id, lineageParent: id });
    yield* Ref.set(claimed, accepted).pipe(
      Effect.andThen(ledger.acceptRun(run, plan)),
      Effect.andThen(runStarted),
      Effect.uninterruptible,
    );

    const runOwnsWorktree = workspace !== null && prepared.checkout.branch !== null;
    const runWorktree = runOwnsWorktree ? { workspace, path: prepared.checkout.path } : null;
    const engineTools = yield* runEngineTools(toolNeeds, toolWorkspaces, runWorktree);
    const harnessStarted = yield* Ref.make(false);
    const eventsExit = yield* toolGate.open(plan.harness.profile, prepared.mcp.gated).pipe(
      Effect.flatMap((gateTokens) =>
        harness
          .run({
            plan,
            session: prepared.session,
            mcpCredentials: gateTokens,
            access: access.success,
            engineTools: engineTools.tools,
          })
          .pipe(
            Stream.tap((event) =>
              recorder.record(run, event).pipe(Effect.andThen(Ref.set(harnessStarted, true))),
            ),
            Stream.filter(agUiIsStructuredOutputComplete),
            Stream.runLast,
          ),
      ),
      Effect.scoped,
      Effect.timeout(defaultRunBudget(operation.permissionProfile)),
      Effect.exit,
    );
    if (Exit.isFailure(eventsExit)) {
      yield* recorder.record(run, failedTerminal);
      const precondition = (yield* Ref.get(harnessStarted)) ? null : retryableLaunchFailure(eventsExit.cause);
      if (precondition) return yield* declineLaunch(claimed, run.id, precondition);
      return yield* refuseResult(admission, claimed, accepted, harnessStreamFailed(eventsExit.cause));
    }

    const decoded = acceptOperationResult({
      event: Option.getOrUndefined(eventsExit.value),
      schema: resultSchema,
      structuredOutput: harness.capabilities(selectedHarness)?.structuredOutput,
    });
    if (Result.isFailure(decoded)) return yield* refuseResult(admission, claimed, accepted, decoded.failure);

    yield* Ref.update(previousRefusals, (current) => {
      const next = new Map(current);
      next.delete(keyOf(admission.event.key));
      return next;
    });
    if (decoded.success.stuck) {
      const completion = stuckCompletion(decoded.success.summary);
      yield* settleCompletion(admission, claimed, accepted, completion);
      return yield* followCompletion(admission, accepted, completion, run.id);
    }

    return yield* actOnResult({
      admission,
      claimed,
      accepted,
      run,
      output: decoded.success,
      startedAtMillis,
      plan: {
        document,
        operation,
        catalog: catalogResult.catalog,
        workspaces: registryState.workspaces,
        workflowRevision: record.publishedRevision ?? record.workingRevision,
        pullRequestSnapshots: yield* engineTools.reviewedPullRequests,
      },
    });
  });

  const isWaiting = Effect.fn("WorkflowRun.isWaiting")(function* (admission: TriggerAdmission) {
    const pendingPlan = yield* actionPlans.pending(
      keyOf(admission.event.key),
      admission.subscription.workflow,
    );
    if (pendingPlan?.revision === admission.event.revision) return false;
    const record = yield* workflows.get({ id: admission.subscription.workflow });
    const recheckDecides =
      startableOperation(record, admission, admission.subscription.operation) !== null &&
      admission.event.payload?._tag !== "GranolaNoteRejected";
    if (!recheckDecides) return false;
    return Recheck.$is("Waiting")(yield* triggerObservation.recheck(admission));
  });

  const executeToOutcome = Effect.fn("WorkflowRun.executeToOutcome")(function* (
    admission: TriggerAdmission,
    runStarted: Effect.Effect<void>,
  ) {
    const claimed = yield* Ref.make<RunAttempts.ClaimState>(RunAttempts.ClaimState.Idle());
    const id = RunId.make(SecureRandom.uuidV4Unsafe());
    return yield* runControl
      .run(
        id,
        executeRaw(admission, claimed, id, runStarted).pipe(
          Effect.catchCauseIf(
            (cause) => !Cause.hasInterruptsOnly(cause),
            (cause) => recoverClaimed(admission, claimed, cause),
          ),
        ),
        parkCancelled(admission, claimed, id),
      )
      .pipe(Effect.onInterrupt(() => settleInterrupted(claimed)));
  });

  const executeAdmission = (admission: TriggerAdmission, runStarted: Effect.Effect<void> = Effect.void) =>
    observationStore.admissions.pipe(
      Effect.map((admissions) => {
        const stored = admissions.find(
          (candidate) =>
            keyOf(candidate.event.key) === keyOf(admission.event.key) &&
            candidate.event.revision === admission.event.revision &&
            candidate.subscription.workflow === admission.subscription.workflow &&
            candidate.subscription.trigger === admission.subscription.trigger,
        );
        return stored === undefined ? admission : { ...stored, event: admission.event };
      }),
      Effect.flatMap((current) =>
        Effect.reduce(
          Array.from({ length: maxLineageHops + 1 }),
          (): AdmissionExecutionState => ({ current, outcome: "completed" }),
          (state) => {
            if (state.current === null) return Effect.succeed(state);
            return executeToOutcome(state.current, runStarted).pipe(
              Effect.scoped,
              Effect.flatMap((next) => {
                if (Predicate.isString(next)) {
                  return Effect.succeed<AdmissionExecutionState>({ current: null, outcome: next });
                }
                return observationStore
                  .putAll([next])
                  .pipe(
                    Effect.map((): AdmissionExecutionState => ({ current: next, outcome: state.outcome })),
                  );
              }),
            );
          },
        ),
      ),
      Effect.provide(executionContext),
      Effect.map(({ outcome }) => outcome),
    );

  const touchpoints = yield* RunTouchpoints.make({
    complete,
    executeAdmission,
    pullRequestBuildInput,
  });

  const touchpoint = <A, E, R>(effect: Effect.Effect<A, E, R>) =>
    effect.pipe(
      Effect.mapError((error) =>
        Schema.is(WorkflowTouchpointFailure)(error)
          ? error
          : touchpointFailure("unavailable", error instanceof Error ? error.message : String(error)),
      ),
    );

  const runTouchpoint = <A, E, R>(effect: Effect.Effect<A, E, R>) =>
    touchpointGate.withPermit(touchpoint(effect).pipe(Effect.provide(executionContext)));

  return {
    execute: executeAdmission,
    isWaiting,
    refreshReviewPlans: () => touchpointGate.withPermit(touchpoints.refreshReviewPlans()),
    approve: (payload: Parameters<typeof touchpoints.approve>[0]) =>
      runTouchpoint(touchpoints.approve(payload)),
    reject: (payload: Parameters<typeof touchpoints.reject>[0]) => runTouchpoint(touchpoints.reject(payload)),
    chooseAnswer: (payload: Parameters<typeof touchpoints.chooseAnswer>[0]) =>
      runTouchpoint(touchpoints.chooseAnswer(payload)),
    handBack: (payload: Parameters<typeof touchpoints.handBack>[0]) =>
      runTouchpoint(touchpoints.handBack(payload)),
  } as const;
});

export const WorkflowRun = Context.Reference<Effect.Success<typeof make>>(
  "@cogwork/engine/workflow-run/WorkflowRun",
  {
    defaultValue: () => ({
      execute: () => Effect.succeed("completed" as const),
      isWaiting: () => Effect.succeed(false),
      refreshReviewPlans: () => Effect.void,
      approve: () =>
        Effect.fail(new WorkflowTouchpointFailure({ reason: "unavailable", message: "unavailable" })),
      reject: () =>
        Effect.fail(new WorkflowTouchpointFailure({ reason: "unavailable", message: "unavailable" })),
      chooseAnswer: () =>
        Effect.fail(new WorkflowTouchpointFailure({ reason: "unavailable", message: "unavailable" })),
      handBack: () =>
        Effect.fail(new WorkflowTouchpointFailure({ reason: "unavailable", message: "unavailable" })),
    }),
  },
);

export const layer = Layer.effect(WorkflowRun, make);
