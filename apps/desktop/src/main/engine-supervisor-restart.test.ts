import { assert, describe, it, vi } from "@effect/vitest";
import { Deferred, Effect, Fiber, Stream, SubscriptionRef } from "effect";

import type { EngineStatus } from "../shared/ipc";
import { EngineSupervisor, type EngineSupervisorService } from "./engine-supervisor";
import {
  collectStatuses,
  crashChild,
  FakeChild,
  options,
  type SpawnChild,
  supervisorTestLayer,
  yieldUntil,
} from "./engine-supervisor-fixtures";

const awaitStatus = (supervisor: EngineSupervisorService, expected: EngineStatus) =>
  SubscriptionRef.changes(supervisor.status).pipe(
    Stream.filter((status) => status === expected),
    Stream.take(1),
    Stream.runDrain,
    Effect.forkChild({ startImmediately: true }),
  );

const spawnInto = (children: FakeChild[]) => () => {
  const child = new FakeChild();
  children.push(child);
  return child;
};

const neverReportsRunningAfterExit = () => {
  const child = new FakeChild();
  const reachable = Deferred.makeUnsafe<void>();
  const supervisorOptions = options({
    spawn: () => child,
    maxRestarts: 0,
    awaitReachable: () => Deferred.await(reachable),
  });

  return Effect.gen(function* () {
    const supervisor = yield* EngineSupervisor;
    const statuses = yield* collectStatuses(supervisor, 3);
    yield* supervisor.start;
    yield* crashChild(child);

    assert.deepStrictEqual(yield* Fiber.join(statuses), ["stopped", "starting", "failed"]);
  }).pipe(Effect.provide(supervisorTestLayer(supervisorOptions)));
};

const restartsUpToBudget = () => {
  const children: FakeChild[] = [];
  const spawn = vi.fn<SpawnChild>(spawnInto(children));

  return Effect.gen(function* () {
    const supervisor = yield* EngineSupervisor;
    const failed = yield* awaitStatus(supervisor, "failed");
    yield* supervisor.start;
    if (children[0]) yield* crashChild(children[0]);
    yield* yieldUntil(() => children.length === 2);
    if (children[1]) yield* crashChild(children[1]);
    yield* yieldUntil(() => children.length === 3);
    if (children[2]) yield* crashChild(children[2]);
    yield* Fiber.join(failed);

    assert.lengthOf(spawn.mock.calls, 3);
    assert.strictEqual(yield* SubscriptionRef.get(supervisor.status), "failed");
  }).pipe(Effect.provide(supervisorTestLayer(options({ spawn, maxRestarts: 2 }))));
};

describe("EngineSupervisor", () => {
  it.live("never reports running after the child exits", neverReportsRunningAfterExit);
  it.live("restarts unexpected exits up to the schedule budget", restartsUpToBudget);
});
