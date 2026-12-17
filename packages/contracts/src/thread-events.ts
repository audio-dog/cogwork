// PROTOTYPE of wayfinder ticket #1728: the wire shapes of the thread stream (SS-50 to SS-56).

import * as Schema from "effect/Schema";

import { TrimmedNonEmptyString } from "./base-schemas";

export const ThreadId = TrimmedNonEmptyString.pipe(Schema.brand("ThreadId"));
export type ThreadId = typeof ThreadId.Type;

/**
 * The position of a thread event in the log. A client keeps a cursor and gives it back. It does not
 * read a cursor, and it does not compare two cursors: `@tanstack/ai-harness` says that a cursor is
 * opaque.
 */
export const ThreadCursor = TrimmedNonEmptyString.pipe(Schema.brand("ThreadCursor"));
export type ThreadCursor = typeof ThreadCursor.Type;

/**
 * One chunk of `@tanstack/ai`, as the host of `@tanstack/ai-harness` wrote it into the log. The
 * wire checks only `type`. The fold in `thread-fold.ts` reads the other fields.
 */
export const ThreadChunk = Schema.StructWithRest(Schema.Struct({ type: Schema.String }), [
  Schema.Record(Schema.String, Schema.Unknown),
]);
export type ThreadChunk = typeof ThreadChunk.Type;

export const ThreadEvent = Schema.Struct({
  cursor: ThreadCursor,
  /** The thread, or a child thread of its tree. */
  threadId: ThreadId,
  /** The operation of the package that made the event, or `session` for an event between turns. */
  operationId: Schema.String,
  chunk: ThreadChunk,
});
export type ThreadEvent = typeof ThreadEvent.Type;

/** SS-56: the state of a thread that is not an event. It comes as one value each time it changes. */
export const ThreadState = Schema.Struct({
  status: Schema.Literals(["idle", "running", "requires_action"]),
  /** The requests that a host holds now, so an answer can reach the agent (SS-45). */
  answerableRequests: Schema.Array(Schema.String),
});
export type ThreadState = typeof ThreadState.Type;

export const ThreadFollowStart = Schema.TaggedUnion({
  /** A client that has a cursor continues after it: after a daemon restart, or after a lost socket. */
  After: { cursor: ThreadCursor },
  /** A client with no state opens the thread: a new window, or a window that a person reloaded. */
  LastTurns: { turns: Schema.Int.check(Schema.isGreaterThan(0)) },
});
export type ThreadFollowStart = typeof ThreadFollowStart.Type;

export const ThreadFollowItem = Schema.TaggedUnion({
  /**
   * The first item. `after` is the position before the first event that follows, and the `before`
   * of a read of earlier turns.
   */
  Start: { after: ThreadCursor, hasEarlier: Schema.Boolean },
  /**
   * An event that is before `after` and that the events after it need: the `harness.input.accepted`
   * of an input that a later turn applied. A client folds it, and it does not continue from its cursor.
   */
  Carried: { event: ThreadEvent },
  Event: { event: ThreadEvent },
  State: { state: ThreadState },
  /** Each event that the log had when the call started is given. The events after this one are live. */
  HistoryEnd: {},
  /** The events after the cursor of the client are gone. The client drops its state and opens the thread again. */
  Gap: { reason: Schema.Literals(["truncated", "evicted"]) },
});
export type ThreadFollowItem = typeof ThreadFollowItem.Type;

/** TL-2: a closed range of earlier turns. Its events come before the events that the client has. */
export const ThreadEarlierTurns = Schema.Struct({
  carried: Schema.Array(ThreadEvent),
  events: Schema.Array(ThreadEvent),
  /** The `before` of the next read. */
  after: ThreadCursor,
  hasEarlier: Schema.Boolean,
});
export type ThreadEarlierTurns = typeof ThreadEarlierTurns.Type;

export const ThreadSummary = Schema.Struct({
  threadId: ThreadId,
  harness: Schema.String,
  title: Schema.optional(Schema.String),
  pinned: Schema.Boolean,
  archived: Schema.Boolean,
  createdAt: Schema.Finite,
  updatedAt: Schema.Finite,
  turns: Schema.Finite,
  totalTokens: Schema.Finite,
  status: ThreadState.fields.status,
  /** The facts of Cogwork in the thread index entry of the package: the Project, the lineage. */
  metadata: Schema.Record(Schema.String, Schema.Unknown),
});
export type ThreadSummary = typeof ThreadSummary.Type;

export const ThreadListItem = Schema.TaggedUnion({
  Snapshot: { threads: Schema.Array(ThreadSummary) },
  Changed: { thread: ThreadSummary },
  Removed: { threadId: ThreadId },
});
export type ThreadListItem = typeof ThreadListItem.Type;

export class ThreadFailure extends Schema.TaggedError<ThreadFailure, { readonly brand: unique symbol }>()(
  "ThreadFailure",
  {
    reason: Schema.Literals(["host", "not-answerable", "store"]),
    threadId: ThreadId,
    message: Schema.String,
  },
) {}

export const ThreadMessageDelivery = Schema.Literals(["prompt", "steer"]);
export type ThreadMessageDelivery = typeof ThreadMessageDelivery.Type;

/** An attachment that `PutThreadMedia` stored. The message holds this reference and no bytes. */
export const ThreadMediaRef = Schema.Struct({
  id: TrimmedNonEmptyString,
  kind: Schema.String,
  mimeType: Schema.String,
  name: Schema.optional(Schema.String),
});
export type ThreadMediaRef = typeof ThreadMediaRef.Type;

export const ThreadInputReceipt = Schema.Struct({ inputId: Schema.String, status: Schema.String });
export type ThreadInputReceipt = typeof ThreadInputReceipt.Type;
