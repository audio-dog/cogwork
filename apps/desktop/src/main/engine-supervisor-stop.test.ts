import { describe, expect, it, vi } from "@effect/vitest";
import { Effect, Logger, PlatformError } from "effect";

import {
  currentStatus,
  FakeChild,
  options,
  type SpawnChild,
  withSupervisor,
  yieldToSupervisor,
} from "./engine-supervisor-fixtures";

class ShutdownOutputChild extends FakeChild {
  protected override beforeKill() {
    this.stdout.end();
    this.stderr.end("shutdown diagnostic\n");
  }
}

describe("EngineSupervisor", () => {
  it("escalates to SIGKILL and finishes when the child never exits", async () => {
    const child = new FakeChild(null);

    await withSupervisor(options({ spawn: () => child }), async (runtime, supervisor) => {
      await runtime.runPromise(supervisor.start);
      await yieldToSupervisor(runtime);
      await runtime.runPromise(supervisor.stop);

      expect(child.signals).toEqual(["SIGTERM", "SIGKILL"]);
      expect(child.killOptions).toEqual([{ killSignal: "SIGTERM", forceKillAfter: 0 }]);
      expect(child.unrefCount).toBe(1);
      expect(await currentStatus(runtime, supervisor)).toBe("stopped");
    });
  });

  it("leaves an adopted engine running on stop", async () => {
    const spawn = vi.fn<SpawnChild>(() => new FakeChild());

    await withSupervisor(
      options({ probe: () => Effect.succeed(true), spawn }),
      async (runtime, supervisor) => {
        await runtime.runPromise(supervisor.start);
        await runtime.runPromise(supervisor.stop);

        expect(spawn).not.toHaveBeenCalled();
        expect(await currentStatus(runtime, supervisor)).toBe("stopped");
      },
    );
  });

  it("logs output flushed while stopping the child", async () => {
    const child = new ShutdownOutputChild();
    const entries: unknown[] = [];
    const capture = Logger.make(({ message }) => entries.push(message));

    await withSupervisor(
      options({ spawn: () => child }),
      async (runtime, supervisor) => {
        await runtime.runPromise(supervisor.start);
        await runtime.runPromise(supervisor.stop);

        expect(entries).toContainEqual(["Engine output", { line: "shutdown diagnostic", stream: "stderr" }]);
      },
      Logger.layer([capture], { mergeWithExisting: false }),
    );
  });

  it("finishes cleanup when stopping the child fails", async () => {
    const failure = PlatformError.systemError({
      module: "ChildProcess",
      method: "kill",
      _tag: "Unknown",
    });
    const child = new ShutdownOutputChild(null, failure);
    const entries: unknown[] = [];
    const capture = Logger.make(({ message }) => entries.push(message));

    await withSupervisor(
      options({ spawn: () => child }),
      async (runtime, supervisor) => {
        await runtime.runPromise(supervisor.start);
        await runtime.runPromise(supervisor.stop.pipe(Effect.timeout("1 second")));

        expect(child.unrefCount).toBe(1);
        expect(entries).toContainEqual(["Engine output", { line: "shutdown diagnostic", stream: "stderr" }]);
        expect(await currentStatus(runtime, supervisor)).toBe("stopped");
      },
      Logger.layer([capture], { mergeWithExisting: false }),
    );
  });
});
