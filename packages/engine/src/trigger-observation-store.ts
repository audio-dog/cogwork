import { keyOf } from "@cogwork/contracts";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Ref from "effect/Ref";
import * as Schema from "effect/Schema";
import * as Semaphore from "effect/Semaphore";
import * as SqlClient from "effect/sql/SqlClient";

import { ControlStore } from "./control-store";
import {
  admissionKey,
  checkpointOf,
  lineageActed,
  sameRevision,
  subscriptionKey,
  TriggerAdmission,
} from "./trigger-observation-admission";
import type { TriggerSubscription } from "./trigger-source";

export class TriggerObservationStoreError extends Schema.TaggedError<
  TriggerObservationStoreError,
  { readonly brand: unique symbol }
>()("TriggerObservationStoreError", { message: Schema.String }) {}

interface StoredCheckpoint {
  readonly workflow: string;
  readonly trigger: string;
  readonly active: number;
  readonly checkpointMillis: number;
}

interface StoredAdmission {
  readonly payload: string;
}

type AdmissionOutcome = "acted" | "withdrawn";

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
  ) => Effect.Effect<void, TriggerObservationStoreError>;
  readonly fanOut: (
    admission: TriggerAdmission,
    children: ReadonlyArray<TriggerAdmission>,
  ) => Effect.Effect<void, TriggerObservationStoreError>;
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
const encodeAdmission = Schema.encodeEffect(admissionJson);
const decodeAdmission = Schema.decodeUnknownEffect(admissionJson);
const storeError = (error: unknown) => new TriggerObservationStoreError({ message: String(error) });
const processes = (admission: TriggerAdmission, outcome: AdmissionOutcome) =>
  outcome === "acted" || lineageActed(admission);
const sameWorkflowRevision = (left: TriggerAdmission, right: TriggerAdmission) =>
  sameRevision(left, right) && left.subscription.workflow === right.subscription.workflow;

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
  const admissions = yield* Ref.make<{
    readonly pending: ReadonlyMap<string, TriggerAdmission>;
    readonly processed: ReadonlyMap<string, TriggerAdmission>;
  }>({ pending: new Map(), processed: new Map() });
  const checkpoints = yield* Ref.make<
    ReadonlyMap<string, { readonly active: boolean; readonly checkpointMillis: number }>
  >(new Map());
  const completionGate = Semaphore.makeUnsafe(1);
  const putAll = (batch: ReadonlyArray<TriggerAdmission>) =>
    Ref.update(admissions, (current) => {
      const pending = batch.reduce((next, admission) => {
        const key = admissionKey(admission);
        return current.processed.has(key) ? next : new Map(next).set(key, admission);
      }, current.pending);
      return { ...current, pending };
    }).pipe(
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
  const settle = (admission: TriggerAdmission, outcome: AdmissionOutcome) =>
    Ref.update(admissions, (current) => {
      const key = admissionKey(admission);
      const withdrawn = new Map(current.pending);
      withdrawn.delete(key);
      if (!processes(admission, outcome)) return { ...current, pending: withdrawn };
      const pending = new Map(
        [...withdrawn].filter(([, candidate]) => !sameWorkflowRevision(candidate, admission)),
      );
      return { pending, processed: new Map(current.processed).set(key, admission) };
    });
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
    processed: Effect.map(Ref.get(admissions), (current) => [...current.processed.values()]),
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

export const makeControlStoreTriggerObservationStore = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  const controlStore = yield* ControlStore;
  const completionGate = Semaphore.makeUnsafe(1);
  const putStatements = (admissions: ReadonlyArray<TriggerAdmission>) =>
    Effect.forEach(
      admissions,
      (admission) =>
        encodeAdmission(admission).pipe(
          Effect.flatMap(
            (payload) => sql`
                INSERT INTO trigger_admissions (work_item, revision, payload)
                VALUES (
                  ${keyOf(admission.event.key)},
                  ${admission.event.revision},
                  ${payload}
                )
                ON CONFLICT (work_item, revision, workflow, trigger)
                DO UPDATE SET payload = excluded.payload
              `,
          ),
          Effect.andThen(sql`
                  UPDATE trigger_subscription_checkpoints
                  SET checkpoint_millis = MAX(checkpoint_millis, ${checkpointOf(admission)})
                  WHERE workflow = ${admission.subscription.workflow}
                    AND trigger = ${admission.subscription.trigger}
                `),
        ),
      { concurrency: 1, discard: true },
    );
  const write = <A, E, R>(statements: Effect.Effect<A, E, R>) =>
    controlStore.withWrite(sql.withTransaction(statements)).pipe(Effect.asVoid, Effect.mapError(storeError));
  const admissionRow = (admission: TriggerAdmission) =>
    sql.and([
      sql`work_item = ${keyOf(admission.event.key)}`,
      sql`revision = ${admission.event.revision}`,
      sql`workflow = ${admission.subscription.workflow}`,
      sql`trigger = ${admission.subscription.trigger}`,
    ]);
  const processStatements = (admission: TriggerAdmission) =>
    encodeAdmission(admission).pipe(
      Effect.flatMap(
        (payload) => sql`
      INSERT INTO trigger_admissions (work_item, revision, payload, processed)
      VALUES (${keyOf(admission.event.key)}, ${admission.event.revision}, ${payload}, 1)
      ON CONFLICT (work_item, revision, workflow, trigger) DO UPDATE SET processed = 1
    `,
      ),
      Effect.andThen(sql`
        DELETE FROM trigger_admissions
        WHERE work_item = ${keyOf(admission.event.key)}
          AND revision = ${admission.event.revision}
          AND workflow = ${admission.subscription.workflow}
          AND processed = 0
      `),
    );
  const settleStatements = (admission: TriggerAdmission, outcome: AdmissionOutcome) =>
    processes(admission, outcome)
      ? processStatements(admission)
      : sql`DELETE FROM trigger_admissions WHERE ${admissionRow(admission)} AND processed = 0`;
  const readAdmissions = (processed: 0 | 1) =>
    sql<StoredAdmission>`SELECT payload FROM trigger_admissions WHERE processed = ${processed}`.pipe(
      Effect.mapError(storeError),
      Effect.flatMap((rows) =>
        Effect.forEach(rows, ({ payload }) => decodeAdmission(payload).pipe(Effect.mapError(storeError)), {
          concurrency: 1,
        }),
      ),
    );
  return {
    admissions: readAdmissions(0),
    processed: readAdmissions(1),
    putAll: (admissions) => completionGate.withPermit(write(putStatements(admissions))),
    refreshPending: (admissions) =>
      completionGate.withPermit(
        write(
          Effect.forEach(
            admissions,
            (admission) =>
              encodeAdmission(admission).pipe(
                Effect.flatMap(
                  (payload) => sql`
              UPDATE trigger_admissions SET payload = ${payload}
              WHERE ${admissionRow(admission)} AND processed = 0
            `,
                ),
              ),
            { concurrency: 1, discard: true },
          ),
        ),
      ),
    complete: (admission, outcome) => completionGate.withPermit(write(settleStatements(admission, outcome))),
    fanOut: (admission, children) =>
      completionGate.withPermit(
        write(putStatements(children).pipe(Effect.andThen(processStatements(admission)))),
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
                      { concurrency: 1, discard: true },
                    ),
                  ),
                  Effect.as(activated),
                );
              }),
            ),
          ),
        )
        .pipe(Effect.mapError(storeError)),
  } satisfies TriggerObservationStoreService;
});

export const memoryTriggerObservationStoreLayer = Layer.effect(
  TriggerObservationStore,
  makeMemoryTriggerObservationStore,
);

export const controlStoreTriggerObservationStoreLayer = Layer.effect(
  TriggerObservationStore,
  makeControlStoreTriggerObservationStore,
);
