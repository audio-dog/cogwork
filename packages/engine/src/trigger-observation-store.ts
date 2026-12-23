import { keyOf, type RunPlanWorkContextProse, type WorkItemKey } from "@cogwork/contracts";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Ref from "effect/Ref";
import * as Schema from "effect/Schema";
import * as Semaphore from "effect/Semaphore";
import * as SqlClient from "effect/sql/SqlClient";
import * as Struct from "effect/Struct";

import { ControlStore } from "./control-store";
import { admissionPayloadWithoutProse } from "./control-store-schema";
import {
  admissionKey,
  checkpointOf,
  lineageActed,
  sameRevision,
  subscriptionKey,
  TriggerAdmission,
  TriggerAdmissionWithoutProse,
} from "./trigger-observation-admission";
import {
  TriggerEventPayload,
  TriggerEventPayloadWithoutProse,
  type TriggerSubscription,
} from "./trigger-source";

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
  readonly processed: Effect.Effect<
    ReadonlyArray<TriggerAdmissionWithoutProse>,
    TriggerObservationStoreError
  >;
  readonly workContextOf: (
    admission: TriggerAdmissionWithoutProse,
  ) => Effect.Effect<RunPlanWorkContextProse | undefined, TriggerObservationStoreError>;
  readonly putAll: (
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
  // Takes no Control store write gate: Start over holds the gate, and one transaction, around this
  // and the item's other deletes. A gate taken here waits for itself.
  readonly removeItem: (item: WorkItemKey) => Effect.Effect<void, TriggerObservationStoreError>;
}

export class TriggerObservationStore extends Context.Service<
  TriggerObservationStore,
  TriggerObservationStoreService
>()("@cogwork/engine/trigger-observation-store/TriggerObservationStore") {}

const admissionJson = Schema.fromJsonString(TriggerAdmission);
const encodeAdmission = Schema.encodeEffect(admissionJson);
const decodeAdmission = Schema.decodeUnknownEffect(admissionJson);
const storeError = (error: Error) => new TriggerObservationStoreError({ message: String(error) });
const decodeStoredAdmission = ({ payload }: StoredAdmission) =>
  Effect.mapError(decodeAdmission(payload), storeError);
const decodeAdmissionWithoutProse = Schema.decodeUnknownEffect(
  Schema.fromJsonString(TriggerAdmissionWithoutProse),
);
const decodeStoredAdmissionWithoutProse = ({ payload }: StoredAdmission) =>
  Effect.mapError(decodeAdmissionWithoutProse(payload), storeError);
const payloadWithoutProse = TriggerEventPayload.match({
  GranolaNote: () => TriggerEventPayloadWithoutProse.cases.GranolaNote.make({}),
  GranolaNoteRejected: (payload) => payload,
  NoLongerMatches: (payload) => payload,
});
const withoutProse = (admission: TriggerAdmission): TriggerAdmissionWithoutProse => {
  const { payload } = admission.event;
  const event = Struct.omit(admission.event, ["workContext", "payload"]);
  return {
    ...admission,
    event: payload === undefined ? event : { ...event, payload: payloadWithoutProse(payload) },
  };
};
const checkpointsOf = (rows: ReadonlyArray<StoredCheckpoint>): Checkpoints =>
  new Map(
    rows.map(({ workflow, trigger, active, checkpointMillis }) => [
      `${workflow}:${trigger}`,
      { active: active === 1, checkpointMillis },
    ]),
  );
const processes = (admission: TriggerAdmission, outcome: AdmissionOutcome) =>
  outcome === "acted" || lineageActed(admission);
const sameWorkflowRevision = (left: TriggerAdmission, right: TriggerAdmission) =>
  sameRevision(left, right) && left.subscription.workflow === right.subscription.workflow;

type Checkpoints = ReadonlyMap<string, { readonly active: boolean; readonly checkpointMillis: number }>;

interface AdmissionState {
  readonly pending: ReadonlyMap<string, TriggerAdmission>;
  readonly processed: ReadonlyMap<string, TriggerAdmission>;
}

const withCatchUpCheckpoint = (
  subscription: TriggerSubscription,
  checkpoints: Checkpoints,
  atMillis: number,
) => {
  if (subscription.catchUp === null) return subscription;
  const checkpoint = checkpoints.get(subscriptionKey(subscription));
  const since = checkpoint?.active ? checkpoint.checkpointMillis : atMillis;
  return { ...subscription, catchUp: { since } };
};

const activateSubscriptions = (
  subscriptions: ReadonlyArray<TriggerSubscription>,
  checkpoints: Checkpoints,
  atMillis: number,
) => subscriptions.map((subscription) => withCatchUpCheckpoint(subscription, checkpoints, atMillis));

const withPending = (
  pending: ReadonlyMap<string, TriggerAdmission>,
  processed: ReadonlyMap<string, TriggerAdmission>,
  admission: TriggerAdmission,
) => {
  const key = admissionKey(admission);
  return processed.has(key) ? pending : new Map(pending).set(key, admission);
};

const withAdvancedCheckpoint = (checkpoints: Checkpoints, admission: TriggerAdmission) => {
  const key = subscriptionKey(admission.subscription);
  const checkpoint = checkpoints.get(key);
  if (!checkpoint) return checkpoints;
  return new Map(checkpoints).set(key, {
    ...checkpoint,
    checkpointMillis: Math.max(checkpoint.checkpointMillis, checkpointOf(admission)),
  });
};

const settledAdmissions = (
  current: AdmissionState,
  admission: TriggerAdmission,
  outcome: AdmissionOutcome,
) => {
  const key = admissionKey(admission);
  const withdrawn = new Map(current.pending);
  withdrawn.delete(key);
  if (!processes(admission, outcome)) return { ...current, pending: withdrawn };
  const pending = new Map(
    [...withdrawn].filter(([, candidate]) => !sameWorkflowRevision(candidate, admission)),
  );
  return { pending, processed: new Map(current.processed).set(key, admission) };
};

const withoutItem = (admissions: ReadonlyMap<string, TriggerAdmission>, item: WorkItemKey) =>
  new Map([...admissions].filter(([, { event }]) => keyOf(event.key) !== item));

const activatedCheckpoints = (
  subscriptions: ReadonlyArray<TriggerSubscription>,
  current: Checkpoints,
  atMillis: number,
) => {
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
  return [activated, next] as const;
};

export const makeMemoryTriggerObservationStore = Effect.gen(function* () {
  const admissions = yield* Ref.make<AdmissionState>({ pending: new Map(), processed: new Map() });
  const checkpoints = yield* Ref.make<Checkpoints>(new Map());
  const completionGate = Semaphore.makeUnsafe(1);
  const putAll = (batch: ReadonlyArray<TriggerAdmission>) =>
    Ref.update(admissions, (current) => ({
      ...current,
      pending: batch.reduce(
        (pending, admission) => withPending(pending, current.processed, admission),
        current.pending,
      ),
    })).pipe(
      Effect.andThen(Ref.update(checkpoints, (current) => batch.reduce(withAdvancedCheckpoint, current))),
    );
  const settle = (admission: TriggerAdmission, outcome: AdmissionOutcome) =>
    Ref.update(admissions, (current) => settledAdmissions(current, admission, outcome));
  return {
    admissions: Effect.map(Ref.get(admissions), (current) => [...current.pending.values()]),
    processed: Effect.map(Ref.get(admissions), (current) =>
      [...current.processed.values()].map(withoutProse),
    ),
    workContextOf: (admission) =>
      Effect.map(
        Ref.get(admissions),
        ({ pending, processed }) =>
          new Map([...processed, ...pending]).get(admissionKey(admission))?.event.workContext,
      ),
    putAll: (batch) => completionGate.withPermit(putAll(batch)),
    complete: (admission, outcome) => completionGate.withPermit(settle(admission, outcome)),
    fanOut: (admission, children) =>
      completionGate.withPermit(
        Effect.uninterruptible(putAll(children).pipe(Effect.andThen(settle(admission, "acted")))),
      ),
    activate: (subscriptions, atMillis) =>
      Ref.modify(checkpoints, (current) => activatedCheckpoints(subscriptions, current, atMillis)),
    removeItem: (item) =>
      Ref.update(admissions, ({ pending, processed }) => ({
        pending: withoutItem(pending, item),
        processed: withoutItem(processed, item),
      })),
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
  const write = <A, E extends Error, R>(statements: Effect.Effect<A, E, R>) =>
    controlStore.withWrite(sql.withTransaction(statements)).pipe(Effect.asVoid, Effect.mapError(storeError));
  const admissionRow = (admission: TriggerAdmissionWithoutProse) =>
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
  const workContextOf = Effect.fn("TriggerObservationStore.workContextOf")(function* (
    admission: TriggerAdmissionWithoutProse,
  ) {
    const [row] = yield* sql<StoredAdmission>`
      SELECT payload FROM trigger_admissions WHERE ${admissionRow(admission)}
    `.pipe(Effect.mapError(storeError));
    if (row === undefined) return undefined;
    return (yield* decodeStoredAdmission(row)).event.workContext;
  });
  const activateStatements = (subscriptions: ReadonlyArray<TriggerSubscription>, atMillis: number) =>
    sql<StoredCheckpoint>`
      SELECT workflow, trigger, active, checkpoint_millis AS checkpointMillis
      FROM trigger_subscription_checkpoints
    `.pipe(
      Effect.map((rows) => activateSubscriptions(subscriptions, checkpointsOf(rows), atMillis)),
      Effect.tap(
        () => sql`UPDATE trigger_subscription_checkpoints SET active = 0, checkpoint_millis = ${atMillis}`,
      ),
      Effect.tap((activated) =>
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
    );
  return {
    admissions: sql<StoredAdmission>`SELECT payload FROM trigger_admissions WHERE processed = 0`.pipe(
      Effect.mapError(storeError),
      Effect.flatMap((rows) => Effect.forEach(rows, decodeStoredAdmission, { concurrency: 1 })),
    ),
    processed: sql<StoredAdmission>`
      SELECT ${sql.literal(admissionPayloadWithoutProse)} AS payload FROM trigger_admissions WHERE processed = 1
    `.pipe(
      Effect.mapError(storeError),
      Effect.flatMap((rows) => Effect.forEach(rows, decodeStoredAdmissionWithoutProse, { concurrency: 1 })),
    ),
    workContextOf,
    putAll: (admissions) => completionGate.withPermit(write(putStatements(admissions))),
    complete: (admission, outcome) => completionGate.withPermit(write(settleStatements(admission, outcome))),
    fanOut: (admission, children) =>
      completionGate.withPermit(
        write(putStatements(children).pipe(Effect.andThen(processStatements(admission)))),
      ),
    activate: (subscriptions, atMillis) =>
      controlStore
        .withWrite(sql.withTransaction(activateStatements(subscriptions, atMillis)))
        .pipe(Effect.mapError(storeError)),
    removeItem: (item) =>
      sql`DELETE FROM trigger_admissions WHERE work_item = ${item}`.pipe(
        Effect.asVoid,
        Effect.mapError(storeError),
      ),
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
