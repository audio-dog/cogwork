import {
  BranchName,
  Cause,
  HarnessName,
  keyOf,
  LineageId,
  localOwnerId,
  ParkReason,
  RunId,
  WorkflowActionPlan,
  WorkflowCatalogKey,
  WorkflowDocument,
  WorkflowId,
  WorkflowNodeId,
  WorkflowWorkspaceSelection,
  WorkItemId,
  WorkItemRef,
  WorkspaceId,
} from "@cogwork/contracts";
import { assert, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Struct from "effect/Struct";

import { Coordination, type CoordinationService, fold } from "./coordination";
import { layer as daemonEventBusLayer } from "./daemon-event-bus";
import { RunLedger, layerMemory as runLedgerLayer } from "./run-ledger";
import { TriggerObservation } from "./triggers/trigger-observation";
import type { TriggerAdmission } from "./triggers/trigger-observation-admission";
import {
  memoryTriggerObservationStoreLayer,
  TriggerObservationStore,
} from "./triggers/trigger-observation-store";
import { TriggerEventPayload, type TriggerEventWithoutProse } from "./triggers/trigger-source";
import { Workflows, type WorkflowsService } from "./workflow";
import {
  WorkflowActionPlanStore,
  memoryLayer as workflowActionPlanStoreLayer,
} from "./workflow-action-plan-store";
import { make } from "./workflow-attention";

const workflow = WorkflowId.make("touchpoints");
const trigger = WorkflowNodeId.make("issue-changed");
const operation = WorkflowNodeId.make("review");
const entry = WorkflowCatalogKey.make("github.issue-changed");
const workspace = WorkspaceId.make("cogwork");
const item = WorkItemId.make("#814");
const attempt = RunId.make("run-814");
const ref = WorkItemRef.cases.Issue.make({ workspace, id: item });
const forgottenRef = { ...ref, id: WorkItemId.make("#815") };
const parentRun = {
  id: RunId.make("run-parent"),
  workspace,
  workItem: item,
  workflow,
  operation: "implement",
  harness: HarnessName.make("codex"),
  branch: null,
  session: null,
  usage: null,
  status: "succeeded",
  startedAtMillis: 1_700_000_000_000,
  endedAtMillis: 1_700_000_060_000,
} as const;
const document = WorkflowDocument.make({
  name: "Touchpoints",
  workspaces: WorkflowWorkspaceSelection.cases.Every.make({}),
  triggers: [],
  operations: [],
});
const admission = (
  revision: string,
  atMillis: number,
  key: typeof ref = ref,
  parent: string | null = null,
): TriggerAdmission => ({
  event: {
    key,
    revision,
    cause: Cause.cases.Unknown.make({}),
    atMillis,
    entry,
    workspace,
  },
  subscription: {
    workflow,
    trigger,
    operation,
    entry,
    parameters: [],
    filters: [],
    workspaces: [workspace],
    catchUp: { since: 0 },
  },
  lineage: {
    root: LineageId.make(keyOf(key)),
    parent: parent === null ? null : LineageId.make(parent),
    hop: parent === null ? 0 : 1,
  },
});

const coordinationService = {
  fold,
  stackedOnIn: () => Effect.succeed([]),
  activeClaimsByUs: Effect.succeed([]),
  read: () =>
    Effect.succeed(
      fold(
        {
          claim: null,
          attempts: [],
          handbacks: [],
          parks: [{ reason: ParkReason.cases.Stuck.make({ summary: "Needs a decision" }), atMillis: 2 }],
          revision: { observed: "2", processed: {} },
        },
        "cogwork",
        0,
      ),
    ),
  claim: () => Effect.die("unused"),
  release: () => Effect.die("unused"),
  recordAttempt: () => Effect.die("unused"),
  park: () => Effect.die("unused"),
  handBack: () => Effect.die("unused"),
  observe: () => Effect.die("unused"),
  startOver: () => Effect.die("unused"),
  recordStackedOnClosed: () => Effect.die("unused"),
  clearStackedOnClosed: () => Effect.die("unused"),
  recordStackedOnMerged: () => Effect.die("unused"),
} satisfies CoordinationService;
const coordinationLayer = Layer.succeed(Coordination, coordinationService);
const workflowService = {
  create: () => Effect.die("unused"),
  edit: () => Effect.die("unused"),
  publish: () => Effect.die("unused"),
  switch: () => Effect.die("unused"),
  delete: () => Effect.die("unused"),
  list: Effect.succeed({
    workflows: [
      {
        id: workflow,
        principal: localOwnerId,
        workingCopy: document,
        workingRevision: 3,
        publishedCopy: document,
        publishedRevision: 3,
        enabled: true,
        diagnostics: [],
        readiness: [],
      },
    ],
    unreadable: [],
  }),
  get: () => Effect.die("unused"),
  validate: () => Effect.succeed([]),
  catalog: Effect.succeed({
    catalog: { entries: [], instructionPackages: [], harnesses: [] },
    machine: {
      workspaces: [],
      connections: [],
      harnesses: [],
      defaultHarness: HarnessName.make("codex"),
      readyNeeds: [],
    },
  }),
  templates: Effect.succeed([]),
  listOptions: () => Effect.succeed([]),
} satisfies WorkflowsService;
const observationEnding = Effect.fn("WorkflowAttentionTest.observationEnding")(function* (
  ended: (event: TriggerEventWithoutProse) => boolean,
) {
  const observation = yield* TriggerObservation;
  return { ...observation, ended: (event: TriggerEventWithoutProse) => Effect.succeed(ended(event)) };
});
const withEnded = (ended: (event: TriggerEventWithoutProse) => boolean) =>
  Effect.provideServiceEffect(TriggerObservation, observationEnding(ended));
const requirements = Layer.mergeAll(
  coordinationLayer,
  memoryTriggerObservationStoreLayer,
  workflowActionPlanStoreLayer,
  Layer.succeed(Workflows, workflowService),
  runLedgerLayer.pipe(Layer.provide(daemonEventBusLayer)),
);

it.effect("lists an item that no longer matched its Trigger as a skipped event", () =>
  Effect.gen(function* () {
    const observationStore = yield* TriggerObservationStore;
    const skipped = Struct.evolve(admission("0", 0), {
      event: (event) => ({
        ...event,
        payload: TriggerEventPayload.cases.NoLongerMatches.make({ reason: "#7 is closed" }),
      }),
    });
    yield* observationStore.putAll([skipped]);
    yield* observationStore.complete(skipped, "acted");

    const result = yield* (yield* make).list;

    assert.deepStrictEqual(result.skipped, [
      { workflow, steps: [], events: [{ summary: entry, reason: "#7 is closed", atMillis: 0 }] },
    ]);
  }).pipe(Effect.provide(requirements)),
);

it.effect("lists one parked item and marks a later source revision", () =>
  Effect.gen(function* () {
    const observationStore = yield* TriggerObservationStore;
    const rejected = Struct.evolve(admission("0", 0), {
      event: (event) => ({
        ...event,
        payload: TriggerEventPayload.cases.GranolaNoteRejected.make({
          reason: "Granola note has no transcript",
        }),
      }),
    });
    yield* observationStore.putAll([rejected]);
    yield* observationStore.complete(rejected, "acted");
    yield* observationStore.putAll([admission("1", 1), admission("2", 3)]);
    const frozenPlan = WorkflowActionPlan.make({
      item: keyOf(ref),
      workflow,
      attempt,
      operation,
      revision: "1",
      createdAtMillis: 1,
      consumedHandbackAtMillis: 0,
      digest: "plan-digest",
      workflowRevision: 3,
      summary: "Needs a decision",
      answers: {},
      inputs: {},
      workspace,
      lineage: admission("1", 1).lineage,
      handOff: null,
      steps: [],
    });
    yield* (yield* WorkflowActionPlanStore).create(frozenPlan);

    const attention = yield* make;
    const result = yield* attention.list;

    assert.lengthOf(result.parks, 1);
    assert.deepStrictEqual(result.parks[0], {
      item: ref,
      workflow,
      publishedRevision: 3,
      operation,
      lineage: admission("1", 1).lineage,
      parentRun: null,
      summary: "Needs a decision",
      changedSinceParked: true,
      commands: ["hand-back"],
      reason: ParkReason.cases.Stuck.make({ summary: "Needs a decision" }),
      attempt: frozenPlan.attempt,
      parkedAtMillis: 2,
      plan: frozenPlan,
    });
    assert.deepStrictEqual(result.skipped, [
      {
        workflow,
        steps: [],
        events: [{ summary: entry, reason: "Granola note has no transcript", atMillis: 0 }],
      },
    ]);
  }).pipe(Effect.provide(requirements)),
);

it.effect(
  "labels a parked item's parent Run from the Run ledger, and leaves it null once the ledger has no row",
  () =>
    Effect.gen(function* () {
      yield* (yield* RunLedger).insertRun(parentRun);
      yield* (yield* TriggerObservationStore).putAll([
        admission("1", 1, ref, "run-parent"),
        admission("1", 2, forgottenRef, "run-pruned"),
      ]);

      const result = yield* (yield* make).list;

      assert.deepStrictEqual(
        result.parks.map((park) => [keyOf(park.item), park.parentRun]),
        [
          [keyOf(ref), { operation: "implement", startedAtMillis: 1_700_000_000_000 }],
          [keyOf(forgottenRef), null],
        ],
      );
    }).pipe(Effect.provide(requirements)),
);

it.effect("leaves out a park whose item Trigger observation reports ended", () =>
  Effect.gen(function* () {
    yield* (yield* TriggerObservationStore).putAll([admission("1", 1), admission("1", 2, forgottenRef)]);

    const result = yield* (yield* make).list;

    assert.deepStrictEqual(
      result.parks.map((park) => keyOf(park.item)),
      [keyOf(forgottenRef)],
    );
  }).pipe(
    Effect.provide(requirements),
    withEnded((event) => keyOf(event.key) === keyOf(ref)),
  ),
);

const triage = WorkflowId.make("triage");
const stackedOn = { pullRequest: 1450, headBranch: BranchName.make("1450"), stack: null };
const stackedOnClosedCoordination = Layer.succeed(Coordination, {
  ...coordinationService,
  stackedOnIn: () => Effect.succeed([{ item: ref, stackedOn, closedAtMillis: 1, mergedAtMillis: null }]),
  read: () =>
    Effect.succeed(
      fold(
        {
          claim: null,
          attempts: [],
          handbacks: [],
          parks: [],
          revision: { observed: "1", processed: { [workflow]: "1", [triage]: "1" } },
          stackedOn,
          stackedOnClosedAtMillis: 5,
        },
        "cogwork",
        0,
      ),
    ),
});

it.effect(
  "lists one stacked-on-closed park for an item whose admissions are processed, without its Run plan",
  () =>
    Effect.gen(function* () {
      const observationStore = yield* TriggerObservationStore;
      const processed = admission("1", 1);
      const otherWorkflow = Struct.evolve(admission("1", 2), {
        subscription: (subscription) => ({ ...subscription, workflow: triage }),
      });
      yield* observationStore.putAll([processed, otherWorkflow]);
      yield* observationStore.complete(processed, "acted");
      yield* observationStore.complete(otherWorkflow, "acted");
      yield* (yield* WorkflowActionPlanStore).create(
        WorkflowActionPlan.make({
          item: keyOf(ref),
          workflow,
          attempt,
          operation,
          revision: "1",
          createdAtMillis: 1,
          consumedHandbackAtMillis: 0,
          digest: "plan-digest",
          workflowRevision: 3,
          summary: "Opened the pull request",
          answers: {},
          inputs: {},
          workspace,
          lineage: processed.lineage,
          handOff: null,
          steps: [],
        }),
      );

      const result = yield* (yield* make).list;

      assert.deepStrictEqual(
        result.parks.map(({ reason, summary, plan, commands, parkedAtMillis }) => ({
          reason,
          summary,
          plan,
          commands,
          parkedAtMillis,
        })),
        [
          {
            reason: ParkReason.cases.StackedOnClosed.make({ pullRequest: 1450 }),
            summary: "Pull request #1450, which this item is stacked on, closed without a merge",
            plan: null,
            commands: [],
            parkedAtMillis: 5,
          },
        ],
      );
    }).pipe(Effect.provide(Layer.merge(requirements, stackedOnClosedCoordination))),
);

it.effect(
  "lists one stacked-on-closed park for an item with a pending admission in one Workflow and a processed one in another",
  () =>
    Effect.gen(function* () {
      const observationStore = yield* TriggerObservationStore;
      const processed = admission("1", 1);
      const pending = Struct.evolve(admission("2", 2), {
        subscription: (subscription) => ({ ...subscription, workflow: triage }),
      });
      yield* observationStore.putAll([processed, pending]);
      yield* observationStore.complete(processed, "acted");

      const result = yield* (yield* make).list;

      assert.deepStrictEqual(
        result.parks.map(({ item, workflow, reason }) => ({ item, workflow, reason })),
        [
          {
            item: ref,
            workflow: triage,
            reason: ParkReason.cases.StackedOnClosed.make({ pullRequest: 1450 }),
          },
        ],
      );
    }).pipe(Effect.provide(Layer.merge(requirements, stackedOnClosedCoordination))),
);

it.effect("leaves out a stacked-on-closed park whose item Trigger observation reports ended", () =>
  Effect.gen(function* () {
    const observationStore = yield* TriggerObservationStore;
    const processed = admission("1", 1);
    yield* observationStore.putAll([processed]);
    yield* observationStore.complete(processed, "acted");

    assert.deepStrictEqual((yield* (yield* make).list).parks, []);
  }).pipe(
    Effect.provide(Layer.merge(requirements, stackedOnClosedCoordination)),
    withEnded(() => true),
  ),
);
