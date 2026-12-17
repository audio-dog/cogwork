// PROTOTYPE of wayfinder ticket #1728: the thread stream of the daemon (SS-50 to SS-56). It owns one
// host of `@tanstack/ai-harness` on the Thread store, and it gives the three read calls and the
// commands of a thread. Wayfinder ticket #1698 decides the owner of a Harness process, so the
// session of a thread stays open in this service until the daemon stops.

import {
  cogworkThreadFacts,
  cogworkThreadPlugin,
  ThreadCursor,
  type ThreadEarlierTurns,
  ThreadEvent,
  ThreadFollowItem,
  ThreadFollowStart,
  ThreadId,
  type ThreadInputReceipt,
  ThreadMediaRef,
  type ThreadMessageDelivery,
  type ThreadOrigin,
  type ThreadRequestAnswer,
  ThreadState,
} from "@cogwork/contracts";
import {
  type AnyHarness,
  createHarnessHost,
  createPluginEvent,
  definePlugin,
  logIdOf,
  type PluginSetupContext,
} from "@tanstack/ai-harness";
import { mediaPart } from "@tanstack/ai-harness/client";
import {
  defineAIPersistence,
  type LogStore,
  memoryPersistence,
  type SessionIndexStore,
} from "@tanstack/ai-persistence";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as FiberSet from "effect/FiberSet";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Schedule from "effect/Schedule";
import * as Schema from "effect/Schema";
import * as SqlClient from "effect/sql/SqlClient";
import * as Stream from "effect/Stream";

import { bounded, failed, isThreadFailure, noThread, untilAborted } from "./thread-host-boundary";
import { ThreadIndexStore } from "./thread-index-store";
import { watchThreadList } from "./thread-list";
import { ThreadLogStore } from "./thread-log-store";
import { turnProjection, type TurnWindow } from "./thread-turn-projector";

type Host = ReturnType<typeof createHarnessHost>;
type Session = Awaited<ReturnType<Host["open"]>>;
type ObservedThread = Awaited<ReturnType<Host["observe"]>>;
type FeedEntry = ObservedThread["events"] extends (
  ...args: ReadonlyArray<never>
) => AsyncIterable<infer Entry>
  ? Entry
  : never;
type ThreadPlugin = ReturnType<typeof definePlugin>;
type PluginEmit = PluginSetupContext["emit"];

/**
 * The Harness that the threads of this daemon run. The host application gives it: it makes the
 * definition of `@tanstack/ai-harness` with the plugin of Cogwork in its plugin list.
 */
export class ThreadHarness extends Context.Service<
  ThreadHarness,
  { readonly define: (plugin: ThreadPlugin) => AnyHarness }
>()("@cogwork/engine/thread-stream/ThreadHarness") {}

export interface ThreadMessage {
  readonly inputId: string;
  readonly text: string;
  readonly delivery: ThreadMessageDelivery;
  readonly media: ReadonlyArray<ThreadMediaRef>;
}

export interface ThreadMediaUpload {
  readonly name: string;
  readonly mimeType: string;
  readonly bytes: Uint8Array;
}

const closeDeadline = "10 seconds";

/**
 * A killed daemon cannot release a log. The next daemon takes the log when this time is over, and
 * the Data folder lock permits only one daemon, so the time can be short.
 */
const ownership = { expiresAfterMs: 6000, renewEveryMs: 2000 };
const resumeStoppedTurnsEach = "2 seconds";

const decodeThreadEvent = Schema.decodeUnknownEffect(ThreadEvent);
const decodeMediaRef = Schema.decodeUnknownEffect(ThreadMediaRef);

const SessionState = Schema.Struct({
  status: ThreadState.fields.status,
  pendingWaits: Schema.optional(Schema.Array(Schema.Struct({ waitId: Schema.String }))),
});
const decodeSessionState = Schema.decodeUnknownEffect(SessionState);

/** SS-40: the Thread lineage of a fork, in the `metadata` of its index entry. */
const ForkEntry = Schema.Struct({
  metadata: Schema.Struct({
    cogwork: Schema.Struct({ forkOf: Schema.Struct({ threadId: ThreadId, at: ThreadCursor }) }),
  }),
});
const decodeFork = Schema.decodeUnknownOption(ForkEntry);

const GapChunk = Schema.Struct({
  type: Schema.tag("CUSTOM"),
  name: Schema.tag("harness.gap"),
  value: Schema.Struct({ reason: Schema.Literals(["truncated", "evicted"]) }),
});
const decodeGap = Schema.decodeUnknownOption(GapChunk);

/** The `harness.*` events after which the state of a thread can be different. */
const StateChange = Schema.Struct({
  type: Schema.tag("CUSTOM"),
  name: Schema.Literals([
    "harness.operation.started",
    "harness.operation.finished",
    "harness.operation.resumed",
    "harness.wait.opened",
    "harness.wait.settled",
  ]),
});
const changesState = Schema.is(StateChange);

/**
 * The build keeps the bytes of an attachment in a file (SS-21). This prototype keeps them in the
 * memory of the daemon, so an attachment does not stay after a daemon stop.
 */
const threadStores = (log: LogStore, sessions: SessionIndexStore) => {
  const { artifacts, blobs } = memoryPersistence().stores;
  return { artifacts, blobs, log, sessions };
};

const sendOptionsByDelivery = { prompt: {}, steer: { mode: "steer" } } as const;

const openHost = (log: LogStore, sessions: SessionIndexStore) =>
  Effect.try({
    try: () =>
      createHarnessHost({
        persistence: defineAIPersistence({ stores: threadStores(log, sessions) }),
        ownership,
      }),
    catch: failed("host", noThread),
  });

const closeHost = (host: Host) =>
  Effect.tryPromise({ try: () => host.close({ recoverable: true }), catch: failed("host", noThread) }).pipe(
    Effect.timeout(closeDeadline),
    Effect.catch((error) =>
      Effect.logWarning("thread stream did not close its host", { error: error.message }),
    ),
  );

export const make = Effect.gen(function* () {
  const log = yield* ThreadLogStore;
  const index = yield* ThreadIndexStore;
  const sql = yield* SqlClient.SqlClient;
  const { define } = yield* ThreadHarness;
  const turns = turnProjection(sql);
  const emitters = new Map<string, PluginEmit>();
  const sessions = new Map<string, Promise<Session>>();
  const harness = define(
    definePlugin({
      name: cogworkThreadPlugin,
      setup: (context) => {
        emitters.set(context.session.threadId, context.emit);
      },
    }),
  );
  const host = yield* Effect.acquireRelease(openHost(log, index), closeHost);
  const runningTurns = yield* FiberSet.make();

  const openSession = (threadId: ThreadId) => {
    const open = sessions.get(threadId) ?? host.open(harness, { threadId });
    sessions.set(threadId, open);
    return open;
  };

  const forgetSession = (threadId: ThreadId) =>
    Effect.sync(() => {
      sessions.delete(threadId);
    });

  const sessionOf = (threadId: ThreadId) =>
    bounded("host", threadId, "open the session", () => openSession(threadId)).pipe(
      Effect.tapError(() => forgetSession(threadId)),
    );

  const observe = (threadId: ThreadId) =>
    bounded("host", threadId, "observe the thread", () => host.observe(harness, { threadId }));

  const emitFact = <Value>(threadId: ThreadId, name: string, value: Value) =>
    Effect.sync(() => {
      emitters.get(threadId)?.(createPluginEvent<Value>(name), value);
    });

  const stateOf = Effect.fn("ThreadStream.stateOf")(function* (threadId: ThreadId, view: ObservedThread) {
    const snapshot = yield* bounded("host", threadId, "read the state", () => view.snapshot());
    const { status, pendingWaits = [] } = yield* decodeSessionState(snapshot);
    const answerable = sessions.has(threadId) ? pendingWaits.map(({ waitId }) => waitId) : [];
    return ThreadFollowItem.cases.State.make({ state: { status, answerableRequests: answerable } });
  });

  const itemsOf = Effect.fn("ThreadStream.itemsOf")(function* (
    threadId: ThreadId,
    view: ObservedThread,
    historyEnd: number,
    entry: FeedEntry,
  ) {
    const gap = decodeGap(entry.event);
    if (Option.isSome(gap)) {
      return Array.of<ThreadFollowItem>(ThreadFollowItem.cases.Gap.make({ reason: gap.value.value.reason }));
    }
    const event = yield* decodeThreadEvent({
      cursor: entry.cursor,
      threadId: entry.threadId,
      operationId: entry.operationId,
      chunk: entry.event,
    });
    const seq = yield* turns.seqOfCursor(entry.cursor);
    const state = changesState(entry.event) ? [yield* stateOf(threadId, view)] : [];
    const end = seq === historyEnd ? [ThreadFollowItem.cases.HistoryEnd.make({})] : [];
    return Array.of<ThreadFollowItem>(ThreadFollowItem.cases.Event.make({ event }), ...state, ...end);
  });

  const forkOf = (threadId: ThreadId) =>
    bounded("store", threadId, "read the thread record", () => index.get({ threadId })).pipe(
      Effect.map((entry) => Option.map(decodeFork(entry), ({ metadata }) => metadata.cogwork.forkOf)),
    );

  /**
   * Where a read of earlier turns continues. When the log of `threadId` has no earlier turn and the
   * thread is a fork, it continues in the log of the parent, at the fork point (SS-51).
   */
  const earlierOf = Effect.fn("ThreadStream.earlierOf")(function* (
    threadId: ThreadId,
    window: TurnWindow,
    inParent: ThreadId | null,
  ) {
    const fork = window.hasEarlier ? Option.none() : yield* forkOf(threadId);
    if (Option.isNone(fork)) {
      return { after: turns.cursorAt(window.after, inParent), hasEarlier: window.hasEarlier };
    }
    const forkPoint = yield* turns.seqOfCursor(fork.value.at);
    return { after: turns.cursorAt(forkPoint, fork.value.threadId), hasEarlier: true };
  });

  const windowStart = Effect.fn("ThreadStream.windowStart")(function* (
    threadId: ThreadId,
    lastTurns: number,
  ) {
    const logId = logIdOf({ logId: threadId });
    const window = yield* turns.windowOf(logId, lastTurns, null);
    const carried = yield* turns.carried(logId, threadId, window.after, null);
    return {
      after: window.after,
      head: [
        ThreadFollowItem.cases.Start.make(yield* earlierOf(threadId, window, null)),
        ...carried.map((event) => ThreadFollowItem.cases.Carried.make({ event })),
      ],
    };
  });

  const followItems = Effect.fn("ThreadStream.follow")(function* (
    threadId: ThreadId,
    start: ThreadFollowStart,
  ) {
    const opening = yield* ThreadFollowStart.match(start, {
      After: ({ cursor }) =>
        Effect.map(turns.seqOfCursor(cursor), (after) => ({ after, head: Array.of<ThreadFollowItem>() })),
      LastTurns: ({ turns: lastTurns }) => windowStart(threadId, lastTurns),
    });
    const historyEnd = yield* turns.lastEventSeq(logIdOf({ logId: threadId }), opening.after);
    const view = yield* observe(threadId);
    const state = yield* stateOf(threadId, view);
    const end = historyEnd === opening.after ? [ThreadFollowItem.cases.HistoryEnd.make({})] : [];
    return untilAborted((signal) => view.events({ from: `${opening.after}`, signal }), threadId).pipe(
      Stream.mapEffect((entry) => itemsOf(threadId, view, historyEnd, entry)),
      Stream.flatMap((items) => Stream.fromIterable(items)),
      Stream.takeUntil(ThreadFollowItem.guards.Gap),
      Stream.prepend([...opening.head, state, ...end]),
    );
  });

  /** SS-51: the events of one thread, from a cursor or for the last turns, then each new event. */
  const follow = (threadId: ThreadId, start: ThreadFollowStart) =>
    Stream.unwrap(followItems(threadId, start)).pipe(
      Stream.mapError((error) => (isThreadFailure(error) ? error : failed("store", threadId)(error))),
    );

  /** SS-51, TL-2: the closed range of the `turns` turns before `before`. */
  const readEarlier = Effect.fn("ThreadStream.readEarlier")(
    function* (threadId: ThreadId, before: ThreadCursor, earlierTurns: number) {
      const { seq: through, parent } = yield* turns.positionOf(before);
      const source = Option.getOrElse(parent, () => threadId);
      const inParent = Option.getOrNull(parent);
      const logId = logIdOf({ logId: source });
      const window = yield* turns.windowOf(logId, earlierTurns, through);
      return {
        carried: yield* turns.carried(logId, source, window.after, through, inParent),
        events: yield* turns.range(logId, source, window.after, through, inParent),
        ...(yield* earlierOf(source, window, inParent)),
      } satisfies ThreadEarlierTurns;
    },
    (effect, threadId) => Effect.mapError(effect, failed("store", threadId)),
  );

  /** SS-51: the list of threads. A snapshot, then each row that changes. */
  const watchThreads = () => watchThreadList(host, index);

  const settle = (threadId: ThreadId, turn: PromiseLike<unknown>) =>
    Effect.tryPromise({ try: () => Promise.resolve(turn), catch: failed("host", threadId) }).pipe(
      Effect.catch((error) =>
        Effect.logInfo("thread turn did not complete", { threadId, error: error.message }),
      ),
    );

  /** SS-40: a new thread, with its title and the facts of Cogwork in the `metadata` of its index entry. */
  const start = Effect.fn("ThreadStream.start")(function* (threadId: ThreadId, origin: ThreadOrigin) {
    yield* sessionOf(threadId);
    const { title, ...cogwork } = origin;
    yield* bounded("host", threadId, "write the thread record", () =>
      host.sessions.update({
        harness,
        threadId,
        update: (entry) => ({ title, metadata: { ...entry.metadata, cogwork } }),
      }),
    );
  });

  const send = Effect.fn("ThreadStream.send")(function* (threadId: ThreadId, message: ThreadMessage) {
    const session = yield* sessionOf(threadId);
    const media = yield* Effect.forEach(
      message.media,
      ({ id }) => bounded("host", threadId, "read the attachment", () => session.getMedia({ id })),
      { concurrency: 1 },
    );
    const parts = media.flatMap((record) => (record === null ? [] : [mediaPart(record)]));
    const content =
      parts.length === 0 ? message.text : [{ type: "text" as const, content: message.text }, ...parts];
    const turn = session.send(content, {
      inputId: message.inputId,
      ...sendOptionsByDelivery[message.delivery],
    });
    yield* FiberSet.run(runningTurns, settle(threadId, turn));
    const receipt = yield* bounded("host", threadId, "send the message", () => turn.receipt);
    return { inputId: receipt.inputId, status: receipt.status } satisfies ThreadInputReceipt;
  });

  const answer = Effect.fn("ThreadStream.answer")(function* (
    threadId: ThreadId,
    waitId: string,
    value: ThreadRequestAnswer,
  ) {
    const session = yield* sessionOf(threadId);
    yield* emitFact(threadId, cogworkThreadFacts.requestAnswered, { waitId, answer: value });
    yield* bounded("not-answerable", threadId, "answer the request", () =>
      session.answer({ questionId: waitId, value }),
    );
  });

  const stop = Effect.fn("ThreadStream.stop")(function* (threadId: ThreadId) {
    const session = yield* sessionOf(threadId);
    yield* bounded("host", threadId, "stop the turn", () => session.cancel());
  });

  const changeModel = Effect.fn("ThreadStream.changeModel")(function* (threadId: ThreadId, to: string) {
    yield* sessionOf(threadId);
    yield* emitFact(threadId, cogworkThreadFacts.modelSwitch, { to });
  });

  const putMedia = Effect.fn("ThreadStream.putMedia")(function* (
    threadId: ThreadId,
    upload: ThreadMediaUpload,
  ) {
    const session = yield* sessionOf(threadId);
    const record = yield* bounded("host", threadId, "store the attachment", () =>
      session.putMedia({ body: new Uint8Array(upload.bytes), mimeType: upload.mimeType, name: upload.name }),
    );
    return yield* Effect.mapError(decodeMediaRef(record), failed("store", threadId));
  });

  const readMedia = Effect.fn("ThreadStream.readMedia")(function* (threadId: ThreadId, id: string) {
    const view = yield* observe(threadId);
    return yield* bounded("host", threadId, "read the attachment", () => view.loadMedia({ id }));
  });

  /** SS-30: the rows of the turns of one thread. */
  const turnsOf = (threadId: ThreadId) =>
    Effect.mapError(turns.turnsOf(logIdOf({ logId: threadId })), failed("store", threadId));

  /**
   * A turn that runs again can ask the person. The answer goes through the session of the thread,
   * so this service opens the session of each thread that the host continued.
   */
  const holdResumed = (threads: ReadonlyArray<ThreadId>) =>
    Effect.forEach(threads, (threadId) => sessionOf(threadId).pipe(Effect.ignore), {
      concurrency: 1,
      discard: true,
    }).pipe(
      Effect.tap(() => Effect.logInfo("thread stream resumed the turns that a daemon stop cut", { threads })),
    );

  yield* bounded("host", noThread, "resume the stopped turns", () =>
    host.resumePending({ harnesses: [harness] }),
  ).pipe(
    Effect.matchEffect({
      onFailure: (error) => Effect.logWarning("thread stream did not resume the stopped turns", { error }),
      onSuccess: (threads) =>
        threads.length === 0
          ? Effect.void
          : holdResumed(threads.map(({ threadId }) => ThreadId.make(threadId))),
    }),
    Effect.repeat(Schedule.spaced(resumeStoppedTurnsEach)),
    Effect.forkScoped,
  );

  return {
    follow,
    readEarlier,
    watchThreads,
    start,
    send,
    answer,
    stop,
    changeModel,
    putMedia,
    readMedia,
    turnsOf,
  };
});

export class ThreadStream extends Context.Service<ThreadStream, Effect.Success<typeof make>>()(
  "@cogwork/engine/thread-stream/ThreadStream",
) {}

export const layer = Layer.effect(ThreadStream, make);
