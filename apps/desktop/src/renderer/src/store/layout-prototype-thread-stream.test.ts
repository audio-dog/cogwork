// PROTOTYPE of wayfinder ticket #1728

import { DaemonRpcs, foldThreadEvents, ThreadFollowItem, ThreadFollowStart } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Arr from "effect/Array";
import * as Context from "effect/Context";
import * as Data from "effect/Data";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Predicate from "effect/Predicate";
import * as Atom from "effect/reactivity/Atom";
import * as AtomRegistry from "effect/reactivity/AtomRegistry";
import * as Ref from "effect/Ref";
import * as RpcClient from "effect/rpc/RpcClient";
import { RpcClientError } from "effect/rpc/RpcClientError";
import type { FromServerEncoded } from "effect/rpc/RpcMessage";
import * as RpcSerialization from "effect/rpc/RpcSerialization";
import * as Schema from "effect/Schema";
import { SocketCloseError } from "effect/socket/Socket";
import * as Stream from "effect/Stream";

import {
  eventItems,
  historyEnd,
  idle,
  log,
  running,
  start,
  threadId,
} from "../components/layout-prototype-thread-fixtures";
import { DaemonAtomRpc } from "../daemon/atoms";
import { threadFollowAtom, threadFollowPumpAtom } from "./layout-prototype-thread-stream";

const FromServerEncoded = Data.taggedEnum<FromServerEncoded>();

interface FollowReply {
  readonly items: ReadonlyArray<ThreadFollowItem>;
  readonly thenTheSocketCloses: boolean;
}

class FollowStarts extends Context.Service<FollowStarts, Ref.Ref<ReadonlyArray<ThreadFollowStart>>>()(
  "@cogwork/desktop/renderer/src/store/layout-prototype-thread-stream.test/FollowStarts",
) {
  static readonly layer = Layer.effect(FollowStarts, Ref.make<ReadonlyArray<ThreadFollowStart>>([]));
}

interface ScriptedDaemon {
  readonly replies: ReadonlyArray<FollowReply>;
  readonly starts: FollowStarts["Service"];
}

const decodeFollowPayload = Schema.decodeUnknownEffect(
  Schema.toCodecJson(Schema.Struct({ start: ThreadFollowStart })),
);
const encodeItem = Schema.encodeEffect(Schema.toCodecJson(ThreadFollowItem));

const socketClosed = new RpcClientError({ reason: new SocketCloseError({ code: 1006 }) });

const repliesTo = Effect.fn("test.repliesTo")(function* (
  daemon: ScriptedDaemon,
  requestId: string | number,
  asked: ThreadFollowStart,
) {
  const starts = yield* Ref.updateAndGet(daemon.starts, (current) => [...current, asked]);
  const reply = daemon.replies[starts.length - 1];
  const values = yield* Effect.forEach(reply?.items ?? [], (item) => encodeItem(item), { concurrency: 1 });
  const chunk = Arr.isReadonlyArrayNonEmpty(values) ? [FromServerEncoded.Chunk({ requestId, values })] : [];
  const close = reply?.thenTheSocketCloses
    ? [FromServerEncoded.ClientProtocolError({ error: socketClosed })]
    : [];
  return [...chunk, ...close];
});

const scriptedProtocol = (daemon: ScriptedDaemon) =>
  Layer.effect(RpcClient.Protocol)(
    Effect.gen(function* () {
      const { codecFor } = yield* RpcSerialization.RpcSerialization;
      return yield* RpcClient.Protocol.make((write) =>
        Effect.succeed({
          send: (clientId, request) => {
            if (!Predicate.isTagged(request, "Request") || request.tag !== "FollowThread") return Effect.void;
            return decodeFollowPayload(request.payload).pipe(
              Effect.flatMap(({ start: asked }) => repliesTo(daemon, request.id, asked)),
              Effect.flatMap((messages) =>
                Effect.forEach(messages, (message) => write(clientId, message), {
                  concurrency: 1,
                  discard: true,
                }),
              ),
              Effect.orDie,
            );
          },
          supportsAck: false,
          supportsTransferables: false,
          codecFor,
        }),
      );
    }),
  );

const scriptedDaemon = (daemon: ScriptedDaemon) =>
  Layer.effect(DaemonAtomRpc)(RpcClient.make(DaemonRpcs, { flatten: true })).pipe(
    Layer.provide(scriptedProtocol(daemon)),
    Layer.provide(RpcSerialization.layerJson),
  );

const windowOnDaemonThatReplies = (replies: ReadonlyArray<FollowReply>) =>
  Layer.unwrap(
    FollowStarts.pipe(
      Effect.map((starts) =>
        AtomRegistry.layerOptions({
          initialValues: [[DaemonAtomRpc.runtime.layer, scriptedDaemon({ replies, starts })]],
        }),
      ),
    ),
  ).pipe(Layer.provideMerge(FollowStarts.layer));

const followedUntilHistoryEnds = Effect.fn("test.followedUntilHistoryEnds")(function* () {
  yield* Atom.mount(threadFollowPumpAtom(threadId));
  const follows = yield* Atom.toStream(threadFollowAtom(threadId)).pipe(
    Stream.filter(({ historyEnded }) => historyEnded),
    Stream.take(1),
    Stream.runCollect,
    Effect.timeout("10 seconds"),
  );
  return { follow: follows.at(0), starts: yield* Ref.get(yield* FollowStarts) };
}, Effect.scoped);

const cut = 5;
const fromTheStart = foldThreadEvents({ carried: [], events: log });
const lastTurns = ThreadFollowStart.cases.LastTurns.make({ turns: 10 });
const afterTheCut = ThreadFollowStart.cases.After.make({ cursor: log[cut - 1].cursor });
const cutAfterFiveEvents: FollowReply = {
  items: [start(0, false), running, ...eventItems(log.slice(0, cut))],
  thenTheSocketCloses: true,
};

describe("threadFollowPumpAtom", () => {
  it.live("calls FollowThread again after the cursor of the fold when the socket closes", () =>
    Effect.gen(function* () {
      const { follow, starts } = yield* followedUntilHistoryEnds();

      assert.deepStrictEqual(starts, [lastTurns, afterTheCut]);
      assert.deepStrictEqual(follow?.held.events, log);
      assert.deepStrictEqual(follow?.timeline, fromTheStart);
    }).pipe(
      Effect.provide(
        windowOnDaemonThatReplies([
          cutAfterFiveEvents,
          { items: [idle, ...eventItems(log.slice(cut)), historyEnd], thenTheSocketCloses: false },
        ]),
      ),
    ),
  );

  it.live("opens the thread again with its last turns after a Gap", () =>
    Effect.gen(function* () {
      const { follow, starts } = yield* followedUntilHistoryEnds();

      assert.deepStrictEqual(starts, [lastTurns, afterTheCut, lastTurns]);
      assert.deepStrictEqual(follow?.held.events, log);
      assert.deepStrictEqual(follow?.timeline, fromTheStart);
    }).pipe(
      Effect.provide(
        windowOnDaemonThatReplies([
          cutAfterFiveEvents,
          { items: [ThreadFollowItem.cases.Gap.make({ reason: "truncated" })], thenTheSocketCloses: false },
          { items: [start(0, false), idle, ...eventItems(log), historyEnd], thenTheSocketCloses: false },
        ]),
      ),
    ),
  );
});
