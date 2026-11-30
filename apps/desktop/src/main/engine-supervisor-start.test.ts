import { assert, describe, expect, it, vi } from "@effect/vitest";
import { Cause, Deferred, Effect, Exit, SubscriptionRef } from "effect";
import * as ChildProcess from "effect/process/ChildProcess";

import { EngineSupervisor } from "./engine-supervisor";
import {
  collectStatuses,
  command,
  crashChild,
  currentStatus,
  FakeChild,
  options,
  type SpawnChild,
  supervisorTestLayer,
  withSupervisor,
  yieldToSupervisor,
} from "./engine-supervisor-fixtures";
import { DaemonReachabilityError } from "./wait-for-socket";

describe("EngineSupervisor", () => {
  it("settles startup interruption when the runtime drains", async () => {
    const probing = Promise.withResolvers<void>();

    await withSupervisor(
      options({
        spawn: () => new FakeChild(),
        probe: () =>
          Effect.promise(() => {
            probing.resolve();
            return Promise.withResolvers<boolean>().promise;
          }),
      }),
      async (runtime, supervisor) => {
        const starting = runtime.runPromiseExit(supervisor.start);
        await probing.promise;
        await runtime.dispose();
        const exit = await starting;

        expect(Exit.isFailure(exit) && Cause.hasInterruptsOnly(exit.cause)).toBe(true);
      },
    );
  });

  it("adopts an existing daemon without spawning", async () => {
    const spawn = vi.fn<SpawnChild>(() => new FakeChild());

    await withSupervisor(
      options({ probe: () => Effect.succeed(true), spawn }),
      async (runtime, supervisor) => {
        await runtime.runPromise(supervisor.start);

        expect(spawn).not.toHaveBeenCalled();
        expect(await currentStatus(runtime, supervisor)).toBe("adopted");
      },
    );
  });

  it("publishes starting and running status changes", async () => {
    await withSupervisor(options({ spawn: () => new FakeChild() }), async (runtime, supervisor) => {
      const statuses = collectStatuses(runtime, supervisor, 3);

      await runtime.runPromise(supervisor.start);

      expect(await statuses).toEqual(["stopped", "starting", "running"]);
    });
  });

  it("spawns the resolved command through ChildProcessSpawner", async () => {
    const child = new FakeChild();
    const environment = { PATH: "/home/test/.local/bin:/usr/bin", KEEP: "yes" };
    const spawn = vi.fn<SpawnChild>(() => child);

    await withSupervisor(options({ environment, spawn }), async (runtime, supervisor) => {
      await runtime.runPromise(supervisor.start);

      expect(spawn).toHaveBeenCalledOnce();
      const spawned = spawn.mock.calls[0]?.[0];
      expect(spawned && ChildProcess.isStandardCommand(spawned)).toBe(true);
      if (!spawned || !ChildProcess.isStandardCommand(spawned)) return;
      expect(spawned.command).toBe(command.command);
      expect(spawned.args).toEqual(command.args);
      expect(spawned.options).toMatchObject({
        cwd: command.cwd,
        env: { ...environment, COGWORK_PROFILE_FD_TRANSPORT: "1" },
        extendEnv: false,
        forceKillAfter: 0,
        stdin: "ignore",
      });
    });
  });

  it("stays starting until the socket is reachable", async () => {
    const reachable = Promise.withResolvers<void>();

    await withSupervisor(
      options({
        spawn: () => new FakeChild(),
        awaitReachable: () => Effect.promise(() => reachable.promise),
      }),
      async (runtime, supervisor) => {
        await runtime.runPromise(supervisor.start);
        expect(await currentStatus(runtime, supervisor)).toBe("starting");

        reachable.resolve();
        await yieldToSupervisor(runtime);

        expect(await currentStatus(runtime, supervisor)).toBe("running");
      },
    );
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
