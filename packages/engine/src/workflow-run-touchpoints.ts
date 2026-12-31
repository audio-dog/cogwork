import {
  keyOf,
  type ParkReason,
  Principal,
  type RunId,
  WorkflowActionPlan,
  WorkflowActionPlanStep,
  WorkflowTouchpointFailure,
  type WorkItemRef,
} from "@cogwork/contracts";
import * as Clock from "effect/Clock";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";
import * as Struct from "effect/Struct";

import { Coordination } from "./coordination";
import type { GitError } from "./git/git";
import { WorktreeManager } from "./git/worktree";
import { operationInProgressSummary } from "./git/worktree-diagnostics";
import type { RegisteredWorkspace } from "./projector";
import { WorkspaceRegistry } from "./registry-service";
import { SourceControlProvider } from "./source-control";
import type { TriggerAdmission } from "./triggers/trigger-observation-admission";
import { TriggerObservationStore } from "./triggers/trigger-observation-store";
import { WorkflowActionPlanStore } from "./workflow-action-plan-store";
import { operationKeyOf } from "./workflow-run-admission";
import * as PendingPlan from "./workflow-run-pending-plan";

export const touchpoint = <A, E, R>(effect: Effect.Effect<A, E, R>) =>
  effect.pipe(
    Effect.mapError((error) =>
      Schema.is(WorkflowTouchpointFailure)(error)
        ? error
        : PendingPlan.touchpointFailure(
            "unavailable",
            error instanceof Error ? error.message : String(error),
          ),
    ),
  );

type WorktreeBlocked = Extract<ParkReason, { readonly _tag: "WorktreeBlocked" }>;

const probedWorktreePath = ({ reason, path }: WorktreeBlocked) => (reason === "detached" ? undefined : path);

const waitingReviewTarget = (plan: WorkflowActionPlan) => {
  const waiting = plan.steps.some(
    ({ entry, status }) => entry === "cogwork.wait-for-approval" && status === "pending",
  );
  if (!waiting) return Option.none();
  return Option.fromNullishOr(
    plan.steps.find(({ target }) => Predicate.isTagged(target, "NamedPullRequest"))?.target,
  );
};

const skipFailedProbe = (path: string, error: GitError) =>
  Effect.logWarning("worktree probe failed; handing back without it", {
    path,
    message: error.message,
  }).pipe(Effect.as(null));

export const make = Effect.fn("WorkflowRun.makeTouchpoints")(function* <E, R>(
  dependencies: PendingPlan.PendingPlanDependencies<E, R>,
) {
  const { complete } = dependencies;
  const coordination = yield* Coordination;
  const actionPlans = yield* WorkflowActionPlanStore;
  const registry = yield* WorkspaceRegistry;
  const observationStore = yield* TriggerObservationStore;
  const sourceControl = Option.getOrNull(yield* Effect.serviceOption(SourceControlProvider));
  const worktrees = Option.getOrNull(yield* Effect.serviceOption(WorktreeManager));
  const { currentPlan, rebuildPlan, recordDecision, finishTouchpointPlan, executeClaimedPlan } =
    yield* PendingPlan.make(dependencies);

  const refreshReviewPlan = Effect.fn("WorkflowRun.refreshReviewPlan")(function* (
    source: SourceControlProvider["Service"],
    plan: WorkflowActionPlan,
    admissions: ReadonlyArray<TriggerAdmission>,
    workspaces: ReadonlyArray<RegisteredWorkspace>,
  ) {
    const waitingTarget = waitingReviewTarget(plan);
    if (Option.isNone(waitingTarget)) return;
    const target = waitingTarget.value;
    if (!Predicate.isTagged(target, "NamedPullRequest")) return;
    const workspace = workspaces.find(({ config }) => config.id === target.workspace);
    if (!workspace) return;
    const pullRequest = yield* source.readPullRequest(workspace, `#${target.number}`);
    if (pullRequest === null || pullRequest.headSha === target.headSha) return;
    const admission = admissions.find(
      (candidate) =>
        keyOf(candidate.event.key) === plan.item &&
        candidate.subscription.workflow === plan.workflow &&
        candidate.event.revision === plan.revision,
    );
    if (!admission) return;
    yield* coordination.handBack(admission.event.key, {
      by: "cogwork",
      note: "The pull request received a new commit. Review the new head.",
    });
    yield* actionPlans.remove(plan.item, plan.workflow, plan.attempt);
  });

  const refreshReviewPlans = Effect.fn("WorkflowRun.refreshReviewPlans")(function* () {
    if (sourceControl === null) return;
    const plans = yield* actionPlans.list;
    const admissions = yield* observationStore.admissions;
    const workspaces = (yield* registry.state).workspaces;
    yield* Effect.forEach(plans, (plan) => refreshReviewPlan(sourceControl, plan, admissions, workspaces), {
      discard: true,
      concurrency: 1,
    });
  });

  const approve = Effect.fn("WorkflowRun.approve")(function* (payload: {
    readonly item: WorkItemRef;
    readonly attempt: RunId;
    readonly digest: string;
    readonly edits?: Readonly<Record<string, string>>;
  }) {
    yield* refreshReviewPlans();
    const { plan, admission } = yield* currentPlan(payload.item, payload.attempt);
    const waiting = plan.steps.some(
      ({ entry, status }) => entry === "cogwork.wait-for-approval" && status === "pending",
    );
    if (!waiting) {
      return yield* PendingPlan.failTouchpoint("not-awaiting-approval", "The item is not awaiting approval");
    }
    if (plan.digest !== payload.digest) {
      return yield* PendingPlan.failTouchpoint("stale-digest", "The plan changed after it was displayed");
    }
    const edits = payload.edits ?? {};
    const knownInputs = new Set(Object.keys(plan.inputs));
    const unknownEdit = Object.keys(edits).find((field) => !knownInputs.has(field));
    if (unknownEdit !== undefined) {
      return yield* PendingPlan.failTouchpoint(
        "invalid-edits",
        `The plan has no editable input ${unknownEdit}`,
      );
    }
    const rebuilt =
      Object.keys(edits).length === 0
        ? plan
        : yield* rebuildPlan(
            plan,
            admission,
            plan.answers,
            { ...plan.inputs, ...edits },
            plan.createdAtMillis,
          );
    const approved = WorkflowActionPlan.make(
      Struct.assign(rebuilt, {
        steps: rebuilt.steps.map((step) =>
          step.entry === "cogwork.wait-for-approval"
            ? WorkflowActionPlanStep.make(Struct.assign(step, { status: "completed" as const }))
            : step,
        ),
      }),
    );
    const latest = yield* coordination.read(admission.event.key);
    if (latest.revision?.observed !== undefined && latest.revision.observed !== approved.revision) {
      return yield* PendingPlan.failTouchpoint(
        "stale-attempt",
        `Attempt ${approved.attempt} is no longer current`,
      );
    }
    yield* actionPlans.save(approved);
    yield* recordDecision(approved, "workflow.plan-approved", { digest: approved.digest });
    const execution = yield* executeClaimedPlan(approved, admission);
    yield* finishTouchpointPlan(approved, admission, execution);
    return approved.digest;
  });

  const reject = Effect.fn("WorkflowRun.reject")(function* (payload: {
    readonly item: WorkItemRef;
    readonly attempt: RunId;
    readonly note?: string;
  }) {
    const { plan, admission } = yield* currentPlan(payload.item, payload.attempt);
    const waiting = plan.steps.some(
      ({ entry, status }) => entry === "cogwork.wait-for-approval" && status === "pending",
    );
    if (!waiting) {
      return yield* PendingPlan.failTouchpoint("not-awaiting-approval", "The item is not awaiting approval");
    }
    const latest = yield* coordination.read(admission.event.key);
    if (latest.revision?.observed !== undefined && latest.revision.observed !== plan.revision) {
      return yield* PendingPlan.failTouchpoint(
        "stale-attempt",
        `Attempt ${plan.attempt} is no longer current`,
      );
    }
    yield* recordDecision(plan, "workflow.plan-rejected", {
      digest: plan.digest,
      note: payload.note ?? null,
    });
    yield* actionPlans.remove(plan.item, plan.workflow, plan.attempt);
    yield* coordination.recordAttempt(admission.event.key, {
      operation: operationKeyOf(admission, plan.operation),
      outcome: "succeeded",
      lineage: admission.lineage,
    });
    yield* complete(admission);
  });

  const chooseAnswer = Effect.fn("WorkflowRun.chooseAnswer")(function* (payload: {
    readonly item: WorkItemRef;
    readonly attempt: RunId;
    readonly answers: Readonly<Record<string, string>>;
    readonly inputs: Readonly<Record<string, string>>;
  }) {
    const { plan, admission } = yield* currentPlan(payload.item, payload.attempt);
    const handedToPerson = plan.steps.some(
      ({ entry, status }) => entry === "cogwork.hand-to-me" && status === "completed",
    );
    if (!handedToPerson) {
      return yield* PendingPlan.failTouchpoint("not-handed-to-you", "The item is not handed to you");
    }
    const rebuilt = yield* rebuildPlan(
      plan,
      admission,
      payload.answers,
      { ...plan.inputs, ...payload.inputs },
      yield* Clock.currentTimeMillis,
    );
    const latest = yield* coordination.read(admission.event.key);
    if (latest.revision?.observed !== undefined && latest.revision.observed !== rebuilt.revision) {
      return yield* PendingPlan.failTouchpoint(
        "stale-attempt",
        `Attempt ${rebuilt.attempt} is no longer current`,
      );
    }
    const principal = yield* Principal;
    yield* coordination.handBack(payload.item, { by: principal.id });
    yield* actionPlans.save(rebuilt);
    yield* recordDecision(rebuilt, "workflow.answer-chosen", {
      answers: payload.answers,
    });
    const execution = yield* executeClaimedPlan(rebuilt, admission);
    yield* finishTouchpointPlan(rebuilt, admission, execution);
  });

  const refuseBlockedWorktree = Effect.fn("WorkflowRun.refuseBlockedWorktree")(function* (
    blocked: WorktreeBlocked,
  ) {
    if (worktrees === null) return;
    const path = probedWorktreePath(blocked);
    if (path === undefined) return;
    const operation = yield* worktrees
      .operationInProgress(path)
      .pipe(Effect.catchTag("GitError", (error) => skipFailedProbe(path, error)));
    if (operation === null) return;
    return yield* PendingPlan.failTouchpoint(
      "worktree-blocked",
      `Hand Back needs the worktree at ${path}: ${operationInProgressSummary(blocked.branch, operation)} Finish or abort it first.`,
    );
  });

  const handBack = Effect.fn("WorkflowRun.handBack")(function* (payload: {
    readonly item: WorkItemRef;
    readonly note?: string;
  }) {
    const view = yield* coordination.read(payload.item);
    if (view.park === null) {
      return yield* PendingPlan.failTouchpoint("not-found", "This item is not parked");
    }
    if (Predicate.isTagged(view.park.reason, "WorktreeBlocked"))
      yield* refuseBlockedWorktree(view.park.reason);
    const principal = yield* Principal;
    yield* coordination.handBack(payload.item, { by: principal.id, note: payload.note });
  });

  return { refreshReviewPlans, approve, reject, chooseAnswer, handBack };
});
