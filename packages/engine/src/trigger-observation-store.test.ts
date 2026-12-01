import { keyOf, LineageId } from "@cogwork/contracts";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, layer } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import * as Schema from "effect/Schema";
import * as SqlClient from "effect/sql/SqlClient";

import { bootControlStoreLayer } from "./control-store";
import { Coordination } from "./coordination";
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
import { makeControlStoreTriggerObservationStore } from "./trigger-observation-store";

const makeStore = Effect.fn("TriggerObservationStoreTest.makeStore")(function* () {
  const coordination = yield* makeControlStoreCoordination;
  const store = yield* makeControlStoreTriggerObservationStore.pipe(
    Effect.provideService(Coordination, coordination),
  );
  return { store, coordination };
});

const exerciseFailedLastAdmissionFinish = (storePath: string, admission: TriggerAdmission) =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    const { store, coordination } = yield* makeStore();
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
  const { store, coordination } = yield* makeStore();
  yield* coordination.observe(parent.event.key, parent.event.revision, parent.event.cause);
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
  return {
    failure,
    pending: yield* store.admissions,
    revision: (yield* coordination.read(parent.event.key)).revision,
  };
});

layer(NodeServices.layer)((it) => {
  it.effect("persists and completes every matching Workflow admission for one revision", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const directory = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-trigger-admissions-" });
      const storePath = path.join(directory, "control.db");
      const sourceEvent = {
        ...event,
        key: { _tag: "SlackMessage", team: "T123", channel: "C123", ts: "900.000" },
        revision: "900.000",
        atMillis: 900_000,
      } as const;
      const sourceLineageRoot = yield* Schema.decodeEffect(LineageId)(keyOf(sourceEvent.key));
      const sourceLineage = {
        root: sourceLineageRoot,
        parent: null,
        hop: 0,
      } as const;
      const first = { event: sourceEvent, subscription, lineage: sourceLineage };
      const second = {
        event: sourceEvent,
        subscription: { ...subscription, workflow: otherWorkflowId },
        lineage: sourceLineage,
      };
      const result = yield* makeStore().pipe(
        Effect.flatMap(({ store, coordination }) =>
          Effect.all([
            coordination.observe(sourceEvent.key, sourceEvent.revision, sourceEvent.cause),
            store.putAll([first, second]),
            store.admissions,
            store.complete(first, "acted"),
            Effect.map(coordination.read(sourceEvent.key), ({ revision }) => revision?.processed),
            store.admissions,
            store.complete(second, "acted"),
            Effect.map(coordination.read(sourceEvent.key), ({ revision }) => revision?.processed),
            store.admissions,
          ]).pipe(
            Effect.map(([, , stored, , closedAfterFirst, afterFirst, , closedAfterSecond, remaining]) => ({
              stored,
              closedAfterFirst,
              afterFirst,
              closedAfterSecond,
              remaining,
            })),
          ),
        ),
        Effect.provide(bootControlStoreLayer(storePath)),
      );

      assert.deepStrictEqual(
        result.stored.map(({ subscription }) => subscription.workflow).toSorted(),
        [workflowId, otherWorkflowId].toSorted(),
      );
      assert.deepStrictEqual(
        result.afterFirst.map(({ subscription }) => subscription.workflow),
        [otherWorkflowId],
      );
      assert.isNull(result.closedAfterFirst);
      assert.strictEqual(result.closedAfterSecond, sourceEvent.revision);
      assert.deepStrictEqual(result.remaining, []);
    }),
  );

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
      const result = yield* makeStore().pipe(
        Effect.tap(({ store }) => store.putAll([pending, processed])),
        Effect.tap(({ store }) => store.complete(processed, "dropped")),
        Effect.tap(({ store }) => store.refreshPending([pending, processed, neverStored].map(refreshed))),
        Effect.flatMap(({ store }) => Effect.all({ admissions: store.admissions, done: store.processed })),
        Effect.provide(bootControlStoreLayer(path.join(directory, "control.db"))),
      );

      assert.deepStrictEqual(result.admissions, [refreshed(pending)]);
      assert.deepStrictEqual(result.done, [processed]);
    }),
  );

  it.effect("admits a dropped admission again on redelivery, and never an acted one", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const directory = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-trigger-redelivery-" });
      const admissionAt = (revision: string) => ({ event: { ...event, revision }, subscription, lineage });
      const dropped = admissionAt("dropped");
      const acted = admissionAt("acted");
      const result = yield* makeStore().pipe(
        Effect.tap(({ coordination }) => coordination.observe(event.key, acted.event.revision, event.cause)),
        Effect.tap(({ store }) => store.putAll([dropped, acted])),
        Effect.tap(({ store }) => store.complete(dropped, "dropped")),
        Effect.tap(({ store }) => store.complete(acted, "acted")),
        Effect.tap(({ store }) => store.putAll([dropped, acted])),
        Effect.flatMap(({ store }) => Effect.all({ admissions: store.admissions, done: store.processed })),
        Effect.provide(bootControlStoreLayer(path.join(directory, "control.db"))),
      );

      assert.deepStrictEqual(result.admissions, [dropped]);
      assert.deepStrictEqual(result.done, [acted]);
    }),
  );

  it.effect("rolls back revision close when finishing the last admission fails", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const directory = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-trigger-admissions-" });
      const storePath = path.join(directory, "control.db");
      const admission = { event, subscription, lineage } as const;
      const result = yield* exerciseFailedLastAdmissionFinish(storePath, admission);

      assert.strictEqual(result.failure._tag, "TriggerObservationStoreError");
      assert.deepStrictEqual(result.failedView.revision, { observed: event.revision, processed: null });
      assert.deepStrictEqual(result.pending, [admission]);
      assert.deepStrictEqual(result.completedView.revision, {
        observed: event.revision,
        processed: event.revision,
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
      assert.deepStrictEqual(result.revision, { observed: event.revision, processed: null });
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
        use: (store: Effect.Success<ReturnType<typeof makeStore>>["store"]) => Effect.Effect<A, E, R>,
      ) =>
        Effect.flatMap(makeStore(), ({ store }) => use(store)).pipe(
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
