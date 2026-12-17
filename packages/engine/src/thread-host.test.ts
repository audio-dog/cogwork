import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, describe, it } from "@effect/vitest";
import * as Deferred from "effect/Deferred";
import type * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";

import { temporaryStore } from "./control-store-fixtures";
import { ThreadHost, type ThreadTurnRequest } from "./thread-host";
import {
  failingHarness,
  hangingHarness,
  recordingHarness,
  temporaryThreadHostLayer,
  turnOnNewHost,
} from "./thread-host-fixtures";

const turn = (inputId: string, message: string, deadline: Duration.Input = "30 seconds") =>
  ({ threadId: "thread-1", inputId, message, deadline }) satisfies ThreadTurnRequest;

describe("ThreadHost", () => {
  it.live("continues a thread on a new host from the Control store", () =>
    Effect.gen(function* () {
      const { storePath } = yield* temporaryStore();
      const { harness, modelMessages } = recordingHarness("pong");

      const first = yield* turnOnNewHost(storePath, harness, turn("input-1", "first question"));
      yield* turnOnNewHost(storePath, harness, turn("input-2", "second question"));

      assert.strictEqual(first.text, "pong");
      assert.deepStrictEqual(modelMessages().at(-1), [
        { role: "user", content: "first question" },
        { role: "assistant", content: "pong" },
        { role: "user", content: "second question" },
      ]);
    }).pipe(Effect.provide(NodeServices.layer)),
  );

  it.live("does not call the model again for an input that the Control store has", () =>
    Effect.gen(function* () {
      const { storePath } = yield* temporaryStore();
      const { harness, modelMessages } = recordingHarness("pong");

      yield* turnOnNewHost(storePath, harness, turn("input-1", "question"));
      const again = yield* turnOnNewHost(storePath, harness, turn("input-1", "question"));

      assert.strictEqual(again.text, "pong");
      assert.strictEqual(modelMessages().length, 1);
    }).pipe(Effect.provide(NodeServices.layer)),
  );

  it.live("cancels the turn of the session when the caller is interrupted", () =>
    Effect.gen(function* () {
      const host = yield* ThreadHost;
      const { harness, started, aborted } = yield* hangingHarness;

      const running = yield* Effect.forkChild(host.runTurn(harness, turn("input-1", "wait")));
      yield* Deferred.await(started);
      yield* Fiber.interrupt(running);

      assert.isTrue(yield* Deferred.await(aborted));
    }).pipe(Effect.provide(temporaryThreadHostLayer)),
  );

  it.live("cancels the turn and fails with a turn error when the turn passes its deadline", () =>
    Effect.gen(function* () {
      const host = yield* ThreadHost;
      const { harness, aborted } = yield* hangingHarness;

      const error = yield* host.runTurn(harness, turn("input-1", "wait", "50 millis")).pipe(Effect.flip);

      assert.strictEqual(error.reason, "turn");
      assert.isTrue(yield* Deferred.await(aborted));
    }).pipe(Effect.provide(temporaryThreadHostLayer)),
  );

  it.live("fails with a turn error when the model call fails", () =>
    Effect.gen(function* () {
      const host = yield* ThreadHost;

      const error = yield* host
        .runTurn(failingHarness("model is down"), turn("input-1", "question"))
        .pipe(Effect.flip);

      assert.strictEqual(error._tag, "ThreadHostError");
      assert.strictEqual(error.reason, "turn");
    }).pipe(Effect.provide(temporaryThreadHostLayer)),
  );
});
