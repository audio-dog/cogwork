import { RunId, RunPlanWorkContextProse, WorkflowNodeId } from "@cogwork/contracts";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, layer } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import * as Ref from "effect/Ref";
import * as SqlClient from "effect/sql/SqlClient";
import * as Statement from "effect/sql/Statement";

import { bootControlStoreLayer } from "../control-store";
import { makeControlStoreCoordination } from "../coordination-control-store";
import { temporaryControlStoreLayer } from "../testing/temporary-control-store";
import { handOffAdmission } from "../workflow-run-admission";
import type { TriggerAdmission, TriggerAdmissionWithoutProse } from "./trigger-observation-admission";
import { event, lineage, otherWorkflowId, subscription, workflowId } from "./trigger-observation-fixtures";
import {
  makeControlStoreTriggerObservationStore,
  makeMemoryTriggerObservationStore,
  type TriggerObservationStoreService,
} from "./trigger-observation-store";
import { TriggerEventPayload, TriggerEventPayloadWithoutProse } from "./trigger-source";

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

const workContext = RunPlanWorkContextProse.make({ body: "The whole issue", comments: [] });
const noteAdmission = {
  ...startAdmission,
  event: {
    ...event,
    parameters: [{ id: "label", value: "ready" }],
    workContext,
    payload: TriggerEventPayload.cases.GranolaNote.make({
      title: "Planning",
      attendees: ["Ada"],
      calendarEvent: "Weekly",
      summary: "A summary",
      transcript: "A transcript",
    }),
  },
} satisfies TriggerAdmission;
const noteAdmissionWithoutProse = {
  ...startAdmission,
  event: {
    ...event,
    parameters: [{ id: "label", value: "ready" }],
    payload: TriggerEventPayloadWithoutProse.cases.GranolaNote.make({}),
  },
} satisfies TriggerAdmissionWithoutProse;

const admissionAfter = (millis: number) => {
  const instantMillis = event.key.instantMillis + millis;
  return {
    ...startAdmission,
    event: { ...event, key: { ...event.key, instantMillis }, revision: String(instantMillis) },
  };
};

const temporaryStorePath = Effect.fn("TriggerObservationStoreTest.temporaryStorePath")(function* () {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const directory = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-trigger-admissions-" });
  return path.join(directory, "control.db");
});

const withStoreAt =
  (storePath: string) =>
  <A, E, R>(effect: Effect.Effect<A, E, R>) =>
    effect.pipe(
      Effect.provide(bootControlStoreLayer(storePath, { backupDirectory: `${storePath}.backups` })),
    );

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
  yield* Effect.all(actingFirst ? settles : settles.toReversed(), { concurrency: 1, discard: true });
  yield* store.putAll([startAdmission, otherWorkflowAdmission]);
  return {
    processed: (yield* coordination.read(event.key)).revision?.processed,
    pending: yield* store.admissions,
  };
});

const processedCases = [
  {
    name: "a withdrawal follows processing",
    settle: (store: TriggerObservationStoreService) =>
      store
        .complete(startAdmission, "acted")
        .pipe(Effect.andThen(store.complete(startAdmission, "withdrawn"))),
  },
  {
    name: "a step that a Run handed off is withdrawn",
    settle: (store: TriggerObservationStoreService) =>
      store.putAll([handedOff]).pipe(Effect.andThen(store.complete(handedOff, "withdrawn"))),
  },
  {
    name: "a Run acts on an admission that was withdrawn while it ran",
    settle: (store: TriggerObservationStoreService) =>
      store
        .complete(startAdmission, "withdrawn")
        .pipe(Effect.andThen(store.complete(startAdmission, "acted"))),
  },
] as const;

const storeCases: ReadonlyArray<{
  readonly name: string;
  readonly make: Effect.Effect<TriggerObservationStoreService, never, SqlClient.SqlClient>;
}> = [
  { name: "memory store", make: makeMemoryTriggerObservationStore },
  { name: "Control store", make: makeControlStoreTriggerObservationStore },
];

const tableReadsOf = Effect.fn("TriggerObservationStoreTest.tableReadsOf")(function* <A, E>(
  read: Effect.Effect<A, E>,
) {
  const sql = yield* SqlClient.SqlClient;
  const statements = yield* Ref.make<ReadonlyArray<string>>([]);
  const recordStatement: Statement.Transformer = (statement) =>
    Effect.as(
      Ref.update(statements, (entries) => [...entries, statement.compile()[0]]),
      statement,
    );
  yield* Effect.provideService(read, Statement.CurrentTransformer, recordStatement);
  const plans = yield* Effect.forEach(
    yield* Ref.get(statements),
    (statement) => sql.unsafe<{ readonly detail: string }>(`EXPLAIN QUERY PLAN ${statement}`),
    { concurrency: 1 },
  );
  return plans.flat().flatMap(({ detail }) => (/^(SCAN|SEARCH) /.test(detail) ? [detail] : []));
});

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
        const result = yield* settleTwoWorkflows(actingFirst).pipe(withStoreAt(storePath));

        assert.deepStrictEqual(result.processed, { [workflowId]: event.revision });
        assert.deepStrictEqual(result.pending, [otherWorkflowAdmission]);
      }),
    );
  });

  storeCases.forEach((storeCase) => {
    processedCases.forEach((processedCase) =>
      it.effect(`keeps the row processed when ${processedCase.name} in the ${storeCase.name}`, () =>
        Effect.gen(function* () {
          const storePath = yield* temporaryStorePath();
          const result = yield* storeCase.make.pipe(
            Effect.tap((store) => store.putAll([startAdmission])),
            Effect.tap(processedCase.settle),
            Effect.tap((store) => store.putAll([startAdmission])),
            Effect.flatMap((store) =>
              Effect.all({ pending: store.admissions, processed: store.processed }, { concurrency: 1 }),
            ),
            withStoreAt(storePath),
          );

          assert.deepStrictEqual(result.pending, []);
          assert.lengthOf(result.processed, 1);
        }),
      ),
    );

    it.effect(`leaves the prose out of a processed admission in the ${storeCase.name}`, () =>
      Effect.gen(function* () {
        const store = yield* storeCase.make;
        yield* store.putAll([noteAdmission]);
        assert.deepStrictEqual(yield* store.admissions, [noteAdmission]);
        assert.deepStrictEqual(yield* store.workContextOf(noteAdmission), workContext);

        yield* store.complete(noteAdmission, "acted");
        assert.deepStrictEqual(yield* store.processed, [noteAdmissionWithoutProse]);
        assert.deepStrictEqual(yield* store.workContextOf(noteAdmissionWithoutProse), workContext);
      }).pipe(Effect.provide(temporaryControlStoreLayer)),
    );

    it.effect(`reads admissions in the order that they arrived in the ${storeCase.name}`, () =>
      Effect.gen(function* () {
        const store = yield* storeCase.make;
        const arrivals = [2, 1].map(admissionAfter);
        yield* store.putAll(arrivals);
        assert.deepStrictEqual(yield* store.admissions, arrivals);

        yield* Effect.forEach(arrivals, (admission) => store.complete(admission, "acted"), {
          concurrency: 1,
        });
        assert.deepStrictEqual(yield* store.processed, arrivals);
      }).pipe(Effect.provide(temporaryControlStoreLayer)),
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
            withStoreAt(storePath),
          );

          assert.deepStrictEqual(pending, [otherWorkflowAdmission]);
        }),
    );
  });

  it.effect("reads admissions from an index, and never each processed payload", () =>
    Effect.gen(function* () {
      const store = yield* makeControlStoreTriggerObservationStore;
      const coordination = yield* makeControlStoreCoordination;
      yield* coordination.observe(event.key, event.revision, event.cause);
      const redelivery = yield* tableReadsOf(coordination.read(event.key));

      assert.deepStrictEqual(yield* tableReadsOf(store.admissions), [
        "SEARCH trigger_admissions USING INDEX trigger_admissions_processed_item_without_prose (processed=?)",
      ]);
      assert.deepStrictEqual(yield* tableReadsOf(store.processed), [
        "SEARCH trigger_admissions USING COVERING INDEX trigger_admissions_processed_item_without_prose (processed=?)",
      ]);
      assert.include(
        redelivery,
        "SEARCH admission USING INDEX trigger_admissions_processed_item_without_prose (processed=? AND work_item=?)",
      );
    }).pipe(Effect.provide(temporaryControlStoreLayer)),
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
      const result = yield* exerciseFailedFanOutFinish(parent, child).pipe(withStoreAt(storePath));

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
      ) => Effect.flatMap(makeControlStoreTriggerObservationStore, use).pipe(withStoreAt(storePath));

      const first = yield* useStore((store) => store.activate([subscription], 1_000));
      assert.strictEqual(first[0]?.catchUp?.since, 1_000);
      const second = yield* useStore((store) => store.activate([subscription], 2_000));
      assert.strictEqual(second[0]?.catchUp?.since, 1_000);
      const third = yield* useStore((store) =>
        store.activate([subscription], 3_000).pipe(
          Effect.tap(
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
      assert.strictEqual(third[0]?.catchUp?.since, 1_000);
      const [admissions, active] = yield* useStore((store) =>
        Effect.all([store.admissions, store.activate([subscription], 4_000)], { concurrency: 1 }).pipe(
          Effect.tap(store.activate([], 5_000)),
        ),
      );
      assert.strictEqual(admissions[0]?.event.revision, "1500");
      assert.strictEqual(active[0]?.catchUp?.since, 1_500);
      const reactivated = yield* useStore((store) => store.activate([subscription], 6_000));
      assert.strictEqual(reactivated[0]?.catchUp?.since, 6_000);
    }),
  );
});
