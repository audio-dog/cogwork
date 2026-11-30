import { ProcessProfileRequest } from "@cogwork/process-diagnostics";
import { describe, expect, it } from "@effect/vitest";
import { Cause, Effect, Exit, Option, PlatformError } from "effect";
import * as Schema from "effect/Schema";

import {
  FakeChild,
  options,
  withSupervisor,
  yieldToSupervisor,
  yieldUntil,
} from "./engine-supervisor-fixtures";

describe("EngineSupervisor", () => {
  it("captures a live daemon profile through file descriptors", async () => {
    const child = new FakeChild();
    child.onSend = (message) =>
      Effect.sync(() => {
        const request = Schema.decodeUnknownSync(ProcessProfileRequest)(message);
        queueMicrotask(() =>
          child.respond({
            _tag: "ProcessProfileCompleted",
            requestId: request.requestId,
            path: "/diagnostics/CPU.1234.cpuprofile",
          }),
        );
      });

    await withSupervisor(options({ spawn: () => child }), async (runtime, supervisor) => {
      await runtime.runPromise(supervisor.start);
      const path = await runtime.runPromise(
        supervisor.captureProfile({
          _tag: "CpuProfile",
          directory: "/diagnostics",
          durationMillis: 0,
        }),
      );

      expect(path).toBe("/diagnostics/CPU.1234.cpuprofile");
      expect(child.messages).toHaveLength(1);
    });
  });

  it("reports close details when the daemon exits during profile capture", async () => {
    const child = new FakeChild();

    await withSupervisor(options({ maxRestarts: 0, spawn: () => child }), async (runtime, supervisor) => {
      await runtime.runPromise(supervisor.start);
      const capture = runtime.runPromise(
        supervisor.captureProfile({
          _tag: "HeapSnapshot",
          directory: "/diagnostics",
        }),
      );
      const failed = expect(capture).rejects.toMatchObject({
        operation: "capture daemon profile",
        cause: "Engine closed during profile capture (code 137)",
      });
      await yieldUntil(runtime, () => child.messages.length === 1);
      child.stdout.end();
      child.stderr.end();
      child.close(137);

      await failed;
    });
  });

  it("fails profile capture when the response descriptor closes", async () => {
    const child = new FakeChild();

    await withSupervisor(options({ spawn: () => child }), async (runtime, supervisor) => {
      await runtime.runPromise(supervisor.start);
      child.closeProfileResponses();
      await yieldToSupervisor(runtime);

      await expect(
        runtime.runPromise(
          supervisor.captureProfile({
            _tag: "HeapSnapshot",
            directory: "/diagnostics",
          }),
        ),
      ).rejects.toMatchObject({
        operation: "capture daemon profile",
        cause: "Profile response stream closed",
      });
    });
  });

  it("rejects oversized profile responses", async () => {
    const child = new FakeChild();
    child.onSend = (message) =>
      Effect.sync(() => {
        const request = Schema.decodeUnknownSync(ProcessProfileRequest)(message);
        queueMicrotask(() =>
          child.respond({
            _tag: "ProcessProfileFailed",
            requestId: request.requestId,
            message: "x".repeat(16_385),
          }),
        );
      });

    await withSupervisor(options({ spawn: () => child }), async (runtime, supervisor) => {
      await runtime.runPromise(supervisor.start);

      await expect(
        runtime.runPromise(
          supervisor.captureProfile({
            _tag: "HeapSnapshot",
            directory: "/diagnostics",
          }),
        ),
      ).rejects.toMatchObject({
        operation: "capture daemon profile",
        cause: "Profile response stream closed",
      });
    });
  });

  it("gives each serialized profile capture its full timeout", async () => {
    const child = new FakeChild();
    child.onSend = (message) =>
      Effect.sleep("600 millis").pipe(
        Effect.andThen(
          Effect.sync(() => {
            const request = Schema.decodeUnknownSync(ProcessProfileRequest)(message);
            child.respond({
              _tag: "ProcessProfileCompleted",
              requestId: request.requestId,
              path: `/diagnostics/${request.requestId}.cpuprofile`,
            });
          }),
        ),
      );

    await withSupervisor(
      options({ profileCaptureTimeout: "1 second", spawn: () => child }),
      async (runtime, supervisor) => {
        await runtime.runPromise(supervisor.start);
        const input = {
          _tag: "CpuProfile" as const,
          directory: "/diagnostics",
          durationMillis: 0,
        };

        const paths = await Promise.all([
          runtime.runPromise(supervisor.captureProfile(input)),
          runtime.runPromise(supervisor.captureProfile(input)),
        ]);

        expect(paths).toEqual(["/diagnostics/1234:0.cpuprofile", "/diagnostics/1234:1.cpuprofile"]);
      },
    );
  });

  it("fails profile capture when the request write fails", async () => {
    const child = new FakeChild();
    child.onSend = () =>
      Effect.fail(
        PlatformError.systemError({
          _tag: "Unknown",
          module: "ChildProcess",
          method: "send",
          description: "send failed",
        }),
      );

    await withSupervisor(options({ spawn: () => child }), async (runtime, supervisor) => {
      await runtime.runPromise(supervisor.start);
      const exit = await runtime.runPromiseExit(
        supervisor.captureProfile({
          _tag: "HeapSnapshot",
          directory: "/diagnostics",
        }),
      );

      const failure = Exit.isFailure(exit)
        ? Option.getOrUndefined(Cause.findErrorOption(exit.cause))
        : undefined;
      expect(failure?.cause).toBe("Profile request stream closed");
    });
  });
});
