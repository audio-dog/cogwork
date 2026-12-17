import {
  foldThreadEvents,
  type ThreadEvents,
  type ThreadFailure,
  ThreadFollowItem,
  ThreadFollowStart,
  ThreadId,
  type ThreadTimeline,
  withEarlierTurns,
} from "@cogwork/contracts";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Stream from "effect/Stream";

import { temporaryStore } from "./control-store-fixtures";
import * as ThreadStream from "./thread-stream";
import { fromStart, heldEvents, isSettled, onNewDaemon, scriptedModel } from "./thread-stream-fixtures";

const parent = ThreadId.make("parent-thread");
const fork = ThreadId.make("fork-thread");

const turnOn = Effect.fn("test.turnOn")(function* (threadId: ThreadId, inputId: string, text: string) {
  const stream = yield* ThreadStream.ThreadStream;
  yield* stream.send(threadId, { inputId, text, delivery: "prompt", media: [] });
  return yield* stream
    .follow(threadId, fromStart)
    .pipe(Stream.takeUntil(isSettled(inputId)), Stream.runCollect, Effect.map(heldEvents));
});

const opened = (threadId: ThreadId) =>
  Effect.flatMap(ThreadStream.ThreadStream, (stream) =>
    stream
      .follow(threadId, ThreadFollowStart.cases.LastTurns.make({ turns: 10 }))
      .pipe(Stream.takeUntil(ThreadFollowItem.guards.HistoryEnd), Stream.runCollect, Effect.map(heldEvents)),
  );

const withEachEarlierTurn = Effect.fn("test.withEachEarlierTurn")(function* (
  threadId: ThreadId,
  held: ThreadEvents,
): Effect.fn.Return<ThreadEvents, ThreadFailure, ThreadStream.ThreadStream> {
  const { after } = held;
  if (!held.hasEarlier || after === null) return held;
  const stream = yield* ThreadStream.ThreadStream;
  const earlier = yield* stream.readEarlier(threadId, after, 1);
  return yield* withEachEarlierTurn(threadId, withEarlierTurns(held, earlier));
});

const forkAfterTheSecondTurn = Effect.fn("test.forkAfterTheSecondTurn")(function* () {
  const stream = yield* ThreadStream.ThreadStream;
  yield* turnOn(parent, "pa-1", "first");
  const atTheFork = yield* turnOn(parent, "pa-2", "second tool");
  yield* turnOn(parent, "pa-3", "third");
  const forkPoint = atTheFork.events.at(-1)?.cursor;
  if (forkPoint === undefined) return yield* Effect.die("the parent has no event");
  yield* stream.start(fork, { title: "The fork", forkOf: { threadId: parent, at: forkPoint } });
  yield* turnOn(fork, "fo-1", "the question of the fork");
  const own = yield* opened(fork);
  return { atTheFork, own, complete: yield* withEachEarlierTurn(fork, own) };
});

const texts = ({ messages }: ThreadTimeline) =>
  messages.map(({ role, parts }) => [
    role,
    ...parts.map((part) => (part.type === "text" ? part.content : part.type)),
  ]);

describe("ThreadStream fork", { timeout: 60_000 }, () => {
  it.live("gives a fork the turns of its parent to the fork point, and then its own turns", () =>
    Effect.gen(function* () {
      const { storePath } = yield* temporaryStore();
      const { atTheFork, own, complete } = yield* onNewDaemon(
        storePath,
        scriptedModel(),
        forkAfterTheSecondTurn(),
      );

      assert.isTrue(own.hasEarlier);
      assert.deepStrictEqual(texts(foldThreadEvents(own)), [
        ["user", "the question of the fork"],
        ["assistant", "reply to the question of the fork"],
      ]);
      assert.isFalse(complete.hasEarlier);
      assert.deepStrictEqual(texts(foldThreadEvents(complete)), [
        ...texts(foldThreadEvents(atTheFork)),
        ...texts(foldThreadEvents(own)),
      ]);
      assert.deepStrictEqual(
        complete.events.map(({ threadId }) => threadId).filter((id, index, ids) => ids.indexOf(id) === index),
        [parent, fork],
      );
    }).pipe(Effect.provide(NodeServices.layer)),
  );
});
