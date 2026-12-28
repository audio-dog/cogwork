import {
  type AgUiEvent,
  keyOf,
  ParkReason,
  type RunId,
  type RunRecord,
  type TokenUsage,
  WorkflowActionPlan,
  type WorkflowOperationElement,
} from "@cogwork/contracts";
import type * as Cause from "effect/Cause";
import * as Clock from "effect/Clock";
import * as Data from "effect/Data";
import * as Effect from "effect/Effect";
import * as Metric from "effect/Metric";
import * as Ref from "effect/Ref";
import * as Result from "effect/Result";
import * as Schema from "effect/Schema";

import { type BranchLeaseBusy, busyReason } from "./branch-lease";
import { Coordination } from "./coordination";
import type { HarnessError } from "./harness";
import {
  failureDetail,
  RefusedResult,
  refusalForAgent,
  refusalForPerson,
  refusalResumesSession,
} from "./operation-result";
import {
  actionPlanCompletion,
  type CompletionAttempt,
  failedAttemptCompletion,
  fanOutCompletion,
  type RunCompletion,
  RunCompletionRoute,
  stillHeldCompletion,
} from "./run-completion";
import { RunLedger } from "./run-ledger";
import { type RunPlanRejection, rejectionReason } from "./run-plan-resolution";
import { RunRecorder } from "./run-recorder";
import type { StackSelection } from "./stack-selection";
import { TriggerObservation } from "./trigger-observation";
import type { TriggerAdmission } from "./trigger-observation-admission";
import { TriggerObservationStore } from "./trigger-observation-store";
import { TriggerEventPayload } from "./trigger-source";
import type { WorkflowActionPlanDecodeError } from "./workflow-action-entry";
import { buildWorkflowActionPlan } from "./workflow-action-plan";
import { WorkflowActionPlanStore } from "./workflow-action-plan-store";
import { executeAndReadWrittenItems } from "./workflow-action-plan-written-items";
import { actedAdmission, handOffAdmission, type operationKeyOf } from "./workflow-run-admission";

const encodeActionPlan = Schema.encodeEffect(Schema.fromJsonString(WorkflowActionPlan));

const noHarnessWork: TokenUsage = { totalTokens: 0 };

const failuresWithoutClaim = Metric.counter("cogwork_workflow_run_failures_without_claim_total", {
  description: "Workflow Run jobs that failed while they held no Claim.",
});

const unexpectedFailureText = (cause: Cause.Cause<unknown>) =>
  failureDetail(cause).trim() || "The Run failed without an error message";

export type ClaimState = Data.TaggedEnum<{
  Idle: Record<never, never>;
  Claimed: {
    readonly key: ReturnType<typeof operationKeyOf>;
    readonly run: RunId | null;
    readonly lineageParent: RunId | null;
  };
  Attempted: {
    readonly key: ReturnType<typeof operationKeyOf>;
    readonly run: RunId | null;
    readonly status: "succeeded" | "failed";
  };
}>;
export const ClaimState = Data.taggedEnum<ClaimState>();
export type ClaimedWork = Data.TaggedEnum.Value<ClaimState, "Claimed">;

export interface PriorRefusal {
  readonly agentText: string;
  readonly key: ClaimedWork["key"];
  readonly resumableRun: RunId | null;
}

const sameOperation = (left: ClaimedWork["key"], right: ClaimedWork["key"]) =>
  left.workflow === right.workflow && left.operation === right.operation;

export const resendOf = (prior: PriorRefusal | null, key: ClaimedWork["key"]) =>
  prior?.resumableRun && sameOperation(prior.key, key)
    ? {
        run: prior.resumableRun,
        request: `${prior.agentText}\n\nDo no other work unless an issue above needs it.`,
      }
    : null;

type BuildInput = Parameters<typeof buildWorkflowActionPlan>[0];

export type PullRequestBuildInput = (
  runBranch: string | null,
) => Pick<BuildInput, "sourceControl" | "worktrees" | "issueTracker" | "runBranch">;

export type AcceptedOutput =
  | BuildInput["output"]
  | { readonly elements: ReadonlyArray<WorkflowOperationElement> };

export interface AcceptedResult {
  readonly admission: TriggerAdmission;
  readonly claimed: Ref.Ref<ClaimState>;
  readonly accepted: ClaimedWork;
  readonly run: RunRecord;
  readonly output: AcceptedOutput;
  readonly startedAtMillis: number;
  readonly plan: Pick<
    BuildInput,
    "document" | "operation" | "catalog" | "workspaces" | "workflowRevision" | "pullRequestSnapshots"
  >;
}

const declineRefusal = {
  unready: (reason: string) => RefusedResult.PullRequestDeclined({ reason }),
  unpublished: (reason: string) => RefusedResult.PullRequestUnpublished({ reason }),
};

const planRefusal = {
  invalid: {
    status: "failed",
    result: ({ message }: WorkflowActionPlanDecodeError) => RefusedResult.ActionPlanRefused({ message }),
  },
  declined: {
    status: "declined",
    result: ({ message, decline = "unready" }: WorkflowActionPlanDecodeError) =>
      declineRefusal[decline](message),
  },
} as const;

const takeRefusal = (current: ReadonlyMap<string, PriorRefusal>, itemKey: string) => {
  const prior = current.get(itemKey) ?? null;
  if (prior === null) return [prior, current] as const;
  return [prior, new Map(current).set(itemKey, { ...prior, resumableRun: null })] as const;
};

export const make = Effect.fn("WorkflowRun.makeAttempts")(function* (
  pullRequestBuildInput: PullRequestBuildInput,
) {
  const coordination = yield* Coordination;
  const ledger = yield* RunLedger;
  const recorder = yield* RunRecorder;
  const actionPlans = yield* WorkflowActionPlanStore;
  const observationStore = yield* TriggerObservationStore;
  const triggerObservation = yield* TriggerObservation;
  const previousRefusals = yield* Ref.make<ReadonlyMap<string, PriorRefusal>>(new Map());

  const takePriorRefusal = (itemKey: string) =>
    Ref.modify(previousRefusals, (current) => takeRefusal(current, itemKey));

  const clearRefusal = (itemKey: string) =>
    Ref.update(previousRefusals, (current) => new Map([...current].filter(([key]) => key !== itemKey)));

  const settleRun = (attempt: RunId | null, status: RunRecord["status"], usage: TokenUsage | null) =>
    attempt === null
      ? Effect.void
      : Effect.flatMap(Clock.currentTimeMillis, (endedAtMillis) =>
          ledger.updateRun(attempt, { status, usage, endedAtMillis }),
        );

  const settleClaimed = Effect.fn("WorkflowRun.settleClaimed")(function* (
    claimed: Ref.Ref<ClaimState>,
    status: RunRecord["status"],
    usage: TokenUsage | null = null,
  ) {
    const settlement = ClaimState.$match(yield* Ref.get(claimed), {
      Idle: () => ({ run: null, next: ClaimState.Idle() }),
      Claimed: ({ key, run }) => ({
        run,
        next:
          status === "interrupted"
            ? ClaimState.Claimed({ key, run: null, lineageParent: null })
            : ClaimState.Idle(),
      }),
      Attempted: ({ run }) => ({ run, next: ClaimState.Idle() }),
    });
    yield* settleRun(settlement.run, status, usage);
    yield* Ref.set(claimed, settlement.next);
  });

  const recordClaimedAttempt = Effect.fn("WorkflowRun.recordClaimedAttempt")(function* (
    admission: TriggerAdmission,
    claimed: Ref.Ref<ClaimState>,
    work: ClaimedWork,
    attempt: CompletionAttempt,
  ) {
    const view = yield* coordination.recordAttempt(admission.event.key, {
      ...attempt,
      operation: work.key,
      lineage: admission.lineage,
    });
    yield* Ref.set(claimed, ClaimState.Attempted({ key: work.key, run: work.run, status: attempt.outcome }));
    return view;
  });

  const claimItem = (
    admission: TriggerAdmission,
    claimed: Ref.Ref<ClaimState>,
    work: ClaimedWork,
    stackSelection?: StackSelection,
  ) =>
    Effect.acquireRelease(
      observationStore.putAll([admission]).pipe(
        Effect.andThen(
          coordination.claim(admission.event.key, {
            operation: work.key,
            lineage: admission.lineage,
            stackSelection,
          }),
        ),
        Effect.tap(() => Ref.set(claimed, work)),
        Effect.tap(() => triggerObservation.clearRejection(admission)),
      ),
      (activeClaim) =>
        coordination
          .release(admission.event.key, activeClaim)
          .pipe(Effect.catch((error) => Effect.logError("Workflow Claim release failed", { error }))),
    );

  const complete = Effect.fn("WorkflowRun.complete")(function* (admission: TriggerAdmission) {
    yield* observationStore.complete(admission, "acted");
  });

  const parkCappedLineage = Effect.fn("WorkflowRun.parkCappedLineage")(function* (
    admission: TriggerAdmission,
    key: ReturnType<typeof operationKeyOf>,
  ) {
    const view = yield* coordination.read(admission.event.key);
    if (!view.counters(key).hopCapped) return false;
    yield* coordination.park(admission.event.key, ParkReason.cases.HopCap.make({}), key);
    yield* complete(admission);
    return true;
  });

  const skipNoLongerMatching = Effect.fn("WorkflowRun.skipNoLongerMatching")(function* (
    admission: TriggerAdmission,
    reason: string,
  ) {
    const skipped: TriggerAdmission = {
      ...admission,
      event: { ...admission.event, payload: TriggerEventPayload.cases.NoLongerMatches.make({ reason }) },
    };
    yield* observationStore.putAll([skipped]);
    yield* complete(skipped);
    return "skipped" as const;
  });

  const rejectPlan = (admission: TriggerAdmission, reason: string) =>
    coordination
      .park(admission.event.key, ParkReason.cases.PlanRejected.make({ reason, entry: admission.event.entry }))
      .pipe(
        Effect.andThen(complete(admission)),
        Effect.map(() => "skipped" as const),
      );

  const declineRun = (admission: TriggerAdmission, rejection: RunPlanRejection) =>
    triggerObservation
      .recordRejection(admission, rejectionReason(rejection))
      .pipe(Effect.as("waiting" as const));

  const waitForBranch = (admission: TriggerAdmission, busy: BranchLeaseBusy) =>
    triggerObservation.recordRejection(admission, busyReason(busy)).pipe(Effect.as("waiting" as const));

  const parkClaimed = Effect.fn("WorkflowRun.parkClaimed")(function* (
    admission: TriggerAdmission,
    work: ClaimedWork,
    reason: ParkReason,
  ) {
    yield* coordination.park(admission.event.key, reason, work.key);
    if (work.lineageParent !== null) {
      yield* observationStore.putAll([actedAdmission(admission, work.lineageParent)]);
    }
    return "completed" as const;
  });

  const failAttempt = Effect.fn("WorkflowRun.failAttempt")(function* (
    admission: TriggerAdmission,
    claimed: Ref.Ref<ClaimState>,
    work: ClaimedWork,
    reason: string,
    status: "failed" | "declined" = "failed",
  ) {
    const view = yield* recordClaimedAttempt(admission, claimed, work, { outcome: "failed", reason });
    const completion = failedAttemptCompletion(view, work.key, reason, status);
    yield* settleClaimed(claimed, completion.settle);
    if (!RunCompletionRoute.$is("Exhaust")(completion.route)) return "retry" as const;
    return yield* parkClaimed(admission, work, completion.route.park);
  });

  const refusePreparation = Effect.fn("WorkflowRun.refusePreparation")(function* (
    admission: TriggerAdmission,
    claimed: Ref.Ref<ClaimState>,
    work: ClaimedWork,
    reason: string,
    park: ParkReason | null,
  ) {
    if (park === null) return yield* failAttempt(admission, claimed, work, reason);
    yield* recordClaimedAttempt(admission, claimed, work, { outcome: "failed", reason });
    yield* settleClaimed(claimed, "failed");
    return yield* parkClaimed(admission, work, park);
  });

  const refuseResult = Effect.fn("WorkflowRun.refuseResult")(function* (
    admission: TriggerAdmission,
    claimed: Ref.Ref<ClaimState>,
    work: ClaimedWork,
    refusal: RefusedResult,
    status: "failed" | "declined" = "failed",
  ) {
    const prior: PriorRefusal = {
      agentText: refusalForAgent(refusal),
      key: work.key,
      resumableRun: refusalResumesSession(refusal) ? work.run : null,
    };
    yield* Ref.update(previousRefusals, (current) => new Map(current).set(keyOf(admission.event.key), prior));
    return yield* failAttempt(admission, claimed, work, refusalForPerson(refusal), status);
  });

  const declineLaunch = (claimed: Ref.Ref<ClaimState>, run: RunId, failure: HarnessError) =>
    settleClaimed(claimed, "declined", noHarnessWork).pipe(
      Effect.andThen(() =>
        Effect.logWarning("Harness launch precondition failed; the next poll checks again", {
          run,
          reason: failure.message,
        }),
      ),
      Effect.map(() => "waiting" as const),
    );

  const refusePlan = (
    admission: TriggerAdmission,
    claimed: Ref.Ref<ClaimState>,
    work: ClaimedWork,
    error: WorkflowActionPlanDecodeError,
  ) =>
    error.reason === "unavailable"
      ? settleClaimed(claimed, "failed").pipe(Effect.map(() => "retry" as const))
      : refuseResult(
          admission,
          claimed,
          work,
          planRefusal[error.reason].result(error),
          planRefusal[error.reason].status,
        );

  const waitWithoutClaim = <E>(admission: TriggerAdmission, cause: Cause.Cause<E>) =>
    Effect.logWarning(
      "Workflow Run failed while it held no Claim; the item waits for the next try",
      cause,
    ).pipe(
      Effect.andThen(Metric.update(failuresWithoutClaim, 1)),
      Effect.andThen(
        triggerObservation.recordRejection(admission, `The last try failed: ${unexpectedFailureText(cause)}`),
      ),
      Effect.as("waiting" as const),
    );

  const recoverClaimed = Effect.fn("WorkflowRun.recoverClaimed")(function* <E>(
    admission: TriggerAdmission,
    claimed: Ref.Ref<ClaimState>,
    cause: Cause.Cause<E>,
  ) {
    return yield* ClaimState.$match(yield* Ref.get(claimed), {
      Idle: () => waitWithoutClaim(admission, cause),
      Claimed: (work) => failAttempt(admission, claimed, work, unexpectedFailureText(cause)),
      Attempted: ({ status }) =>
        settleClaimed(claimed, status).pipe(Effect.andThen(() => Effect.failCause(cause))),
    });
  });

  const executePlan = Effect.fn("WorkflowRun.executePlan")(function* (
    actionPlan: WorkflowActionPlan,
    admission: TriggerAdmission,
  ) {
    const completion = actionPlanCompletion(yield* executeAndReadWrittenItems(actionPlan, admission));
    if (!RunCompletionRoute.$is("Complete")(completion.route)) return completion;
    return (yield* triggerObservation.stillHolds(admission))
      ? stillHeldCompletion(actionPlan.summary)
      : completion;
  });

  const settleCompletion = Effect.fn("WorkflowRun.settleCompletion")(function* (
    admission: TriggerAdmission,
    claimed: Ref.Ref<ClaimState>,
    work: ClaimedWork,
    completion: RunCompletion,
  ) {
    if (completion.attempt !== null) {
      yield* recordClaimedAttempt(admission, claimed, work, completion.attempt);
    }
    yield* settleClaimed(claimed, completion.settle);
  });

  const followCompletion = (
    admission: TriggerAdmission,
    work: ClaimedWork,
    completion: RunCompletion,
    lineageParent: RunId,
  ) =>
    RunCompletionRoute.$match(completion.route, {
      Complete: () => complete(admission).pipe(Effect.map(() => "completed" as const)),
      HandOff: ({ node }) => Effect.succeed(handOffAdmission(admission, node, lineageParent)),
      Retry: () => Effect.succeed("retry" as const),
      Replan: () => Effect.succeed(actedAdmission(admission, lineageParent)),
      Park: () =>
        observationStore
          .putAll([actedAdmission(admission, lineageParent)])
          .pipe(Effect.map(() => "completed" as const)),
      Exhaust: ({ park }) => parkClaimed(admission, work, park),
      ParkStuck: ({ park }) => parkClaimed(admission, work, park),
      FanOut: ({ children }) =>
        observationStore
          .fanOut(
            admission,
            children.map((child) => child.admission),
          )
          .pipe(Effect.map(() => "completed" as const)),
    });

  const actOnResult = Effect.fn("WorkflowRun.actOnResult")(function* ({
    admission,
    claimed,
    accepted,
    run,
    output,
    startedAtMillis,
    plan,
  }: AcceptedResult) {
    const pullRequestInput = pullRequestBuildInput(run.branch);
    if ("elements" in output) {
      const completion = yield* fanOutCompletion(admission, run.id, output.elements);
      const { children } = completion.route;
      const acceptPlans = (plans: ReadonlyArray<WorkflowActionPlan>) =>
        actionPlans.createAll(plans).pipe(
          Effect.andThen(() =>
            Effect.forEach(
              children,
              ({ admission: child }) =>
                coordination.observe(child.event.key, child.event.revision, child.event.cause),
              { discard: true, concurrency: 1 },
            ),
          ),
          Effect.andThen(settleCompletion(admission, claimed, accepted, completion)),
          Effect.andThen(followCompletion(admission, accepted, completion, run.id)),
        );
      return yield* Effect.forEach(
        children,
        ({ admission: child, element }) =>
          buildWorkflowActionPlan({
            ...plan,
            admission: child,
            output: element,
            attempt: run.id,
            createdAtMillis: startedAtMillis,
            ...pullRequestInput,
          }),
        { concurrency: 1 },
      ).pipe(
        Effect.matchEffect({
          onFailure: (error) => refusePlan(admission, claimed, accepted, error),
          onSuccess: acceptPlans,
        }),
      );
    }

    const actionPlanResult = yield* Effect.result(
      buildWorkflowActionPlan({
        ...plan,
        admission,
        output,
        attempt: run.id,
        createdAtMillis: yield* Clock.currentTimeMillis,
        ...pullRequestInput,
      }),
    );
    if (Result.isFailure(actionPlanResult)) {
      return yield* refusePlan(admission, claimed, accepted, actionPlanResult.failure);
    }
    const actionPlan = yield* actionPlans.create(actionPlanResult.success);
    const actionPlanEvent: AgUiEvent = {
      type: "CUSTOM",
      name: "workflow.action-plan",
      value: { object: actionPlan, raw: yield* encodeActionPlan(actionPlan).pipe(Effect.orDie) },
    };
    yield* recorder.record(run, actionPlanEvent);
    const completion = yield* executePlan(actionPlan, admission);
    yield* settleCompletion(admission, claimed, accepted, completion);
    return yield* followCompletion(admission, accepted, completion, run.id);
  });

  return {
    takePriorRefusal,
    clearRefusal,
    settleClaimed,
    claimItem,
    complete,
    parkCappedLineage,
    skipNoLongerMatching,
    rejectPlan,
    declineRun,
    waitForBranch,
    refuseResult,
    declineLaunch,
    refusePreparation,
    recoverClaimed,
    executePlan,
    settleCompletion,
    followCompletion,
    actOnResult,
  };
});

export type WorkflowRunAttempts = Effect.Success<ReturnType<typeof make>>;
