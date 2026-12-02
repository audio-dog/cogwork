import { assert, describe, it, vi } from "@effect/vitest";
import { Effect, Logger, PlatformError, SubscriptionRef } from "effect";

import { EngineSupervisor } from "./engine-supervisor";
import {
  FakeChild,
  options,
  type SpawnChild,
  supervisorTestLayer,
  SystemErrorReason,
} from "./engine-supervisor-fixtures";

class ShutdownOutputChild extends FakeChild {
  protected override beforeKill() {
    this.stdout.end();
    this.stderr.end("shutdown diagnostic\n");
  }
}

const escalatesWhenChildNeverExits = () => {
  const child = new FakeChild(null);

  return Effect.gen(function* () {
    const supervisor = yield* EngineSupervisor;
    yield* supervisor.start;
    yield* Effect.yieldNow;
    yield* supervisor.stop;

    assert.deepStrictEqual(child.signals, ["SIGTERM", "SIGKILL"]);
    assert.deepStrictEqual(child.killOptions, [{ killSignal: "SIGTERM", forceKillAfter: 0 }]);
    assert.strictEqual(child.unrefCount, 1);
    assert.strictEqual(yield* SubscriptionRef.get(supervisor.status), "stopped");
  }).pipe(Effect.provide(supervisorTestLayer(options({ spawn: () => child }))));
};

const leavesAdoptedEngineRunning = () => {
  const spawn = vi.fn<SpawnChild>(() => new FakeChild());

  return Effect.gen(function* () {
    const supervisor = yield* EngineSupervisor;
    yield* supervisor.start;
    yield* supervisor.stop;

    assert.lengthOf(spawn.mock.calls, 0);
    assert.strictEqual(yield* SubscriptionRef.get(supervisor.status), "stopped");
  }).pipe(Effect.provide(supervisorTestLayer(options({ probe: () => Effect.succeed(true), spawn }))));
};

const logsOutputFlushedWhileStopping = () => {
  const child = new ShutdownOutputChild();
  const entries: unknown[] = [];
  const capture = Logger.make(({ message }) => entries.push(message));

  return Effect.gen(function* () {
    const supervisor = yield* EngineSupervisor;
    yield* supervisor.start;
    yield* supervisor.stop;

    assert.deepInclude(entries, ["Engine output", { line: "shutdown diagnostic", stream: "stderr" }]);
  }).pipe(
    Effect.provide(
      supervisorTestLayer(
        options({ spawn: () => child }),
        Logger.layer([capture], { mergeWithExisting: false }),
      ),
    ),
  );
};

const finishesCleanupWhenStopFails = () => {
  const failure = PlatformError.systemError(
    SystemErrorReason.Unknown({
      module: "ChildProcess",
      method: "kill",
    }),
  );
  const child = new ShutdownOutputChild(null, failure);
  const entries: unknown[] = [];
  const capture = Logger.make(({ message }) => entries.push(message));

  return Effect.gen(function* () {
    const supervisor = yield* EngineSupervisor;
    yield* supervisor.start;
    yield* supervisor.stop.pipe(Effect.timeout("1 second"));

    assert.strictEqual(child.unrefCount, 1);
    assert.deepInclude(entries, ["Engine output", { line: "shutdown diagnostic", stream: "stderr" }]);
    assert.strictEqual(yield* SubscriptionRef.get(supervisor.status), "stopped");
  }).pipe(
    Effect.provide(
      supervisorTestLayer(
        options({ spawn: () => child }),
        Logger.layer([capture], { mergeWithExisting: false }),
      ),
    ),
  );
};

describe("EngineSupervisor", () => {
  it.live("escalates to SIGKILL and finishes when the child never exits", escalatesWhenChildNeverExits);
  it.live("leaves an adopted engine running on stop", leavesAdoptedEngineRunning);
  it.live("logs output flushed while stopping the child", logsOutputFlushedWhileStopping);
  it.live("finishes cleanup when stopping the child fails", finishesCleanupWhenStopFails);
});
