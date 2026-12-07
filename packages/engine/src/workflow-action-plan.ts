import {
  issueTrackerErrorIsPermanent,
  keyOf,
  matchWorkflowTransitions,
  ParkReason,
  type RunId,
  type StackedOn,
  WorkflowActionArtifact,
  WorkflowActionPlan,
  type WorkflowActionPlanArtifact,
  WorkflowActionPlanStep,
  WorkflowActionTarget,
  type WorkflowAgentInputValue,
  type WorkflowCatalog,
  type WorkflowCatalogEntry,
  type WorkflowDocument,
  type WorkflowNodeId,
  type WorkflowOperation,
  type WorkflowParameterValue,
  WorkflowWorkspaceSelection,
} from "@cogwork/contracts";
import * as Digest from "effect/crypto/Digest";
import * as Data from "effect/Data";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Predicate from "effect/Predicate";
import * as Result from "effect/Result";
import * as Schema from "effect/Schema";
import * as Struct from "effect/Struct";

import { Coordination } from "./coordination";
import { IssueTracker } from "./issue-tracker";
import type { RegisteredWorkspace } from "./projector";
import { WorkspaceRegistry } from "./registry-service";
import { RequestCaller } from "./request-budget";
import { RunLedger } from "./run-ledger";
import { SlackWrite } from "./slack-write";
import { SourceControlProvider, type SourceControlProviderService } from "./source-control";
import type { TriggerAdmission } from "./trigger-observation-admission";
import { TriggerObservationStore } from "./trigger-observation-store";
import {
  decodeFailure,
  invalidTarget,
  type PullRequestSnapshot,
  WorkflowActionPlanDecodeError,
} from "./workflow-action-entry";
import { WorkflowActionPlanStore } from "./workflow-action-plan-store";
import { actionEntryFor, compareActionPhase } from "./workflow-action-registry";
import { planReadFailure } from "./workflow-actions-source-control";
import { WorkflowArtifactStore } from "./workflow-artifact-store";
import { WorkflowNotifications } from "./workflow-notification";
import { WorktreeManager, type WorktreeManagerService } from "./worktree";

const encodePlanPreview = Schema.encodeEffect(Schema.fromJsonString(Schema.Unknown));

const planPreview = (plan: WorkflowActionPlan) =>
  encodePlanPreview({
    summary: plan.summary,
    steps: plan.steps.map(({ position, entry }) => ({ position, entry })),
  }).pipe(
    Effect.mapError(() =>
      WorkflowActionPlanDecodeError.make({
        reason: "invalid",
        message: "Action plan preview encoding failed",
      }),
    ),
  );

interface OperationOutput {
  readonly summary: string;
  readonly answers: Readonly<Record<string, string>>;
  readonly inputs: Readonly<Record<string, WorkflowAgentInputValue>>;
  readonly workspace?: string;
}

interface BuildInput {
  readonly admission: TriggerAdmission;
  readonly document: WorkflowDocument;
  readonly operation: WorkflowOperation;
  readonly catalog: WorkflowCatalog;
  readonly workspaces: ReadonlyArray<RegisteredWorkspace>;
  readonly output: OperationOutput;
  readonly attempt: RunId;
  readonly createdAtMillis: number;
  readonly workflowRevision: number;
  readonly sourceControl?: SourceControlProviderService;
  readonly worktrees?: WorktreeManagerService;
  readonly runBranch?: string;
  readonly pullRequestSnapshots?: ReadonlyArray<PullRequestSnapshot>;
}

const selectedWorkspaces = (document: WorkflowDocument, workspaces: ReadonlyArray<RegisteredWorkspace>) => {
  const selected = WorkflowWorkspaceSelection.isAnyOf(["Every"])(document.workspaces)
    ? workspaces.map(({ config }) => config.id)
    : document.workspaces.workspaces;
  return workspaces.filter(({ config }) => selected.includes(config.id));
};

const planJson = Schema.fromJsonString(WorkflowActionPlan);

const digestWorkflowActionPlan = Effect.fn("WorkflowActionPlan.digest")(function* (plan: WorkflowActionPlan) {
  const encoded = yield* Schema.encodeEffect(planJson)(
    WorkflowActionPlan.make(Struct.assign(plan, { digest: "pending" })),
  ).pipe(
    Effect.mapError(() =>
      WorkflowActionPlanDecodeError.make({ reason: "invalid", message: "Action plan encoding failed" }),
    ),
  );
  const digest = yield* Digest.Digest;
  return yield* digest.digestHex(Digest.sha256, new TextEncoder().encode(encoded));
});

const cogworkTarget = Effect.succeed<WorkflowActionTarget>(WorkflowActionTarget.cases.Cogwork.make({}));

const targetFor = (
  entry: WorkflowCatalogEntry,
  input: BuildInput,
  coordination: Effect.Success<typeof Coordination>,
  stackedOn: StackedOn | null,
  workspaces: ReadonlyArray<RegisteredWorkspace>,
  inputs: Readonly<Record<string, WorkflowAgentInputValue>>,
  parameters: ReadonlyArray<WorkflowParameterValue>,
) => {
  const context = {
    entry,
    admission: input.admission,
    workspaces,
    inputs,
    parameters,
    workspace: input.output.workspace,
    sourceControl: input.sourceControl,
    worktrees: input.worktrees,
    coordination,
    runBranch: input.runBranch,
    stackedOn,
    pullRequestSnapshots: input.pullRequestSnapshots,
  };
  return (actionEntryFor(entry.key)?.target(context) ?? cogworkTarget).pipe(
    Effect.provideService(RequestCaller, "run-critical"),
  );
};

const inputsFor = Effect.fn("WorkflowActionPlan.inputsFor")(function* (
  entry: WorkflowCatalogEntry,
  output: OperationOutput,
) {
  const inputFor = (
    name: string,
  ): Effect.Effect<readonly [string, WorkflowAgentInputValue], WorkflowActionPlanDecodeError> => {
    const value = output.inputs[name];
    if (value !== undefined && !Predicate.isString(value)) return Effect.succeed([name, value]);
    const trimmed = value?.trim() ?? "";
    return trimmed.length === 0
      ? decodeFailure(`Action ${entry.key} needs non-empty input ${name}`)
      : Effect.succeed([name, trimmed]);
  };
  const entries = yield* Effect.forEach(entry.agentInputs, inputFor, { concurrency: 1 });
  return Object.fromEntries(entries);
});

export const buildWorkflowActionPlan = Effect.fn("WorkflowActionPlan.build")(function* (input: BuildInput) {
  const coordination = yield* Coordination;
  const { stackedOn } = yield* coordination
    .read(input.admission.event.key)
    .pipe(Effect.mapError(planReadFailure));
  const entries = new Map(input.catalog.entries.map((entry) => [entry.key, entry]));
  const matched = matchWorkflowTransitions(input.operation, input.output.answers);
  const actions = matched
    .flatMap(({ actions }) => actions)
    .map((action, documentPosition) => ({ action, documentPosition }))
    .toSorted(
      (left, right) =>
        compareActionPhase(left.action.entry, right.action.entry) ||
        left.documentPosition - right.documentPosition,
    );
  const steps = yield* Effect.forEach(
    actions,
    ({ action }, position) =>
      Effect.gen(function* () {
        const entry = entries.get(action.entry);
        if (entry?.kind !== "action") {
          return yield* decodeFailure(`Unknown action ${action.entry}`);
        }
        const inputs = yield* inputsFor(entry, input.output);
        const workspaces = selectedWorkspaces(input.document, input.workspaces);
        const target = yield* targetFor(
          entry,
          input,
          coordination,
          stackedOn,
          workspaces,
          inputs,
          action.parameters,
        );
        return WorkflowActionPlanStep.make({
          position,
          entry: entry.key,
          parameters: action.parameters,
          inputs,
          target,
          writeKey: `${keyOf(input.admission.event.key)}:${input.operation.id}:${input.attempt}:${position}`,
          status: "pending",
          failures: 0,
          artifact: null,
        });
      }),
    { concurrency: 1 },
  );
  const handOff = matched.flatMap(({ handOff }) => (handOff === null ? [] : [handOff])).at(0) ?? null;
  const content = {
    item: keyOf(input.admission.event.key),
    workflow: input.admission.subscription.workflow,
    attempt: input.attempt,
    operation: input.operation.id,
    revision: input.admission.event.revision,
    createdAtMillis: input.createdAtMillis,
    consumedHandbackAtMillis: 0,
    workflowRevision: input.workflowRevision,
    summary: input.output.summary,
    answers: input.output.answers,
    inputs: input.output.inputs,
    workspace: input.output.workspace ?? null,
    lineage: input.admission.lineage,
    handOff,
    steps,
  } as const;
  const pending = WorkflowActionPlan.make({ ...content, digest: "pending" });
  const digest = yield* digestWorkflowActionPlan(pending);
  return WorkflowActionPlan.make(Struct.assign(pending, { digest }));
});

const isIssueTarget = WorkflowActionTarget.isAnyOf(["CurrentIssue", "ExistingIssue", "NewIssue"]);

const isPullRequestTarget = WorkflowActionTarget.isAnyOf([
  "NewPullRequest",
  "CurrentPullRequest",
  "NamedPullRequest",
]);

const targetWorkspace = (step: WorkflowActionPlanStep) =>
  Option.liftPredicate(step.target, isIssueTarget).pipe(
    Option.filter(
      (target) =>
        actionEntryFor(step.entry)?.row.system === target.app && target.issueTracker.type === target.app,
    ),
    Option.map((target) => ({
      config: { id: target.workspace, issueTracker: target.issueTracker },
      repository: target.repository ?? undefined,
    })),
    Option.getOrNull,
  );

const workspaceApp = ({ config }: RegisteredWorkspace) =>
  config.sourceControl?.type ?? config.issueTracker.type;

const sourceWorkspaceFor = (
  target: { readonly workspace: string; readonly app: string },
  workspaces: ReadonlyArray<RegisteredWorkspace>,
) =>
  Option.fromUndefinedOr(workspaces.find(({ config }) => config.id === target.workspace)).pipe(
    Option.filter((workspace) => workspaceApp(workspace) === target.app),
  );

const sourceTargetWorkspace = (
  step: WorkflowActionPlanStep,
  workspaces: ReadonlyArray<RegisteredWorkspace>,
) =>
  Option.liftPredicate(step.target, isPullRequestTarget).pipe(
    Option.flatMap((target) => sourceWorkspaceFor(target, workspaces)),
    Option.getOrNull,
  );

const replaceStep = (
  plan: WorkflowActionPlan,
  step: WorkflowActionPlanStep,
  update: Partial<WorkflowActionPlanStep>,
) =>
  WorkflowActionPlan.make(
    Struct.assign(plan, {
      steps: plan.steps.map((candidate) =>
        candidate.position === step.position
          ? WorkflowActionPlanStep.make(Object.assign({}, candidate, update))
          : candidate,
      ),
    }),
  );

export type WorkflowActionPlanExecution = Data.TaggedEnum<{
  Complete: { readonly handOff: WorkflowNodeId | null };
  Retry: Record<never, never>;
  Replan: Record<never, never>;
  AwaitingApproval: Record<never, never>;
  HandedToYou: Record<never, never>;
  Parked: Record<never, never>;
}>;
export const WorkflowActionPlanExecution = Data.taggedEnum<WorkflowActionPlanExecution>();

const writeFailed = (step: string, error: string) =>
  ParkReason.cases.WriteFailed.make({ step, error }, { disableChecks: true });

interface ExecutionState {
  readonly plan: WorkflowActionPlan;
  readonly result: WorkflowActionPlanExecution | null;
}

const initialExecutionState = (plan: WorkflowActionPlan): ExecutionState => ({ plan, result: null });

export const executeWorkflowActionPlan = Effect.fn("WorkflowActionPlan.execute")(function* (
  initial: WorkflowActionPlan,
  admission: TriggerAdmission,
) {
  const store = yield* WorkflowActionPlanStore;
  const artifacts = yield* WorkflowArtifactStore;
  const coordination = yield* Coordination;
  const tracker = yield* IssueTracker;
  const notifications = yield* WorkflowNotifications;
  const ledger = yield* RunLedger;
  const sourceControl = Option.getOrNull(yield* Effect.serviceOption(SourceControlProvider));
  const worktrees = Option.getOrNull(yield* Effect.serviceOption(WorktreeManager));
  const registry = Option.getOrNull(yield* Effect.serviceOption(WorkspaceRegistry));
  const registeredWorkspaces = registry === null ? [] : (yield* registry.state).workspaces;
  const slack = yield* SlackWrite;
  const observationStore = yield* TriggerObservationStore;
  const recordArtifact = (artifact: WorkflowActionPlanArtifact | null) =>
    Schema.is(WorkflowActionArtifact)(artifact) ? artifacts.record(artifact) : Effect.void;
  const coordinationView = yield* coordination.read(admission.event.key);
  const handbackAfterPlan = coordinationView.barrierAtMillis > initial.createdAtMillis;
  const hasFreshHandback =
    coordinationView.barrierAtMillis > Math.max(initial.createdAtMillis, initial.consumedHandbackAtMillis);
  const hasFailedWrite = initial.steps.some(({ status }) => status === "failed");
  if (hasFailedWrite && !hasFreshHandback) return WorkflowActionPlanExecution.Parked();
  const executingDraft = initial.steps.find(
    ({ entry, status }) => entry === "slack.draft-reply-in-slack" && status === "executing",
  );
  if (executingDraft) {
    yield* coordination.park(
      admission.event.key,
      ParkReason.cases.DraftOutcomeUnknown.make({ step: executingDraft.entry }),
    );
    const plan = replaceStep(initial, executingDraft, { status: "failed" });
    yield* store.save(plan);
    return WorkflowActionPlanExecution.Parked();
  }
  const handedToPerson = initial.steps.some(
    ({ entry, status }) => entry === "cogwork.hand-to-me" && status === "completed",
  );
  if (handedToPerson && hasFreshHandback) {
    yield* store.remove(initial.item, initial.workflow, initial.attempt);
    return WorkflowActionPlanExecution.Replan();
  }
  const lacksWorkspace = initial.steps.some(
    ({ target, status }) => WorkflowActionTarget.isAnyOf(["NoWorkspace"])(target) && status === "pending",
  );
  if (lacksWorkspace) {
    if (handbackAfterPlan) {
      yield* store.remove(initial.item, initial.workflow, initial.attempt);
      return WorkflowActionPlanExecution.Replan();
    }
    yield* coordination.park(
      admission.event.key,
      ParkReason.cases.NoWorkspaceRecognized.make({ plan: yield* planPreview(initial) }),
    );
    return WorkflowActionPlanExecution.Parked();
  }
  const waiting = initial.steps.find(
    ({ entry, status }) => entry === "cogwork.wait-for-approval" && status === "pending",
  );
  if (waiting && handbackAfterPlan) {
    yield* store.remove(initial.item, initial.workflow, initial.attempt);
    return WorkflowActionPlanExecution.Replan();
  }
  if (waiting) {
    yield* coordination.park(
      admission.event.key,
      ParkReason.cases.AwaitingApproval.make({
        plan: initial.attempt,
        digest: initial.digest,
        revision: initial.revision,
      }),
      { workflow: initial.workflow, operation: initial.operation },
    );
    return WorkflowActionPlanExecution.AwaitingApproval();
  }
  const planForParking = (plan: WorkflowActionPlan) =>
    hasFailedWrite
      ? WorkflowActionPlan.make(
          Struct.assign(plan, { consumedHandbackAtMillis: coordinationView.barrierAtMillis }),
        )
      : plan;
  const pending = initial.steps.filter(({ status }) => status === "pending");
  const state = yield* Effect.reduce(
    pending,
    () => initialExecutionState(initial),
    (state, step) =>
      Effect.gen(function* () {
        if (state.result !== null) return state;
        const executor = actionEntryFor(step.entry)?.execute;
        if (!executor) {
          const error = invalidTarget(step);
          const plan = planForParking(
            replaceStep(state.plan, step, { failures: step.failures + 1, status: "failed" }),
          );
          yield* store.save(plan);
          yield* coordination.park(admission.event.key, writeFailed(step.entry, error.message));
          return { plan, result: WorkflowActionPlanExecution.Parked() } satisfies ExecutionState;
        }
        const executingPlan =
          step.entry === "slack.draft-reply-in-slack"
            ? replaceStep(state.plan, step, { status: "executing" })
            : state.plan;
        if (executingPlan !== state.plan) yield* store.save(executingPlan);
        const executingStep = executingPlan.steps.find(({ position }) => position === step.position) ?? step;
        const workspace = targetWorkspace(executingStep);
        const sourceWorkspace = sourceTargetWorkspace(executingStep, registeredWorkspaces);
        const context = {
          item: admission.event.key,
          plan: executingPlan,
          step: executingStep,
          workspace,
          tracker,
          notifications,
          ledger,
          sourceControl,
          sourceWorkspace,
          worktrees,
          slack,
          actionPlans: store,
          coordination,
          observationStore,
        };
        const result = yield* Effect.result(
          executor(context).pipe(
            Effect.provideService(RequestCaller, "run-critical"),
            Effect.tap(recordArtifact),
          ),
        );
        if (Result.isSuccess(result)) {
          const plan = replaceStep(executingPlan, executingStep, {
            status: "completed",
            artifact: result.success,
          });
          yield* store.save(plan);
          return initialExecutionState(plan);
        }
        const error = result.failure;
        if (Predicate.isTagged(error, "SlackWriteError") && error.reason === "draft-outcome-unknown") {
          yield* coordination.park(
            admission.event.key,
            ParkReason.cases.DraftOutcomeUnknown.make({ step: executingStep.entry }),
          );
          const plan = replaceStep(executingPlan, executingStep, { status: "failed" });
          yield* store.save(plan);
          return { plan, result: WorkflowActionPlanExecution.Parked() } satisfies ExecutionState;
        }
        const failures = executingStep.failures + 1;
        const permanent = Predicate.isTagged(error, "IssueTrackerError")
          ? issueTrackerErrorIsPermanent(error)
          : !error.retryable;
        const parked = permanent || failures >= 3;
        const updated = replaceStep(executingPlan, executingStep, {
          failures,
          status: parked ? "failed" : "pending",
        });
        const plan = parked ? planForParking(updated) : updated;
        yield* store.save(plan);
        if (!parked) {
          return { plan, result: WorkflowActionPlanExecution.Retry() } satisfies ExecutionState;
        }
        yield* coordination.park(admission.event.key, writeFailed(step.entry, error.message));
        return { plan, result: WorkflowActionPlanExecution.Parked() } satisfies ExecutionState;
      }),
  );
  if (state.result !== null) return state.result;
  const hasHandToMe = state.plan.steps.some(
    ({ entry, status }) => entry === "cogwork.hand-to-me" && status === "completed",
  );
  const stopped = state.plan.steps.some(
    ({ entry, status }) => entry === "cogwork.stop" && status === "completed",
  );
  if (hasHandToMe) {
    yield* coordination.park(admission.event.key, ParkReason.cases.HandedToYou.make({}));
    return WorkflowActionPlanExecution.HandedToYou();
  }
  yield* store.remove(state.plan.item, state.plan.workflow, state.plan.attempt);
  const clearsHandOff = stopped;
  return WorkflowActionPlanExecution.Complete({ handOff: clearsHandOff ? null : state.plan.handOff });
});
