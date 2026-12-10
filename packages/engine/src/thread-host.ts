import {
  type AnyHarness,
  type ChatTurnResult,
  createHarnessHost,
  type Operation,
} from "@tanstack/ai-harness";
import { defineAIPersistence, type LogStore, type SessionIndexStore } from "@tanstack/ai-persistence";
import * as Context from "effect/Context";
import * as Data from "effect/Data";
import type * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";

import { messageOf } from "./control-store-rows";
import { ThreadIndexStore } from "./thread-index-store";
import { ThreadLogStore } from "./thread-log-store";

export class ThreadHostError extends Schema.TaggedError<ThreadHostError, { readonly brand: unique symbol }>()(
  "ThreadHostError",
  {
    reason: Schema.Literals(["open", "turn"]),
    message: Schema.String,
  },
) {}

export interface ThreadTurnRequest {
  readonly threadId: string;
  readonly inputId: string;
  readonly message: string;
  readonly deadline: Duration.Input;
}

class CleanupFailure extends Data.TaggedError("CleanupFailure")<{ readonly message: string }> {}

type Host = ReturnType<typeof createHarnessHost>;
type Session = Awaited<ReturnType<Host["open"]>>;

const openDeadline = "30 seconds";
const cleanupDeadline = "10 seconds";

const hostError = (reason: ThreadHostError["reason"]) => (cause: unknown) =>
  new ThreadHostError({ reason, message: messageOf(cause) });

const cleanup = <A>(step: string, run: () => Promise<A>) =>
  Effect.tryPromise({ try: run, catch: (cause) => new CleanupFailure({ message: messageOf(cause) }) }).pipe(
    Effect.timeout(cleanupDeadline),
    Effect.catch((error) => Effect.logWarning(`thread host did not ${step}`, { error: error.message })),
  );

const openHost = (log: LogStore, sessions: SessionIndexStore) =>
  Effect.try({
    try: () => createHarnessHost({ persistence: defineAIPersistence({ stores: { log, sessions } }) }),
    catch: hostError("open"),
  });

const closeHost = (host: Host) => cleanup("close", () => host.close({ recoverable: true }));

const openSession = (host: Host, harness: AnyHarness, threadId: string) =>
  Effect.tryPromise({ try: () => host.open(harness, { threadId }), catch: hostError("open") }).pipe(
    Effect.timeoutOrElse({
      duration: openDeadline,
      orElse: () =>
        Effect.fail(new ThreadHostError({ reason: "open", message: `no session after ${openDeadline}` })),
    }),
  );

const closeSession = (session: Session) => cleanup("release the session", () => session.close());

const awaitTurn = (turn: Operation<ChatTurnResult>, deadline: Duration.Input) =>
  Effect.tryPromise({ try: () => Promise.resolve(turn), catch: hostError("turn") }).pipe(
    Effect.onInterrupt(() => cleanup("cancel the turn", () => turn.cancel("interrupted"))),
    Effect.timeoutOrElse({
      duration: deadline,
      orElse: () =>
        Effect.fail(new ThreadHostError({ reason: "turn", message: "the turn passed its deadline" })),
    }),
  );

export const make = Effect.gen(function* () {
  const log = yield* ThreadLogStore;
  const sessions = yield* ThreadIndexStore;
  const host = yield* Effect.acquireRelease(openHost(log, sessions), closeHost);

  const runTurn = (harness: AnyHarness, request: ThreadTurnRequest) =>
    Effect.acquireUseRelease(
      openSession(host, harness, request.threadId),
      (session) => awaitTurn(session.send(request.message, { inputId: request.inputId }), request.deadline),
      closeSession,
    ).pipe(Effect.withSpan("ThreadHost.runTurn"));

  return { runTurn };
});

export class ThreadHost extends Context.Service<ThreadHost, Effect.Success<typeof make>>()(
  "@cogwork/engine/thread-host/ThreadHost",
) {}

export const layer = Layer.effect(ThreadHost, make);
