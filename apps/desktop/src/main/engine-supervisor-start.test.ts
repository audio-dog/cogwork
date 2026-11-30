import { assert, describe, it, vi } from "@effect/vitest";
import { Cause, Context, Deferred, Effect, Exit, Fiber, Layer, Scope, SubscriptionRef } from "effect";
import * as ChildProcess from "effect/process/ChildProcess";

import { EngineSupervisor } from "./engine-supervisor";
import {
  collectStatuses,
  command,
  crashChild,
  FakeChild,
  options,
  type SpawnChild,
  supervisorTestLayer,
} from "./engine-supervisor-fixtures";
import { DaemonReachabilityError } from "./wait-for-socket";

describe("EngineSupervisor", () => {
  it.live("settles startup interruption when the runtime drains", () => {
    const probing = Deferred.makeUnsafe<void>();
    const supervisorOptions = options({
      spawn: () => new FakeChild(),
      probe: () => Deferred.succeed(probing, undefined).pipe(Effect.andThen(Effect.never)),
    });

    return Effect.gen(function* () {
      const scope = yield* Scope.make();
      const context = yield* Layer.buildWithScope(supervisorTestLayer(supervisorOptions), scope);
      const supervisor = Context.get(context, EngineSupervisor);
      const starting = yield* supervisor.start.pipe(Effect.forkIn(scope, { startImmediately: true }));
      yield* Deferred.await(probing);
      yield* Scope.close(scope, Exit.void);
      const exit = yield* Fiber.await(starting);

      assert.isTrue(Exit.isFailure(exit) && Cause.hasInterruptsOnly(exit.cause));
    });
  });

  it.live("adopts an existing daemon without spawning", () => {
    const spawn = vi.fn<SpawnChild>(() => new FakeChild());

    return Effect.gen(function* () {
      const supervisor = yield* EngineSupervisor;
      yield* supervisor.start;

      assert.lengthOf(spawn.mock.calls, 0);
      assert.strictEqual(yield* SubscriptionRef.get(supervisor.status), "adopted");
    }).pipe(Effect.provide(supervisorTestLayer(options({ probe: () => Effect.succeed(true), spawn }))));
  });

  it.live("publishes starting and running status changes", () =>
    Effect.gen(function* () {
      const supervisor = yield* EngineSupervisor;
      const statuses = yield* collectStatuses(supervisor, 3);

      yield* supervisor.start;

      assert.deepStrictEqual(yield* Fiber.join(statuses), ["stopped", "starting", "running"]);
    }).pipe(Effect.provide(supervisorTestLayer(options({ spawn: () => new FakeChild() })))),
  );

  it.live("spawns the resolved command through ChildProcessSpawner", () => {
    const child = new FakeChild();
    const environment = { PATH: "/home/test/.local/bin:/usr/bin", KEEP: "yes" };
    const spawn = vi.fn<SpawnChild>(() => child);

    return Effect.gen(function* () {
      const supervisor = yield* EngineSupervisor;
      yield* supervisor.start;

      assert.lengthOf(spawn.mock.calls, 1);
      const spawned = spawn.mock.calls[0]?.[0];
      assert(spawned && ChildProcess.isStandardCommand(spawned));
      assert.strictEqual(spawned.command, command.command);
      assert.deepStrictEqual(spawned.args, command.args);
      assert.deepInclude(spawned.options, {
        cwd: command.cwd,
        env: { ...environment, COGWORK_PROFILE_FD_TRANSPORT: "1" },
        extendEnv: false,
        forceKillAfter: 0,
        stdin: "ignore",
      });
    }).pipe(Effect.provide(supervisorTestLayer(options({ environment, spawn }))));
  });

  it.live("stays starting until the socket is reachable", () => {
    const reachable = Deferred.makeUnsafe<void>();
    const supervisorOptions = options({
      spawn: () => new FakeChild(),
      awaitReachable: () => Deferred.await(reachable),
    });

    return Effect.gen(function* () {
      const supervisor = yield* EngineSupervisor;
      yield* supervisor.start;
      assert.strictEqual(yield* SubscriptionRef.get(supervisor.status), "starting");

      yield* Deferred.succeed(reachable, undefined);
      yield* Effect.yieldNow;

      assert.strictEqual(yield* SubscriptionRef.get(supervisor.status), "running");
    }).pipe(Effect.provide(supervisorTestLayer(supervisorOptions)));
  });

  it.live("reports failed when the daemon does not become reachable", () => {
    const child = new FakeChild("SIGUSR1");
    const deadline = Deferred.makeUnsafe<void>();
    const supervisorOptions = options({
      spawn: () => child,
      awaitReachable: () =>
        Deferred.await(deadline).pipe(
          Effect.andThen(Effect.fail(new DaemonReachabilityError({ deadline: "10 seconds" }))),
        ),
      terminateTimeout: "1 hour",
    });

    return Effect.gen(function* () {
      const supervisor = yield* EngineSupervisor;
      yield* supervisor.start;
      yield* Deferred.succeed(deadline, undefined);
      yield* Effect.yieldNow;

      assert.strictEqual(yield* SubscriptionRef.get(supervisor.status), "failed");
      yield* Effect.sync(() => crashChild(child));
    }).pipe(
      Effect.ensuring(Effect.sync(() => crashChild(child))),
      Effect.provide(supervisorTestLayer(supervisorOptions)),
    );
  });
});
