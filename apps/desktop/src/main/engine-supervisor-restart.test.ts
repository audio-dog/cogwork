import { describe, expect, it, vi } from "@effect/vitest";
import { Effect, ManagedRuntime, Stream, SubscriptionRef } from "effect";

import type { EngineStatus } from "../shared/ipc";
import type { EngineSupervisor, EngineSupervisorService } from "./engine-supervisor";
import {
  collectStatuses,
  crashChild,
  currentStatus,
  FakeChild,
  options,
  type SpawnChild,
  withSupervisor,
  yieldUntil,
} from "./engine-supervisor-fixtures";

const awaitStatus = (
  runtime: ManagedRuntime.ManagedRuntime<EngineSupervisor, never>,
  supervisor: EngineSupervisorService,
  expected: EngineStatus,
) =>
  runtime.runPromise(
    SubscriptionRef.changes(supervisor.status).pipe(
      Stream.filter((status) => status === expected),
      Stream.take(1),
      Stream.runDrain,
    ),
  );

describe("EngineSupervisor", () => {
  it("never reports running after the child exits", async () => {
    const child = new FakeChild();
    const reachable = Promise.withResolvers<void>();

    await withSupervisor(
      options({
        spawn: () => child,
        maxRestarts: 0,
        awaitReachable: () => Effect.promise(() => reachable.promise),
      }),
      async (runtime, supervisor) => {
        const statuses = collectStatuses(runtime, supervisor, 3);
        await runtime.runPromise(supervisor.start);
        crashChild(child);

        expect(await statuses).toEqual(["stopped", "starting", "failed"]);
      },
    );
  });

  it("restarts unexpected exits up to the schedule budget", async () => {
    const children: FakeChild[] = [];
    const spawn = vi.fn<SpawnChild>(() => {
      const child = new FakeChild();
      children.push(child);
      return child;
    });

    await withSupervisor(options({ spawn, maxRestarts: 2 }), async (runtime, supervisor) => {
      const failed = awaitStatus(runtime, supervisor, "failed");
      await runtime.runPromise(supervisor.start);
      if (children[0]) crashChild(children[0]);
      await yieldUntil(runtime, () => children.length === 2);
      if (children[1]) crashChild(children[1]);
      await yieldUntil(runtime, () => children.length === 3);
      if (children[2]) crashChild(children[2]);
      await failed;

      expect(spawn).toHaveBeenCalledTimes(3);
      expect(await currentStatus(runtime, supervisor)).toBe("failed");
    });
  });
});
