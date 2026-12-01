import { RunId, WorkflowNodeId } from "@cogwork/contracts";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, layer } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import * as SqlClient from "effect/sql/SqlClient";

import { bootControlStoreLayer } from "./control-store";
import { makeControlStoreCoordination } from "./coordination-control-store";
import type { TriggerAdmission } from "./trigger-observation-admission";
import {
  entry,
  event,
  lineage,
  otherWorkflowId,
  subscription,
  workflowId,
} from "./trigger-observation-fixtures";
import {
  makeControlStoreTriggerObservationStore,
  makeMemoryTriggerObservationStore,
  type TriggerObservationStoreService,
} from "./trigger-observation-store";
import { handOffAdmission } from "./workflow-run-admission";

const startAdmission = { event, subscription, lineage } satisfies TriggerAdmission;
const otherWorkflowAdmission = {
  ...startAdmission,
  subscription: { ...subscription, workflow: otherWorkflowId },
};
const otherTriggerAdmission = {
  ...startAdmission,
  subscription: { ...subscription, trigger: WorkflowNodeId.make("other-trigger") },
};
const handedOff = handOffAdmission(startAdmission, WorkflowNodeId.make("review"), RunId.make("run-1"));

const temporaryStorePath = Effect.fn("TriggerObservationStoreTest.temporaryStorePath")(function* () {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const directory = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-trigger-admissions-" });
  return path.join(directory, "control.db");
});

const settleTwoWorkflows = Effect.fn("TriggerObservationStoreTest.settleTwoWorkflows")(function* (
  actingFirst: boolean,
) {
  const store = yield* makeControlStoreTriggerObservationStore;
  const coordination = yield* makeControlStoreCoordination;
  const settles = [
    store.complete(startAdmission, "acted"),
    store.complete(otherWorkflowAdmission, "withdrawn"),
  ];
  yield* coordination.observe(event.key, event.revision, event.cause);
  yield* store.putAll([startAdmission, otherWorkflowAdmission]);
  yield* Effect.all(actingFirst ? settles : settles.toReversed(), { discard: true });
  yield* store.putAll([startAdmission, otherWorkflowAdmission]);
  return {
    processed: (yield* coordination.read(event.key)).revision?.processed,
    pending: yield* store.admissions,
  };
});

const processedCases = [
  {
    name: "a withdrawal after the admission is processed",
    settle: (store: TriggerObservationStoreService) =>
      store
        .complete(startAdmission, "acted")
        .pipe(Effect.andThen(store.complete(startAdmission, "withdrawn"))),
  },
  {
    name: "a withdrawal of a step that a Run handed off",
    settle: (store: TriggerObservationStoreService) =>
      store.putAll([handedOff]).pipe(Effect.andThen(store.complete(handedOff, "withdrawn"))),
  },
] as const;

const storeCases: ReadonlyArray<{
  readonly name: string;
  readonly make: Effect.Effect<TriggerObservationStoreService, never, SqlClient.SqlClient>;
}> = [
  { name: "memory store", make: makeMemoryTriggerObservationStore },
  { name: "Control store", make: makeControlStoreTriggerObservationStore },
];

const exerciseFailedLastAdmissionFinish = (storePath: string, admission: TriggerAdmission) =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    const store = yield* makeControlStoreTriggerObservationStore;
    const coordination = yield* makeControlStoreCoordination;
    yield* coordination.observe(event.key, event.revision, event.cause);
    yield* store.putAll([admission]);
    yield* sql`
      CREATE TRIGGER fail_trigger_admission_finish
      BEFORE UPDATE OF processed ON trigger_admissions
      WHEN NEW.processed = 1
      BEGIN
        SELECT RAISE(ABORT, 'finish failed');
      END
    `;
    const failure = yield* Effect.flip(store.complete(admission, "acted"));
    const failedView = yield* coordination.read(event.key);
    const pending = yield* store.admissions;
    yield* sql`DROP TRIGGER fail_trigger_admission_finish`;
    yield* store.complete(admission, "acted");
    const completedView = yield* coordination.read(event.key);
    const remaining = yield* store.admissions;
    return { failure, failedView, pending, completedView, remaining };
  }).pipe(Effect.provide(bootControlStoreLayer(storePath)));

const exerciseFailedFanOutFinish = Effect.fn("TriggerObservationTest.exerciseFailedFanOutFinish")(function* (
  parent: TriggerAdmission,
  child: TriggerAdmission,
) {
  const sql = yield* SqlClient.SqlClient;
  const store = yield* makeControlStoreTriggerObservationStore;
  yield* store.putAll([parent]);
  yield* sql`
      CREATE TRIGGER fail_fan_out_parent_finish
      BEFORE UPDATE OF processed ON trigger_admissions
      WHEN NEW.processed = 1
      BEGIN
        SELECT RAISE(ABORT, 'finish failed');
      END
    `;
  const failure = yield* Effect.flip(store.fanOut(parent, [child]));
  return { failure, pending: yield* store.admissions };
});

layer(NodeServices.layer)((it) => {
  const settleOrders = [
    { name: "the acting Workflow settles first", actingFirst: true },
    { name: "the withdrawn Workflow settles first", actingFirst: false },
  ] as const;

  settleOrders.forEach(({ name, actingFirst }) => {
    it.effect(`processes a revision only for the Workflow that acted when ${name}`, () =>
      Effect.gen(function* () {
        const storePath = yield* temporaryStorePath();
        const result = yield* settleTwoWorkflows(actingFirst).pipe(
          Effect.provide(bootControlStoreLayer(storePath)),
        );

        assert.deepStrictEqual(result.processed, { [workflowId]: event.revision });
        assert.deepStrictEqual(result.pending, [otherWorkflowAdmission]);
      }),
    );
  });

  storeCases.forEach((storeCase) => {
    processedCases.forEach((processedCase) =>
      it.effect(`keeps the row processed after ${processedCase.name} in the ${storeCase.name}`, () =>
        Effect.gen(function* () {
          const storePath = yield* temporaryStorePath();
          const result = yield* storeCase.make.pipe(
            Effect.tap((store) => store.putAll([startAdmission])),
            Effect.tap(processedCase.settle),
            Effect.tap((store) => store.putAll([startAdmission])),
            Effect.flatMap((store) => Effect.all({ pending: store.admissions, processed: store.processed })),
            Effect.provide(bootControlStoreLayer(storePath)),
          );

          assert.deepStrictEqual(result.pending, []);
          assert.lengthOf(result.processed, 1);
        }),
      ),
    );

    it.effect(
      `withdraws the Workflow's other Trigger admissions when one is processed in the ${storeCase.name}`,
      () =>
        Effect.gen(function* () {
          const storePath = yield* temporaryStorePath();
          const pending = yield* storeCase.make.pipe(
            Effect.tap((store) =>
              store.putAll([startAdmission, otherTriggerAdmission, otherWorkflowAdmission]),
            ),
            Effect.tap((store) => store.complete(startAdmission, "acted")),
            Effect.flatMap((store) => store.admissions),
            Effect.provide(bootControlStoreLayer(storePath)),
          );

          assert.deepStrictEqual(pending, [otherWorkflowAdmission]);
        }),
    );
  });

  it.effect("refreshes a pending admission, and never reopens a processed one or inserts a new one", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const directory = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-trigger-refresh-" });
      const admissionAt = (revision: string) => ({
        event: { ...event, revision, passes: [entry] },
        subscription,
        lineage,
      });
      const refreshed = (admission: TriggerAdmission) => ({
        ...admission,
        event: { ...admission.event, passes: [] },
      });
      const pending = admissionAt("pending");
      const processed = admissionAt("processed");
      const neverStored = admissionAt("never-stored");
      const result = yield* makeControlStoreTriggerObservationStore.pipe(
        Effect.tap((store) => store.putAll([pending, processed])),
        Effect.tap((store) => store.complete(processed, "acted")),
        Effect.tap((store) => store.refreshPending([pending, processed, neverStored].map(refreshed))),
        Effect.flatMap((store) => Effect.all({ admissions: store.admissions, done: store.processed })),
        Effect.provide(bootControlStoreLayer(path.join(directory, "control.db"))),
      );

      assert.deepStrictEqual(result.admissions, [refreshed(pending)]);
      assert.deepStrictEqual(result.done, [processed]);
    }),
  );

  it.effect("keeps an admission pending when its settle write fails", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const directory = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-trigger-admissions-" });
      const storePath = path.join(directory, "control.db");
      const admission = { event, subscription, lineage } as const;
      const result = yield* exerciseFailedLastAdmissionFinish(storePath, admission);

      assert.strictEqual(result.failure._tag, "TriggerObservationStoreError");
      assert.deepStrictEqual(result.failedView.revision, { observed: event.revision, processed: {} });
      assert.deepStrictEqual(result.pending, [admission]);
      assert.deepStrictEqual(result.completedView.revision, {
        observed: event.revision,
        processed: { [workflowId]: event.revision },
      });
      assert.deepStrictEqual(result.remaining, []);
    }),
  );

  it.effect("rolls back fan-out children when finishing the parent fails", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const directory = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-trigger-admissions-" });
      const storePath = path.join(directory, "control.db");
      const parent = { event, subscription, lineage } as const;
      const child = {
        ...parent,
        event: {
          ...event,
          key: { ...event.key, instantMillis: event.key.instantMillis + 1 },
          revision: String(event.key.instantMillis + 1),
        },
      };
      const result = yield* exerciseFailedFanOutFinish(parent, child).pipe(
        Effect.provide(bootControlStoreLayer(storePath)),
      );

      assert.strictEqual(result.failure._tag, "TriggerObservationStoreError");
      assert.deepStrictEqual(result.pending, [parent]);
    }),
  );

  it.effect("persists admissions and skips time spent switched off", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const directory = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-trigger-observation-" });
      const storePath = path.join(directory, "control.db");
      const admission = {
        event,
        subscription,
        lineage,
      } as const;
      const useStore = <A, E, R>(
        use: (
          store: Effect.Success<typeof makeControlStoreTriggerObservationStore>,
        ) => Effect.Effect<A, E, R>,
      ) =>
        Effect.flatMap(makeControlStoreTriggerObservationStore, use).pipe(
          Effect.provide(bootControlStoreLayer(storePath)),
        );

      yield* useStore((store) =>
        store
          .activate([subscription], 1_000)
          .pipe(
            Effect.tap((active) => Effect.sync(() => assert.strictEqual(active[0]?.catchUp?.since, 1_000))),
          ),
      );
      yield* useStore((store) =>
        store
          .activate([subscription], 2_000)
          .pipe(
            Effect.tap((active) => Effect.sync(() => assert.strictEqual(active[0]?.catchUp?.since, 1_000))),
          ),
      );
      yield* useStore((store) =>
        store.activate([subscription], 3_000).pipe(
          Effect.tap((active) => Effect.sync(() => assert.strictEqual(active[0]?.catchUp?.since, 1_000))),
          Effect.andThen(
            store.putAll([
              {
                ...admission,
                event: {
                  ...admission.event,
                  key: { ...admission.event.key, instantMillis: 1_500 },
                  revision: "1500",
                  atMillis: 1_500,
                },
              },
            ]),
          ),
        ),
      );
      yield* useStore((store) =>
        Effect.all([store.admissions, store.activate([subscription], 4_000)]).pipe(
          Effect.tap(([admissions, active]) =>
            Effect.sync(() => {
              assert.strictEqual(admissions[0]?.event.revision, "1500");
              assert.strictEqual(active[0]?.catchUp?.since, 1_500);
            }),
          ),
          Effect.andThen(store.activate([], 5_000)),
        ),
      );
      yield* useStore((store) =>
        store
          .activate([subscription], 6_000)
          .pipe(
            Effect.tap((active) => Effect.sync(() => assert.strictEqual(active[0]?.catchUp?.since, 6_000))),
          ),
      );
    }),
  );
});
