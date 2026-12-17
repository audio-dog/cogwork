// PROTOTYPE of wayfinder ticket #1728: the projector of SS-30 and SS-31. It writes one row for each
// turn and one row for each input, in the transaction of the append. It reads only the events that
// `@tanstack/ai-harness` documents as its wire protocol: a `harness.event` record of the log.

import { ThreadCursor, ThreadEvent, ThreadId } from "@cogwork/contracts";
import * as Clock from "effect/Clock";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import type * as SqlClient from "effect/sql/SqlClient";

const custom = <const Name extends string, const Fields extends Schema.Struct.Fields>(
  name: Name,
  fields: Fields,
) =>
  Schema.Struct({
    type: Schema.tag("CUSTOM"),
    name: Schema.tag(name),
    value: Schema.Struct(fields),
  });

const inputId = Schema.String;
const operationId = Schema.String;

/** Each `harness.*` event that gives a fact of a turn or of an input. */
const TurnFact = Schema.Union([
  custom("harness.input.accepted", {
    inputId,
    message: Schema.Union([Schema.String, Schema.Array(Schema.Unknown)]),
  }),
  custom("harness.input.applied", { inputId, operationId }),
  custom("harness.input.rejected", { inputId }),
  custom("harness.input.settled", { inputId, outcome: Schema.optional(Schema.String) }),
  custom("harness.operation.resumed", { operationId, resumedFrom: operationId }),
  custom("harness.operation.finished", { operationId, status: Schema.String }),
  custom("harness.usage", {
    model: Schema.String,
    usage: Schema.Struct({
      promptTokens: Schema.Finite,
      completionTokens: Schema.Finite,
      totalTokens: Schema.Finite,
    }),
  }),
]).pipe(Schema.toTaggedUnion("name"));
type TurnFact = typeof TurnFact.Type;

const RunBoundary = Schema.Struct({
  type: Schema.Literals(["RUN_STARTED", "RUN_FINISHED"]),
  timestamp: Schema.optional(Schema.Finite),
});

const decodeTurnFact = Schema.decodeUnknownOption(
  Schema.Struct({ type: Schema.tag("harness.event"), operationId, event: TurnFact }),
);
const decodeRunBoundary = Schema.decodeUnknownOption(
  Schema.Struct({ type: Schema.tag("harness.event"), operationId, event: RunBoundary }),
);

/** The operation id of an event that no turn made: an event between turns, or the answer to a request. */
const sessionOperation = "session";

const EventRow = Schema.Struct({
  seq: Schema.Finite,
  record: Schema.fromJsonString(Schema.Struct({ operationId, event: ThreadEvent.fields.chunk })),
});
const decodeEventRows = Schema.decodeUnknownEffect(Schema.Array(EventRow));

/**
 * The cursor of a position in the log of a thread. A fork shows the log of its parent (SS-51), and
 * two logs can have the same position, so the cursor of a position in the log of a parent names it.
 */
const cursorAt = (seq: number, parent: ThreadId | null = null) =>
  ThreadCursor.make(parent === null ? `${seq}` : `${seq}@${parent}`);

const seqOfCursor = Schema.decodeUnknownEffect(Schema.FiniteFromString);

const positionOf = (cursor: ThreadCursor) => {
  const [seq, parent] = cursor.split("@", 2);
  return Effect.map(seqOfCursor(seq), (position) => ({
    seq: position,
    parent: Option.map(Option.fromUndefinedOr(parent), (threadId) => ThreadId.make(threadId)),
  }));
};

export interface TurnWindow {
  /** The position before the first event of the window. */
  readonly after: number;
  readonly hasEarlier: boolean;
}

export interface LoggedRecord {
  readonly seq: number;
  readonly record: { readonly type: string };
}

export const turnProjection = (sql: SqlClient.SqlClient) => {
  const closeInput = (logId: string, seq: number, input: string) =>
    sql`
      UPDATE thread_inputs SET taken_seq = COALESCE(taken_seq, ${seq})
      WHERE log_id = ${logId} AND input_id = ${input}
    `;

  const startTurn = Effect.fn("TurnProjection.startTurn")(function* (
    logId: string,
    seq: number,
    input: string,
    operation: string,
  ) {
    yield* closeInput(logId, seq, input);
    yield* sql`
      INSERT INTO thread_turns (log_id, turn_id, operation_id, input_id, first_seq, status)
      SELECT ${logId}, ${operation}, ${operation}, ${input}, ${seq}, 'running'
      WHERE EXISTS (SELECT 1 FROM thread_inputs WHERE log_id = ${logId} AND input_id = ${input})
        AND NOT EXISTS (
          SELECT 1 FROM thread_turns WHERE log_id = ${logId} AND operation_id = ${operation}
        )
    `;
  });

  /**
   * The recovery of the package can end an input and start no operation for it. Then no
   * `harness.operation.finished` comes, and this event is the end of the turn of the input.
   */
  const settleInput = Effect.fn("TurnProjection.settleInput")(function* (
    logId: string,
    seq: number,
    now: number,
    input: string,
    outcome: string | undefined,
  ) {
    yield* closeInput(logId, seq, input);
    yield* sql`
      UPDATE thread_turns
      SET status = ${outcome ?? "settled"}, last_seq = COALESCE(last_seq, ${seq}),
          ended_at = COALESCE(ended_at, ${now})
      WHERE log_id = ${logId} AND input_id = ${input} AND status = 'running'
    `;
  });

  const projectFact = (logId: string, seq: number, operation: string, now: number, fact: TurnFact) =>
    TurnFact.match(fact, {
      "harness.input.accepted": ({ value }) =>
        Effect.asVoid(sql`
          INSERT OR IGNORE INTO thread_inputs (log_id, input_id, accepted_seq)
          VALUES (${logId}, ${value.inputId}, ${seq})
        `),
      "harness.input.applied": ({ value }) =>
        value.operationId === sessionOperation
          ? Effect.void
          : startTurn(logId, seq, value.inputId, value.operationId),
      "harness.input.rejected": ({ value }) => Effect.asVoid(closeInput(logId, seq, value.inputId)),
      "harness.input.settled": ({ value }) => settleInput(logId, seq, now, value.inputId, value.outcome),
      "harness.operation.resumed": ({ value }) =>
        Effect.asVoid(sql`
          UPDATE thread_turns
          SET operation_id = ${value.operationId}, operations = operations + 1, status = 'running'
          WHERE log_id = ${logId} AND operation_id = ${value.resumedFrom}
        `),
      "harness.operation.finished": ({ value }) =>
        Effect.asVoid(sql`
          UPDATE thread_turns
          SET status = ${value.status}, last_seq = ${seq},
              ended_at = CASE WHEN ${value.status} = 'completed' THEN COALESCE(ended_at, ${now}) ELSE ${now} END
          WHERE log_id = ${logId} AND operation_id = ${value.operationId}
        `),
      "harness.usage": ({ value }) =>
        Effect.asVoid(sql`
          UPDATE thread_turns
          SET model = ${value.model},
              prompt_tokens = prompt_tokens + ${value.usage.promptTokens},
              completion_tokens = completion_tokens + ${value.usage.completionTokens},
              total_tokens = total_tokens + ${value.usage.totalTokens}
          WHERE log_id = ${logId} AND operation_id = ${operation}
        `),
    });

  const projectBoundary = (
    logId: string,
    operation: string,
    now: number,
    boundary: typeof RunBoundary.Type,
  ) => {
    const at = boundary.timestamp ?? now;
    return boundary.type === "RUN_STARTED"
      ? sql`
          UPDATE thread_turns SET started_at = COALESCE(started_at, ${at})
          WHERE log_id = ${logId} AND operation_id = ${operation}
        `
      : sql`
          UPDATE thread_turns SET ended_at = ${at}
          WHERE log_id = ${logId} AND operation_id = ${operation}
        `;
  };

  const projectRecord = Effect.fn("TurnProjection.projectRecord")(function* (
    logId: string,
    now: number,
    { seq, record }: LoggedRecord,
  ) {
    const fact = decodeTurnFact(record);
    if (Option.isSome(fact)) {
      return yield* projectFact(logId, seq, fact.value.operationId, now, fact.value.event);
    }
    const boundary = decodeRunBoundary(record);
    if (Option.isNone(boundary)) return;
    yield* projectBoundary(logId, boundary.value.operationId, now, boundary.value.event);
  });

  /** The rows of the records of one append. It runs in the transaction of that append. */
  const project = Effect.fn("TurnProjection.project")(function* (
    logId: string,
    records: ReadonlyArray<LoggedRecord>,
  ) {
    const now = yield* Clock.currentTimeMillis;
    yield* Effect.forEach(records, (record) => projectRecord(logId, now, record), {
      concurrency: 1,
      discard: true,
    });
  });

  /** The window of the last `turns` turns that start at `through` or before it. */
  const windowOf = Effect.fn("TurnProjection.windowOf")(function* (
    logId: string,
    turns: number,
    through: number | null,
  ) {
    const rows = yield* sql<{ readonly first_seq: number }>`
      SELECT first_seq FROM thread_turns
      WHERE log_id = ${logId} AND first_seq <= ${through ?? Number.MAX_SAFE_INTEGER}
      ORDER BY first_seq DESC LIMIT ${turns + 1}
    `;
    const oldest = rows.at(turns - 1);
    const hasEarlier = rows.length > turns && oldest !== undefined;
    return { after: hasEarlier ? oldest.first_seq - 1 : 0, hasEarlier } satisfies TurnWindow;
  });

  const eventsOf =
    (threadId: ThreadId, parent: ThreadId | null) => (rows: ReadonlyArray<typeof EventRow.Type>) =>
      rows.map(({ seq, record }): ThreadEvent => ({
        cursor: cursorAt(seq, parent),
        threadId,
        operationId: record.operationId,
        chunk: record.event,
      }));

  /** The events of the closed range after `after`, through `through`. */
  const range = Effect.fn("TurnProjection.range")(function* (
    logId: string,
    threadId: ThreadId,
    after: number,
    through: number,
    parent: ThreadId | null = null,
  ) {
    const rows = yield* sql`
      SELECT seq, record FROM thread_log_records
      WHERE log_id = ${logId} AND seq > ${after} AND seq <= ${through}
        AND json_extract(record, '$.type') = 'harness.event'
      ORDER BY seq
    `;
    return eventsOf(threadId, parent)(yield* decodeEventRows(rows));
  });

  /**
   * The `harness.input.accepted` event of each input that the log has at `after` or before it, and
   * that a turn took after `after`. With no `through`, an input that no turn took is in the result.
   */
  const carried = Effect.fn("TurnProjection.carried")(function* (
    logId: string,
    threadId: ThreadId,
    after: number,
    through: number | null,
    parent: ThreadId | null = null,
  ) {
    const rows = yield* sql`
      SELECT records.seq, records.record
      FROM thread_inputs AS inputs
      JOIN thread_log_records AS records
        ON records.log_id = inputs.log_id AND records.seq = inputs.accepted_seq
      WHERE inputs.log_id = ${logId} AND inputs.accepted_seq <= ${after}
        AND (
          (inputs.taken_seq > ${after} AND inputs.taken_seq <= ${through ?? Number.MAX_SAFE_INTEGER})
          OR (inputs.taken_seq IS NULL AND ${through === null ? 1 : 0} = 1)
        )
      ORDER BY records.seq
    `;
    return eventsOf(threadId, parent)(yield* decodeEventRows(rows));
  });

  /** The position of the last event that the log has after `after`, or `after` when it has none. */
  const lastEventSeq = Effect.fn("TurnProjection.lastEventSeq")(function* (logId: string, after: number) {
    const [row] = yield* sql<{ readonly seq: number | null }>`
      SELECT MAX(seq) AS seq FROM thread_log_records
      WHERE log_id = ${logId} AND seq > ${after} AND json_extract(record, '$.type') = 'harness.event'
    `;
    return row?.seq ?? after;
  });

  const turnsOf = (logId: string) =>
    sql<TurnRow>`
      SELECT turn_id, operation_id, operations, input_id, first_seq, last_seq, started_at, ended_at,
             status, model, prompt_tokens, completion_tokens, total_tokens
      FROM thread_turns WHERE log_id = ${logId} ORDER BY first_seq
    `;

  return { project, windowOf, range, carried, lastEventSeq, turnsOf, cursorAt, seqOfCursor, positionOf };
};

export interface TurnRow {
  readonly turn_id: string;
  readonly operation_id: string;
  readonly operations: number;
  readonly input_id: string;
  readonly first_seq: number;
  readonly last_seq: number | null;
  readonly started_at: number | null;
  readonly ended_at: number | null;
  readonly status: string;
  readonly model: string | null;
  readonly prompt_tokens: number;
  readonly completion_tokens: number;
  readonly total_tokens: number;
}
