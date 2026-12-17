import { foldThreadEvents, ThreadFollowItem, ThreadListItem } from "@cogwork/contracts";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as SqlClient from "effect/sql/SqlClient";
import * as Stream from "effect/Stream";

import { temporaryStore } from "./control-store-fixtures";
import * as ThreadStream from "./thread-stream";
import {
  followUntil,
  fromStart,
  heldEvents,
  isSettled,
  onNewDaemon,
  scriptedModel,
  send,
  thread,
  turn,
} from "./thread-stream-fixtures";

const history = Effect.map(followUntil(fromStart, ThreadFollowItem.guards.HistoryEnd), heldEvents);

const factsAndModelChange = Effect.gen(function* () {
  const stream = yield* ThreadStream.ThreadStream;
  yield* turn("in-1", "first fact");
  yield* stream.changeModel(thread, "opus");
  yield* turn("in-2", "second");
});

const listUntilFirstTurnEnds = Effect.flatMap(ThreadStream.ThreadStream, (stream) =>
  stream.watchThreads().pipe(
    Stream.takeUntil((item) => ThreadListItem.guards.Changed(item) && item.thread.turns === 1),
    Stream.runCollect,
  ),
);

const listAcrossOneTurn = Effect.gen(function* () {
  const stream = yield* ThreadStream.ThreadStream;
  yield* stream.start(thread, { title: "The list thread", project: "cogwork" });
  const list = yield* Effect.forkChild(listUntilFirstTurnEnds);
  yield* Effect.sleep("300 millis");
  yield* turn("in-1", "first");
  return yield* Fiber.join(list);
});

const image = new Uint8Array(200_000).fill(7);

const messageWithImage = Effect.gen(function* () {
  const stream = yield* ThreadStream.ThreadStream;
  const sql = yield* SqlClient.SqlClient;
  const media = yield* stream.putMedia(thread, { name: "shot.png", mimeType: "image/png", bytes: image });
  yield* stream.send(thread, { inputId: "in-1", text: "look", delivery: "prompt", media: [media] });
  yield* followUntil(fromStart, isSettled("in-1"));
  const [log] = yield* sql<{ readonly bytes: number }>`
    SELECT SUM(LENGTH(record)) AS bytes FROM thread_log_records
  `;
  return {
    media,
    logBytes: log?.bytes ?? 0,
    timeline: foldThreadEvents(yield* history),
    stored: yield* stream.readMedia(thread, media.id),
  };
});

const slowReaderAcrossTwoTurns = Effect.gen(function* () {
  yield* turn("in-1", "first tool");
  const slow = yield* Effect.forkChild(
    Effect.flatMap(ThreadStream.ThreadStream, (stream) =>
      stream.follow(thread, fromStart).pipe(
        Stream.tap(() => Effect.sleep("15 millis")),
        Stream.takeUntil(isSettled("in-3")),
        Stream.runCollect,
      ),
    ),
  );
  yield* send("in-2", "second tool fact");
  yield* send("in-3", "third tool");
  const late = heldEvents(yield* Fiber.join(slow));
  const fromTheLog = yield* history;
  return { late, fromTheLog };
});

describe("ThreadStream facts", { timeout: 60_000 }, () => {
  it.live(
    "gives a fact of an adapter and a fact of the Cogwork plugin a cursor, and has them after a restart",
    () =>
      Effect.gen(function* () {
        const { storePath } = yield* temporaryStore();
        const model = scriptedModel();
        yield* onNewDaemon(storePath, model, factsAndModelChange);
        const held = yield* onNewDaemon(storePath, model, history);
        const timeline = foldThreadEvents(held);
        const cursors = held.events.map(({ cursor }) => cursor);
        const facts = timeline.facts.filter(({ name }) => !name.startsWith("sandbox"));

        assert.deepStrictEqual(
          facts.map(({ source, name }) => [source, name]),
          [
            ["adapter", "cogwork.checkpoint"],
            ["plugin", "cogwork/thread:model-switch"],
          ],
        );
        assert.isTrue(facts.every(({ cursor }) => cursors.includes(cursor)));
        const [checkpoint, modelSwitch] = facts.map(({ cursor }) => cursors.indexOf(cursor));
        const secondTurn = held.events.findIndex(
          ({ operationId }, index) => index > (modelSwitch ?? 0) && operationId !== "session",
        );
        assert.isBelow(checkpoint ?? -1, modelSwitch ?? -1);
        assert.isAbove(secondTurn, modelSwitch ?? -1);
        assert.include(
          timeline.messages
            .flatMap(({ parts }) => parts.map((part) => (part.type === "tool-call" ? part.arguments : "")))
            .join("\n"),
          "The model changed to opus",
        );
      }).pipe(Effect.provide(NodeServices.layer)),
  );

  it.live(
    "gives the list of threads as a snapshot and then a row for each change, and keeps the facts of Cogwork",
    () =>
      Effect.gen(function* () {
        const { storePath } = yield* temporaryStore();
        const items = yield* onNewDaemon(storePath, scriptedModel(), listAcrossOneTurn);
        const [snapshot] = items.filter(ThreadListItem.guards.Snapshot);
        const changes = items.filter(ThreadListItem.guards.Changed).map((item) => item.thread);
        const last = changes.at(-1);

        assert.deepStrictEqual(
          snapshot?.threads.map(({ threadId, title, turns }) => [threadId, title, turns]),
          [[thread, "The list thread", 0]],
        );
        assert.include(
          changes.map(({ status }) => status),
          "running",
        );
        assert.deepStrictEqual(
          [last?.title, last?.turns, last?.totalTokens, last?.metadata],
          ["The list thread", 1, 8, { cogwork: { project: "cogwork" } }],
        );
      }).pipe(Effect.provide(NodeServices.layer)),
  );

  it.live("keeps a reference to an attachment in the log, and no bytes", () =>
    Effect.gen(function* () {
      const { storePath } = yield* temporaryStore();
      const { media, logBytes, timeline, stored } = yield* onNewDaemon(
        storePath,
        scriptedModel(),
        messageWithImage,
      );
      const [message] = timeline.messages.filter(({ role }) => role === "user");

      assert.isBelow(logBytes, 20_000);
      assert.deepStrictEqual(stored, image);
      assert.include(JSON.stringify(message?.parts), `harness-media:${media.id}`);
    }).pipe(Effect.provide(NodeServices.layer)),
  );

  it.live("gives a slow reader each event late, and loses none", () =>
    Effect.gen(function* () {
      const { storePath } = yield* temporaryStore();
      const { late, fromTheLog } = yield* onNewDaemon(storePath, scriptedModel(), slowReaderAcrossTwoTurns);
      const settled = fromTheLog.events.findIndex(({ chunk }) =>
        isSettled("in-3")({
          _tag: "Event",
          event: { cursor: fromTheLog.events[0]!.cursor, threadId: thread, operationId: "", chunk },
        }),
      );

      assert.isAbove(late.events.length, 40);
      assert.deepStrictEqual(late.events, fromTheLog.events.slice(0, settled + 1));
    }).pipe(Effect.provide(NodeServices.layer)),
  );
});
