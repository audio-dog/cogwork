import {
  keyOf,
  type Lineage,
  ParkReason,
  RunId,
  type WorkflowActionPlan,
  WorkflowAttention as WorkflowAttentionSchema,
  type WorkflowId,
  type WorkflowList,
  type WorkflowParkCommand,
  WorkflowTouchpointFailure,
} from "@cogwork/contracts";
import * as Arr from "effect/Array";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Predicate from "effect/Predicate";

import { Coordination, type CoordinationView } from "./coordination";
import { RunLedger } from "./run-ledger";
import type { TriggerAdmission } from "./trigger-observation-admission";
import { TriggerObservationStore } from "./trigger-observation-store";
import { type TriggerEvent, TriggerEventPayload } from "./trigger-source";
import { Workflows } from "./workflow";
import { WorkflowActionPlanStore } from "./workflow-action-plan-store";

const skipReasonOfPayload = TriggerEventPayload.match({
  GranolaNote: () => null,
  GranolaNoteRejected: ({ reason }) => reason,
  NoLongerMatches: ({ reason }) => reason,
});

const skipReasonOf = ({ payload }: TriggerEvent) => (payload ? skipReasonOfPayload(payload) : null);

export const parkCommandsByReason = {
  Stuck: ["hand-back"],
  Exhausted: ["hand-back"],
  HopCap: ["hand-back"],
  MissingOperation: ["open-workflow", "hand-back"],
  PlanRejected: ["hand-back"],
  WriteFailed: ["hand-back"],
  DraftOutcomeUnknown: ["hand-back"],
  NoWorkspaceRecognized: ["hand-back"],
  WorktreeBlocked: ["hand-back"],
  AwaitingApproval: ["approve", "reject", "hand-back"],
  HandedToYou: ["choose-answer", "hand-back"],
  Cancelled: ["hand-back"],
} satisfies Record<ParkReason["_tag"], ReadonlyArray<WorkflowParkCommand>>;

type WorktreeBlocked = Extract<ParkReason, { readonly _tag: "WorktreeBlocked" }>;

const worktreeBlockedSummaries = {
  "operation-in-progress": ({ branch, operation }: WorktreeBlocked) =>
    `Branch ${branch} has a ${operation ?? "Git operation"} in progress in its worktree. Finish or abort it.`,
  diverged: ({ branch }: WorktreeBlocked) =>
    `Branch ${branch} has diverged from its remote. Reconcile the branch in its worktree.`,
  detached: ({ branch }: WorktreeBlocked) =>
    `The worktree for branch ${branch} is not registered with Git and can hold uncommitted work. Move or remove it.`,
  "unsafe-branch": ({ branch }: WorktreeBlocked) =>
    `Branch ${branch} does not resolve below the worktree root. Use a different branch.`,
} satisfies Record<WorktreeBlocked["reason"], (reason: WorktreeBlocked) => string>;

const summaryByReason = {
  Stuck: (reason: Extract<ParkReason, { readonly _tag: "Stuck" }>) => reason.summary,
  Exhausted: (reason: Extract<ParkReason, { readonly _tag: "Exhausted" }>) => reason.reason,
  HopCap: () => "Workflow lineage reached its hop cap",
  MissingOperation: () => "The published Workflow no longer has this Operation",
  PlanRejected: (reason: Extract<ParkReason, { readonly _tag: "PlanRejected" }>) => reason.reason,
  WriteFailed: (reason: Extract<ParkReason, { readonly _tag: "WriteFailed" }>) => reason.error,
  DraftOutcomeUnknown: () => "Slack draft outcome is unknown; check Slack before continuing",
  NoWorkspaceRecognized: () => "No Workspace was recognized",
  WorktreeBlocked: (reason: WorktreeBlocked) => worktreeBlockedSummaries[reason.reason](reason),
  AwaitingApproval: () => "The plan is waiting for approval",
  HandedToYou: () => "The Operation handed this item to you",
  Cancelled: ({ note }: Extract<ParkReason, { readonly _tag: "Cancelled" }>) =>
    note === undefined ? "A person cancelled the Run" : `A person cancelled the Run: ${note}`,
} satisfies {
  [Tag in ParkReason["_tag"]]: (reason: Extract<ParkReason, { readonly _tag: Tag }>) => string;
};

export const parkSummary = (reason: ParkReason) => ParkReason.match(reason, summaryByReason);

const parkedAdmissions = (admissions: ReadonlyArray<TriggerAdmission>) =>
  admissions
    .toSorted((left, right) => left.event.atMillis - right.event.atMillis)
    .filter(
      (admission, index, ordered) =>
        ordered.findIndex(
          (candidate) =>
            keyOf(candidate.event.key) === keyOf(admission.event.key) &&
            candidate.subscription.workflow === admission.subscription.workflow,
        ) === index,
    );

interface ParkSources {
  readonly admissions: ReadonlyArray<TriggerAdmission>;
  readonly plans: ReadonlyArray<WorkflowActionPlan>;
  readonly records: ReadonlyMap<string, WorkflowList["workflows"][number]>;
}

const latestPlanOf = (plans: ReadonlyArray<WorkflowActionPlan>, item: string, workflow: string) =>
  plans
    .filter((candidate) => candidate.item === item && candidate.workflow === workflow)
    .toSorted((left, right) => right.createdAtMillis - left.createdAtMillis)
    .at(0);

const parkOf = (admission: TriggerAdmission, view: CoordinationView, sources: ParkSources) => {
  const operation = {
    workflow: admission.subscription.workflow,
    operation: admission.subscription.operation,
  };
  const gate = view.gate(operation, admission.event.revision);
  if (!Predicate.isTagged(gate, "Parked")) return Option.none();
  const item = keyOf(admission.event.key);
  const plan = latestPlanOf(sources.plans, item, operation.workflow);
  const changedSinceParked = sources.admissions.some(
    (candidate) =>
      keyOf(candidate.event.key) === item && candidate.event.revision !== admission.event.revision,
  );
  const record = sources.records.get(operation.workflow);
  return Option.some({
    item: admission.event.key,
    workflow: admission.subscription.workflow,
    publishedRevision: record?.publishedRevision ?? 0,
    operation: admission.subscription.operation,
    lineage: admission.lineage,
    summary: plan?.summary ?? parkSummary(gate.reason),
    changedSinceParked,
    commands: parkCommandsByReason[gate.reason._tag],
    reason: gate.reason,
    attempt: plan?.attempt ?? null,
    parkedAtMillis: view.park?.atMillis ?? plan?.createdAtMillis ?? admission.event.atMillis,
    plan: plan ?? null,
  });
};

const skippedEventsOf = (admission: TriggerAdmission, workflow: string) => {
  const reason = skipReasonOf(admission.event);
  return admission.subscription.workflow === workflow && reason !== null
    ? [{ summary: admission.event.entry, reason, atMillis: admission.event.atMillis }]
    : [];
};

const skippedOf = (
  workflow: WorkflowId,
  plans: ReadonlyArray<WorkflowActionPlan>,
  processed: ReadonlyArray<TriggerAdmission>,
) => ({
  workflow,
  steps: plans
    .filter((plan) => plan.workflow === workflow)
    .flatMap(({ steps, createdAtMillis }) =>
      steps
        .filter(({ target }) => Predicate.isTagged(target, "NoWorkspace"))
        .map(({ entry }) => ({
          summary: entry,
          reason: "No Workspace was recognized",
          atMillis: createdAtMillis,
        })),
    ),
  events: processed.flatMap((admission) => skippedEventsOf(admission, workflow)),
});

export const make = Effect.gen(function* () {
  const coordination = yield* Coordination;
  const observationStore = yield* TriggerObservationStore;
  const actionPlans = yield* WorkflowActionPlanStore;
  const workflows = yield* Workflows;
  const ledger = yield* RunLedger;

  const parentRunOf = ({ parent }: Lineage) => {
    if (parent === null) return Effect.succeed(null);
    return ledger
      .getRun(RunId.make(parent))
      .pipe(
        Effect.map((run) =>
          run === null ? null : { operation: run.operation, startedAtMillis: run.startedAtMillis },
        ),
      );
  };

  const parkedRead = (admission: TriggerAdmission, sources: ParkSources) =>
    coordination.read(admission.event.key).pipe(Effect.map((view) => parkOf(admission, view, sources)));

  const attentionOf = (
    admissions: ReadonlyArray<TriggerAdmission>,
    processed: ReadonlyArray<TriggerAdmission>,
    plans: ReadonlyArray<WorkflowActionPlan>,
    listed: WorkflowList,
  ) => {
    const sources = {
      admissions,
      plans,
      records: new Map(listed.workflows.map((record) => [record.id, record])),
    };
    return Effect.forEach(parkedAdmissions(admissions), (admission) => parkedRead(admission, sources), {
      concurrency: 1,
    }).pipe(
      Effect.flatMap((parked) =>
        Effect.forEach(
          Arr.getSomes(parked),
          (park) => Effect.map(parentRunOf(park.lineage), (parentRun) => ({ ...park, parentRun })),
          { concurrency: 1 },
        ),
      ),
      Effect.map((parks) =>
        WorkflowAttentionSchema.make({
          parks,
          skipped: listed.workflows.map(({ id }) => skippedOf(id, plans, processed)),
        }),
      ),
    );
  };

  return {
    list: Effect.all(
      [observationStore.admissions, observationStore.processed, actionPlans.list, workflows.list],
      { concurrency: 1 },
    ).pipe(
      Effect.flatMap(([admissions, processed, plans, listed]) =>
        attentionOf(admissions, processed, plans, listed),
      ),
      Effect.mapError(
        (error) =>
          new WorkflowTouchpointFailure({
            reason: "unavailable",
            message: error instanceof Error ? error.message : String(error),
          }),
      ),
    ),
  } as const;
});

export class WorkflowAttention extends Context.Reference<Effect.Success<typeof make>>(
  "@cogwork/engine/workflow-attention/WorkflowAttention",
  {
    defaultValue: () => ({
      list: Effect.fail(new WorkflowTouchpointFailure({ reason: "unavailable", message: "unavailable" })),
    }),
  },
) {}

export const layer = Layer.effect(WorkflowAttention, make);
