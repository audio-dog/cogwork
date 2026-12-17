// PROTOTYPE of wayfinder ticket #1728

import { ThreadFollowItem, type ThreadId } from "@cogwork/contracts";
import { useAtomValue } from "@effect/atom-react";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import * as Atom from "effect/reactivity/Atom";
import * as Schedule from "effect/Schedule";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";

import type { Thread } from "../components/layout-prototype-data";
import {
  earlierTurnsPerRead,
  followItems,
  followStartOf,
  noThreadFollow,
  withEarlier,
} from "../components/layout-prototype-thread-follow";
import { daemonThreads, noThreadSummaries, withListItem } from "../components/layout-prototype-thread-list";
import { withStoredImageUrls } from "../components/layout-prototype-thread-view";
import { DaemonAtomRpc } from "../daemon/atoms";
import { useNow } from "../features/use-now";

const reconnectDelays = Schedule.min([Schedule.exponential("250 millis", 2), Schedule.spaced("5 seconds")]);

const callAgainDelay = Schedule.spaced("500 millis");

const calledAgainWhenItEnds = <A, E, R>(stream: Stream.Stream<A, E, R>) =>
  stream.pipe(Stream.retry(reconnectDelays), Stream.repeat(callAgainDelay));

const threadSummariesAtom = DaemonAtomRpc.runtime.atom(
  Stream.unwrap(DaemonAtomRpc.pipe(Effect.map((client) => client("WatchThreads", undefined)))).pipe(
    calledAgainWhenItEnds,
    Stream.scan(() => noThreadSummaries, withListItem),
  ),
);

export const startedThreadsAtom = Atom.make<ReadonlyArray<Thread>>([]);

export function useDaemonThreads() {
  const summaries = AsyncResult.getOrElse(useAtomValue(threadSummariesAtom), () => noThreadSummaries);
  const started = useAtomValue(startedThreadsAtom);
  return daemonThreads(summaries, started, useNow(60_000));
}

export const useIsDaemonThread = (id: string) => useDaemonThreads().some((thread) => thread.id === id);

export const threadFollowAtom = Atom.family((_threadId: ThreadId) => Atom.make(noThreadFollow));

const followedItems = (threadId: ThreadId) =>
  Stream.unwrap(
    Effect.gen(function* () {
      const client = yield* DaemonAtomRpc;
      const follow = yield* Atom.get(threadFollowAtom(threadId));
      return client("FollowThread", { threadId, start: followStartOf(follow) });
    }),
  ).pipe(Stream.takeUntil(ThreadFollowItem.guards.Gap), calledAgainWhenItEnds);

const followThread = Effect.fn("ThreadStream.followThread")(function* (threadId: ThreadId) {
  const follow = threadFollowAtom(threadId);
  yield* Atom.mount(follow);
  yield* followedItems(threadId).pipe(
    Stream.runForEachArray((items) => Atom.update(follow, (current) => followItems(current, items))),
  );
});

export const threadFollowPumpAtom = Atom.family((threadId: ThreadId) =>
  DaemonAtomRpc.runtime.atom(followThread(threadId)),
);

const readEarlierTurns = Effect.fn("ThreadStream.readEarlierTurns")(function* (threadId: ThreadId) {
  const follow = threadFollowAtom(threadId);
  const { held } = yield* Atom.get(follow);
  const before = held.after;
  if (!held.hasEarlier || before === null) return;
  const client = yield* DaemonAtomRpc;
  const earlier = yield* client("ReadEarlierThreadTurns", { threadId, before, turns: earlierTurnsPerRead });
  yield* Atom.update(follow, (current) => withEarlier(current, before, earlier));
});

export const readEarlierTurnsAtom = Atom.family((threadId: ThreadId) =>
  DaemonAtomRpc.runtime.fn<void>()(() => readEarlierTurns(threadId)),
);

const encodeBase64 = Schema.encodeOption(Schema.Uint8ArrayFromBase64);

const storedImageAtom = Atom.family((threadId: ThreadId) =>
  Atom.family((id: string) =>
    Atom.map(DaemonAtomRpc.query("ReadThreadMedia", { threadId, id }), (media) =>
      Option.flatMap(AsyncResult.value(media), ({ bytes }) => encodeBase64(bytes)),
    ),
  ),
);

export const threadMessagesAtom = Atom.family((threadId: ThreadId) =>
  Atom.make((get) =>
    withStoredImageUrls(get(threadFollowAtom(threadId)).timeline.messages, (id) =>
      get(storedImageAtom(threadId)(id)),
    ),
  ),
);
