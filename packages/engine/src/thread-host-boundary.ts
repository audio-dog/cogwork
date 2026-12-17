// PROTOTYPE of wayfinder ticket #1728: the bounds of a call into the host of `@tanstack/ai-harness`.

import { ThreadFailure, ThreadId } from "@cogwork/contracts";
import * as Effect from "effect/Effect";
import * as Stream from "effect/Stream";

import { messageOf } from "./control-store-rows";

const boundaryDeadline = "30 seconds";

export const failed = (reason: ThreadFailure["reason"], threadId: ThreadId) => (cause: unknown) =>
  new ThreadFailure({ reason, threadId, message: messageOf(cause) });

export const noThread = ThreadId.make("-");

export const bounded = <A>(
  reason: ThreadFailure["reason"],
  threadId: ThreadId,
  step: string,
  run: () => PromiseLike<A>,
) =>
  Effect.tryPromise({ try: run, catch: failed(reason, threadId) }).pipe(
    Effect.timeoutOrElse({
      duration: boundaryDeadline,
      orElse: () =>
        Effect.fail(
          new ThreadFailure({ reason, threadId, message: `${step}: no answer after ${boundaryDeadline}` }),
        ),
    }),
  );

const abortOnRelease = Effect.acquireRelease(
  Effect.sync(() => new AbortController()),
  (controller) => Effect.sync(() => controller.abort()),
);

/** The feed of the host as a Stream. The feed gets an abort signal when the consumer of the Stream stops. */
export const untilAborted = <Entry>(
  feed: (signal: AbortSignal) => AsyncIterable<Entry>,
  threadId: ThreadId,
) =>
  Stream.unwrap(
    abortOnRelease.pipe(
      Effect.map((controller) => Stream.fromAsyncIterable(feed(controller.signal), failed("host", threadId))),
    ),
  );
