import { foldThreadEvents, makeThreadFold, ThreadFollowItem, ThreadFollowStart } from "@cogwork/contracts";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";

import { temporaryStore } from "./control-store-fixtures";
import * as ThreadStream from "./thread-stream";
import {
  followUntil,
  fromStart,
  heldEvents,
  isSettled,
  isTextOf,
  onNewDaemon,
  type ScriptedModel,
  scriptedModel,
  send,
  thread,
  turn,
  withEachEarlierTurn,
} from "./thread-stream-fixtures";

const slowSecond = "slow second";
const slowSixth = "slow sixth";

const firstDaemon = (model: ScriptedModel) =>
  Effect.gen(function* () {
    const stream = yield* ThreadStream.ThreadStream;
    yield* turn("in-1", "first tool fact");
    yield* send("in-2", slowSecond);
    yield* followUntil(fromStart, isTextOf("partial-2"));
    yield* send("in-3", "steer now", "steer");
    yield* send("in-4", "third");
    model.open(slowSecond);
    yield* followUntil(fromStart, isSettled("in-4"));
    yield* stream.changeModel(thread, "opus");
    yield* turn("in-5", "fail now");
    yield* send("in-6", slowSixth);
    yield* followUntil(fromStart, isTextOf("partial-6"));
  });

/** A thread with each kind of event, written by two daemons: the first one stops during the last turn. */
const recordedThread = Effect.fn("test.recordedThread")(function* () {
  const { storePath } = yield* temporaryStore();
  const model = scriptedModel();
  yield* onNewDaemon(storePath, model, firstDaemon(model));
  model.open(slowSixth);
  yield* onNewDaemon(storePath, model, followUntil(fromStart, isSettled("in-6")));
  return { storePath, model };
});

const historyOf = (start: ThreadFollowStart) =>
  Effect.map(followUntil(start, ThreadFollowItem.guards.HistoryEnd), heldEvents);

const continuedFromEachCursor = Effect.fn("test.continuedFromEachCursor")(function* () {
  const fromTheStart = yield* historyOf(fromStart);
  const continued = yield* Effect.forEach(
    fromTheStart.events,
    ({ cursor }) => historyOf(ThreadFollowStart.cases.After.make({ cursor })),
    { concurrency: 1 },
  );
  return { fromTheStart, continued };
});

const openedAtEachOfTheLastTurns = Effect.fn("test.openedAtEachOfTheLastTurns")(function* () {
  const stream = yield* ThreadStream.ThreadStream;
  const fromTheStart = yield* historyOf(fromStart);
  const opened = yield* Effect.forEach(
    [1, 2, 3, 4],
    (turns) => historyOf(ThreadFollowStart.cases.LastTurns.make({ turns })),
    { concurrency: 1 },
  );
  const complete = yield* Effect.forEach(opened, withEachEarlierTurn, { concurrency: 1 });
  return { fromTheStart, opened, complete, turns: yield* stream.turnsOf(thread) };
});

describe("ThreadStream", { timeout: 60_000 }, () => {
  it.live(
    "gives a client that continues from a cursor the timeline of a client that reads from the start",
    () =>
      Effect.gen(function* () {
        const { storePath, model } = yield* recordedThread();
        const { fromTheStart, continued } = yield* onNewDaemon(storePath, model, continuedFromEachCursor());
        const expected = foldThreadEvents(fromTheStart);

        assert.isAbove(fromTheStart.events.length, 80);
        continued.forEach((tail, cut) => {
          const fold = makeThreadFold();
          fromTheStart.carried.forEach(fold.carry);
          fromTheStart.events.slice(0, cut + 1).forEach(fold.apply);
          tail.events.forEach(fold.apply);
          assert.deepStrictEqual(fold.timeline(), expected, `the client continued after event ${cut}`);
        });
      }).pipe(Effect.provide(NodeServices.layer)),
  );

  it.live(
    "gives a client that opens the last turns the end of the timeline, and each earlier turn on request",
    () =>
      Effect.gen(function* () {
        const { storePath, model } = yield* recordedThread();
        const { fromTheStart, opened, complete } = yield* onNewDaemon(
          storePath,
          model,
          openedAtEachOfTheLastTurns(),
        );
        const expected = foldThreadEvents(fromTheStart);

        opened.forEach((window, index) => {
          const timeline = foldThreadEvents(window);
          assert.isTrue(window.hasEarlier, `the last ${index + 1} turns are not the full thread`);
          assert.isAbove(timeline.messages.length, 0);
          assert.deepStrictEqual(timeline.messages, expected.messages.slice(-timeline.messages.length));
        });
        complete.forEach((held) => {
          assert.deepStrictEqual(foldThreadEvents(held).messages, expected.messages);
        });
      }).pipe(Effect.provide(NodeServices.layer)),
  );

  it.live("shows a turn one time after a daemon stopped during it, and keeps one row for it", () =>
    Effect.gen(function* () {
      const { storePath, model } = yield* recordedThread();
      const { fromTheStart, turns } = yield* onNewDaemon(storePath, model, openedAtEachOfTheLastTurns());
      const sixth = foldThreadEvents(fromTheStart).messages.slice(-3);

      assert.deepStrictEqual(
        sixth.map(({ id, parts }) => [
          id,
          parts.map((part) => (part.type === "text" ? part.content : part.type)),
        ]),
        [
          ["user-in-6", [slowSixth]],
          ["partial-7", [`partial reply to ${slowSixth}. `]],
          ["reply-7", [`reply to ${slowSixth}`]],
        ],
      );
      assert.deepStrictEqual(
        turns.map(({ input_id, operations, status, total_tokens }) => [
          input_id,
          operations,
          status,
          total_tokens,
        ]),
        [
          ["in-1", 1, "completed", 8],
          ["in-2", 1, "completed", 16],
          ["in-4", 1, "completed", 8],
          ["in-5", 1, "failed", 0],
          ["in-6", 2, "completed", 8],
        ],
      );
    }).pipe(Effect.provide(NodeServices.layer)),
  );
});
