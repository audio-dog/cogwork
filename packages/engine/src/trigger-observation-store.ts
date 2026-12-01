import { keyOf } from "@cogwork/contracts";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Ref from "effect/Ref";
import * as Schema from "effect/Schema";
import * as Semaphore from "effect/Semaphore";
import * as SqlClient from "effect/sql/SqlClient";
import * as SqlError from "effect/sql/SqlError";

import { ControlStore } from "./control-store";
import { Coordination, type CoordinationError } from "./coordination";
import {
  admissionKey,
  checkpointOf,
  sameRevision,
  subscriptionKey,
  TriggerAdmission,
} from "./trigger-observation-admission";
import type { TriggerSubscription } from "./trigger-source";

export class TriggerObservationStoreError extends Schema.TaggedError<TriggerObservationStoreError>()(
  "TriggerObservationStoreError",
  { message: Schema.String },
) {}

interface StoredCheckpoint {
  readonly workflow: string;
  readonly trigger: string;
  readonly active: number;
  readonly checkpointMillis: number;
}

interface StoredAdmission {
  readonly payload: string;
}

interface StoredAdmissionCount {
  readonly remaining: number;
}

export type AdmissionOutcome = "acted" | "dropped";

export interface TriggerObservationStoreService {
  readonly admissions: Effect.Effect<ReadonlyArray<TriggerAdmission>, TriggerObservationStoreError>;
  readonly processed: Effect.Effect<ReadonlyArray<TriggerAdmission>, TriggerObservationStoreError>;
  readonly putAll: (
    admissions: ReadonlyArray<TriggerAdmission>,
  ) => Effect.Effect<void, TriggerObservationStoreError>;
  readonly refreshPending: (
    admissions: ReadonlyArray<TriggerAdmission>,
  ) => Effect.Effect<void, TriggerObservationStoreError>;
  readonly complete: (
    admission: TriggerAdmission,
    outcome: AdmissionOutcome,
  ) => Effect.Effect<void, TriggerObservationStoreError | CoordinationError>;
  readonly fanOut: (
    admission: TriggerAdmission,
    children: ReadonlyArray<TriggerAdmission>,
  ) => Effect.Effect<void, TriggerObservationStoreError | CoordinationError>;
  readonly activate: (
    subscriptions: ReadonlyArray<TriggerSubscription>,
    atMillis: number,
  ) => Effect.Effect<ReadonlyArray<TriggerSubscription>, TriggerObservationStoreError>;
}

export class TriggerObservationStore extends Context.Service<
  TriggerObservationStore,
  TriggerObservationStoreService
>()("@cogwork/engine/trigger-observation-store/TriggerObservationStore") {}

const admissionJson = Schema.fromJsonString(TriggerAdmission);
const encodeAdmission = Schema.encodeSync(admissionJson);
const decodeAdmission = Schema.decodeUnknownEffect(admissionJson);
const storeError = (error: unknown) => new TriggerObservationStoreError({ message: String(error) });
const closesRevision = (outcome: AdmissionOutcome, hasPendingSibling: boolean) =>
  outcome === "acted" && !hasPendingSibling;
const droppedFlag = { acted: 0, dropped: 1 } as const satisfies Record<AdmissionOutcome, number>;

const activateSubscriptions = (
  subscriptions: ReadonlyArray<TriggerSubscription>,
  checkpoints: ReadonlyMap<string, { readonly active: boolean; readonly checkpointMillis: number }>,
  atMillis: number,
) =>
  subscriptions.map((subscription) => {
    if (subscription.catchUp === null) return subscription;
    const checkpoint = checkpoints.get(subscriptionKey(subscription));
    const since = checkpoint?.active ? checkpoint.checkpointMillis : atMillis;
    return { ...subscription, catchUp: { since } };
  });

export const makeMemoryTriggerObservationStore = Effect.gen(function* () {
  const coordination = yield* Coordination;
  const admissions = yield* Ref.make<{
    readonly pending: ReadonlyMap<string, TriggerAdmission>;
    readonly processed: ReadonlyMap<
      string,
      { readonly admission: TriggerAdmission; readonly outcome: AdmissionOutcome }
    >;
  }>({ pending: new Map(), processed: new Map() });
  const checkpoints = yield* Ref.make<
    ReadonlyMap<string, { readonly active: boolean; readonly checkpointMillis: number }>
  >(new Map());
  const completionGate = Semaphore.makeUnsafe(1);
  const putAll = (batch: ReadonlyArray<TriggerAdmission>) =>
    Ref.update(admissions, (current) =>
      batch
        .filter((admission) => current.processed.get(admissionKey(admission))?.outcome !== "acted")
        .reduce((next, admission) => {
          const key = admissionKey(admission);
          const processed = new Map(next.processed);
          processed.delete(key);
          return { pending: new Map(next.pending).set(key, admission), processed };
        }, current),
    ).pipe(
      Effect.andThen(
        Ref.update(checkpoints, (current) => {
          return batch.reduce((next, admission) => {
            const key = subscriptionKey(admission.subscription);
            const checkpoint = next.get(key);
            if (!checkpoint) return next;
            return new Map(next).set(key, {
              ...checkpoint,
              checkpointMillis: Math.max(checkpoint.checkpointMillis, checkpointOf(admission)),
            });
          }, current);
        }),
      ),
    );
  const finish = (admission: TriggerAdmission, outcome: AdmissionOutcome) =>
    Ref.update(admissions, (current) => {
      const key = admissionKey(admission);
      const pending = new Map(current.pending);
      pending.delete(key);
      return { pending, processed: new Map(current.processed).set(key, { admission, outcome }) };
    });
  const settle = (admission: TriggerAdmission, outcome: AdmissionOutcome) =>
    Ref.get(admissions).pipe(
      Effect.flatMap((current) => {
        const hasPendingSibling = [...current.pending.values()].some(
          (candidate) =>
            admissionKey(candidate) !== admissionKey(admission) && sameRevision(candidate, admission),
        );
        const closeRevision = closesRevision(outcome, hasPendingSibling)
          ? coordination.markProcessed(admission.event.key, admission.event.revision)
          : Effect.void;
        return closeRevision.pipe(Effect.andThen(finish(admission, outcome)));
      }),
    );
  const refreshPending = (batch: ReadonlyArray<TriggerAdmission>) =>
    Ref.update(admissions, (current) => {
      const pending = batch.reduce((next, admission) => {
        const key = admissionKey(admission);
        return next.has(key) ? new Map(next).set(key, admission) : next;
      }, current.pending);
      return { ...current, pending };
    });
  return {
    admissions: Effect.map(Ref.get(admissions), (current) => [...current.pending.values()]),
    processed: Effect.map(Ref.get(admissions), (current) =>
      [...current.processed.values()].map(({ admission }) => admission),
    ),
    putAll: (batch) => completionGate.withPermit(putAll(batch)),
    refreshPending: (batch) => completionGate.withPermit(refreshPending(batch)),
    complete: (admission, outcome) => completionGate.withPermit(settle(admission, outcome)),
    fanOut: (admission, children) =>
      completionGate.withPermit(
        Effect.uninterruptible(putAll(children).pipe(Effect.andThen(settle(admission, "acted")))),
      ),
    activate: (subscriptions, atMillis) =>
      Ref.modify(checkpoints, (current) => {
        const activated = activateSubscriptions(subscriptions, current, atMillis);
        const activeKeys = new Set(subscriptions.map(subscriptionKey));
        const inactive = [...current].map(
          ([key, value]) =>
            [key, activeKeys.has(key) ? value : { active: false, checkpointMillis: atMillis }] as const,
        );
        const next = activated.reduce(
          (result, subscription) =>
            result.set(subscriptionKey(subscription), {
              active: true,
              checkpointMillis: subscription.catchUp?.since ?? atMillis,
            }),
          new Map(inactive),
        );
        return [activated, next];
      }),
  } satisfies TriggerObservationStoreService;
});

export const memoryTriggerObservationStoreLayer = Layer.effect(
  TriggerObservationStore,
  makeMemoryTriggerObservationStore,
);

export const makeControlStoreTriggerObservationStore = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  const controlStore = yield* ControlStore;
  const coordination = yield* Coordination;
  const completionGate = Semaphore.makeUnsafe(1);
  const putStatements = (admissions: ReadonlyArray<TriggerAdmission>) =>
    Effect.forEach(
      admissions,
      (admission) =>
        sql`
                INSERT INTO trigger_admissions (work_item, revision, payload)
                VALUES (
                  ${keyOf(admission.event.key)},
                  ${admission.event.revision},
                  ${encodeAdmission(admission)}
                )
                ON CONFLICT (work_item, revision, workflow, trigger)
                DO UPDATE SET
                  payload = excluded.payload,
                  processed = processed AND NOT dropped,
                  dropped = 0
              `.pipe(
          Effect.andThen(sql`
                  UPDATE trigger_subscription_checkpoints
                  SET checkpoint_millis = MAX(checkpoint_millis, ${checkpointOf(admission)})
                  WHERE workflow = ${admission.subscription.workflow}
                    AND trigger = ${admission.subscription.trigger}
                `),
        ),
      { discard: true },
    );
  const putAll = (admissions: ReadonlyArray<TriggerAdmission>) =>
    controlStore
      .withWrite(sql.withTransaction(putStatements(admissions)))
      .pipe(Effect.asVoid, Effect.mapError(storeError));
  const admissionRow = (admission: TriggerAdmission) =>
    sql.and([
      sql`work_item = ${keyOf(admission.event.key)}`,
      sql`revision = ${admission.event.revision}`,
      sql`workflow = ${admission.subscription.workflow}`,
      sql`trigger = ${admission.subscription.trigger}`,
    ]);
  const finishStatement = (admission: TriggerAdmission, outcome: AdmissionOutcome) =>
    sql`
      UPDATE trigger_admissions SET processed = 1, dropped = ${droppedFlag[outcome]}
      WHERE ${admissionRow(admission)}
    `.pipe(Effect.asVoid);
  const refreshPending = (admissions: ReadonlyArray<TriggerAdmission>) =>
    controlStore
      .withWrite(
        sql.withTransaction(
          Effect.forEach(
            admissions,
            (admission) => sql`
              UPDATE trigger_admissions SET payload = ${encodeAdmission(admission)}
              WHERE ${admissionRow(admission)} AND processed = 0
            `,
            { discard: true },
          ),
        ),
      )
      .pipe(Effect.mapError(storeError));
  const finish = (admission: TriggerAdmission, outcome: AdmissionOutcome) =>
    controlStore.withWrite(finishStatement(admission, outcome)).pipe(Effect.mapError(storeError));
  const closeRevision = (admission: TriggerAdmission) =>
    coordination.markProcessed(admission.event.key, admission.event.revision);
  const sqlStoreError = (error: SqlError.SqlError | CoordinationError) =>
    SqlError.isSqlError(error) ? storeError(error) : error;
  const closeAndFinish = (admission: TriggerAdmission) =>
    sql
      .withTransaction(closeRevision(admission).pipe(Effect.andThen(finishStatement(admission, "acted"))))
      .pipe(Effect.mapError(sqlStoreError));
  const hasPendingSibling = (admission: TriggerAdmission) =>
    sql<StoredAdmissionCount>`
      SELECT COUNT(*) AS remaining
      FROM trigger_admissions
      WHERE work_item = ${keyOf(admission.event.key)}
        AND revision = ${admission.event.revision}
        AND processed = 0
        AND NOT (
          workflow = ${admission.subscription.workflow}
          AND trigger = ${admission.subscription.trigger}
        )
    `.pipe(Effect.map((rows) => (rows[0]?.remaining ?? 0) > 0));
  return {
    admissions: sql<StoredAdmission>`SELECT payload FROM trigger_admissions WHERE processed = 0`.pipe(
      Effect.mapError(storeError),
      Effect.flatMap((rows) =>
        Effect.forEach(rows, ({ payload }) => decodeAdmission(payload).pipe(Effect.mapError(storeError))),
      ),
    ),
    processed: sql<StoredAdmission>`SELECT payload FROM trigger_admissions WHERE processed = 1`.pipe(
      Effect.mapError(storeError),
      Effect.flatMap((rows) =>
        Effect.forEach(rows, ({ payload }) => decodeAdmission(payload).pipe(Effect.mapError(storeError))),
      ),
    ),
    putAll: (admissions) => completionGate.withPermit(putAll(admissions)),
    refreshPending: (admissions) => completionGate.withPermit(refreshPending(admissions)),
    complete: (admission, outcome) =>
      completionGate.withPermit(
        hasPendingSibling(admission).pipe(
          Effect.mapError(storeError),
          Effect.flatMap((hasSibling) =>
            closesRevision(outcome, hasSibling) ? closeAndFinish(admission) : finish(admission, outcome),
          ),
        ),
      ),
    fanOut: (admission, children) =>
      completionGate.withPermit(
        hasPendingSibling(admission).pipe(
          Effect.flatMap((hasSibling) =>
            sql.withTransaction(
              putStatements(children).pipe(
                Effect.andThen(closesRevision("acted", hasSibling) ? closeRevision(admission) : Effect.void),
                Effect.andThen(finishStatement(admission, "acted")),
              ),
            ),
          ),
          Effect.mapError(sqlStoreError),
        ),
      ),
    activate: (subscriptions, atMillis) =>
      controlStore
        .withWrite(
          sql.withTransaction(
            sql<StoredCheckpoint>`
                SELECT workflow, trigger, active, checkpoint_millis AS checkpointMillis
                FROM trigger_subscription_checkpoints
              `.pipe(
              Effect.flatMap((rows) => {
                const checkpoints = new Map(
                  rows.map(({ workflow, trigger, active, checkpointMillis }) => [
                    `${workflow}:${trigger}`,
                    { active: active === 1, checkpointMillis },
                  ]),
                );
                const activated = activateSubscriptions(subscriptions, checkpoints, atMillis);
                return sql`
                  UPDATE trigger_subscription_checkpoints
                  SET active = 0, checkpoint_millis = ${atMillis}
                `.pipe(
                  Effect.andThen(
                    Effect.forEach(
                      activated,
                      (subscription) => sql`
                  INSERT INTO trigger_subscription_checkpoints
                    (workflow, trigger, active, checkpoint_millis)
                  VALUES (${subscription.workflow}, ${subscription.trigger}, 1, ${subscription.catchUp?.since ?? atMillis})
                  ON CONFLICT (workflow, trigger) DO UPDATE SET
                    active = 1,
                    checkpoint_millis = excluded.checkpoint_millis
                `,
                      { discard: true },
                    ),
                  ),
                  Effect.map(() => activated),
                );
              }),
            ),
          ),
        )
        .pipe(Effect.mapError(storeError)),
  } satisfies TriggerObservationStoreService;
});

export const controlStoreTriggerObservationStoreLayer = Layer.effect(
  TriggerObservationStore,
  makeControlStoreTriggerObservationStore,
);
