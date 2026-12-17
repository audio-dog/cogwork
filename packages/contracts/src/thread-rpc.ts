// PROTOTYPE of wayfinder ticket #1728: the calls of a thread on the RPC contract (SS-51). Three
// calls read a thread: `WatchThreads`, `FollowThread` and `ReadEarlierThreadTurns`.

import * as Rpc from "effect/rpc/Rpc";
import * as Schema from "effect/Schema";

import { TrimmedNonEmptyString } from "./base-schemas";
import {
  ThreadCursor,
  ThreadEarlierTurns,
  ThreadFailure,
  ThreadFollowItem,
  ThreadFollowStart,
  ThreadId,
  ThreadInputReceipt,
  ThreadListItem,
  ThreadMediaRef,
  ThreadMessageDelivery,
} from "./thread-events";
import { ThreadRequestAnswer } from "./thread-fold-events";

const turnCount = Schema.Int.check(Schema.isGreaterThan(0));

export const WatchThreads = Rpc.make("WatchThreads", {
  success: ThreadListItem,
  error: ThreadFailure,
  stream: true,
});

export const FollowThread = Rpc.make("FollowThread", {
  payload: { threadId: ThreadId, start: ThreadFollowStart },
  success: ThreadFollowItem,
  error: ThreadFailure,
  stream: true,
});

export const ReadEarlierThreadTurns = Rpc.make("ReadEarlierThreadTurns", {
  payload: { threadId: ThreadId, before: ThreadCursor, turns: turnCount },
  success: ThreadEarlierTurns,
  error: ThreadFailure,
});

export const ThreadMedia = Schema.Struct({ bytes: Schema.Uint8ArrayFromBase64 });
export type ThreadMedia = typeof ThreadMedia.Type;

export const ReadThreadMedia = Rpc.make("ReadThreadMedia", {
  payload: { threadId: ThreadId, id: TrimmedNonEmptyString },
  success: ThreadMedia,
  error: ThreadFailure,
});

/** The facts of Cogwork that a new thread gets in the `metadata` of its index entry (SS-40). */
export const ThreadOrigin = Schema.Struct({
  title: TrimmedNonEmptyString,
  project: Schema.optional(TrimmedNonEmptyString),
  /** The Thread lineage of a fork: its parent, and the position in the log of the parent. */
  forkOf: Schema.optional(Schema.Struct({ threadId: ThreadId, at: ThreadCursor })),
});
export type ThreadOrigin = typeof ThreadOrigin.Type;

export const StartThread = Rpc.make("StartThread", {
  payload: { threadId: ThreadId, origin: ThreadOrigin },
  error: ThreadFailure,
});

export const SendThreadMessage = Rpc.make("SendThreadMessage", {
  payload: {
    threadId: ThreadId,
    inputId: TrimmedNonEmptyString,
    text: Schema.String,
    delivery: ThreadMessageDelivery,
    media: Schema.Array(ThreadMediaRef),
  },
  success: ThreadInputReceipt,
  error: ThreadFailure,
});

export const AnswerThreadRequest = Rpc.make("AnswerThreadRequest", {
  payload: { threadId: ThreadId, waitId: TrimmedNonEmptyString, answer: ThreadRequestAnswer },
  error: ThreadFailure,
});

export const StopThreadTurn = Rpc.make("StopThreadTurn", {
  payload: { threadId: ThreadId },
  error: ThreadFailure,
});

export const ChangeThreadModel = Rpc.make("ChangeThreadModel", {
  payload: { threadId: ThreadId, to: TrimmedNonEmptyString },
  error: ThreadFailure,
});

export const PutThreadMedia = Rpc.make("PutThreadMedia", {
  payload: {
    threadId: ThreadId,
    name: TrimmedNonEmptyString,
    mimeType: TrimmedNonEmptyString,
    bytes: Schema.Uint8ArrayFromBase64,
  },
  success: ThreadMediaRef,
  error: ThreadFailure,
});

export const threadQueries = [WatchThreads, FollowThread, ReadEarlierThreadTurns, ReadThreadMedia] as const;

export const threadCommands = [
  StartThread,
  SendThreadMessage,
  AnswerThreadRequest,
  StopThreadTurn,
  ChangeThreadModel,
  PutThreadMedia,
] as const;
