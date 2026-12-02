import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as Ref from "effect/Ref";
import * as Schema from "effect/Schema";

import {
  makeProcessProfiler,
  type ProcessInspector,
  ProcessProfileError,
  ProcessProfileInput,
  type ProcessProfilerPlatform,
} from "./process-profiler";

const takeHeapSnapshot: ProcessInspector["takeHeapSnapshot"] = (write) =>
  Effect.sync(() => {
    write("first");
    write("second");
  });

const makeProbe = (captureHeapSnapshot: ProcessInspector["takeHeapSnapshot"] = takeHeapSnapshot) => {
  const calls = Ref.makeUnsafe<ReadonlyArray<string>>([]);
  const files = Ref.makeUnsafe<ReadonlyMap<string, string>>(new Map());
  const record = (call: string) => Ref.update(calls, (current) => [...current, call]);
  const saveFile = (path: string, contents: string) =>
    Ref.update(files, (current) => new Map(current).set(path, contents));
  const inspector: ProcessInspector = {
    takeHeapSnapshot: (write) => record("heap").pipe(Effect.andThen(captureHeapSnapshot(write))),
    startCpuProfile: record("cpu:start"),
    stopCpuProfile: record("cpu:stop").pipe(Effect.as({ nodes: [{ id: 1 }] })),
  };
  const platform: ProcessProfilerPlatform = {
    pid: 42,
    joinPath: (...segments) => segments.join("/"),
    currentTimeMillis: Effect.succeed(1_234),
    openInspector: Effect.addFinalizer(() => record("disconnect")).pipe(Effect.as(inspector)),
    ensureDirectory: (directory) => record(`mkdir:${directory}`),
    removeFile: (path) => record(`remove:${path}`),
    writeFile: saveFile,
    writeChunks: (path, produce) => {
      const chunks: string[] = [];
      return produce((chunk) => chunks.push(chunk)).pipe(
        Effect.andThen(() => saveFile(path, chunks.join(""))),
      );
    },
  };
  return { calls: Ref.get(calls), files: Ref.get(files), profiler: makeProcessProfiler(platform) };
};

describe("ProcessProfiler", () => {
  it.effect("streams a heap snapshot to a loadable artifact", () =>
    Effect.gen(function* () {
      const probe = makeProbe();
      const path = yield* probe.profiler.capture(
        ProcessProfileInput.cases.HeapSnapshot.make({
          directory: "/diagnostics",
        }),
      );

      assert.strictEqual(path, "/diagnostics/Heap.42.1234.heapsnapshot");
      assert.strictEqual((yield* probe.files).get(path), "firstsecond");
      assert.deepStrictEqual(yield* probe.calls, ["mkdir:/diagnostics", "heap", "disconnect"]);
    }),
  );

  it.effect("writes a CPU profile after the requested sample window", () =>
    Effect.gen(function* () {
      const probe = makeProbe();
      const path = yield* probe.profiler.capture(
        ProcessProfileInput.cases.CpuProfile.make({
          directory: "/diagnostics",
          durationMillis: 0,
        }),
      );

      assert.strictEqual(path, "/diagnostics/CPU.42.1234.cpuprofile");
      const profile = yield* Schema.decodeEffect(Schema.fromJsonString(Schema.Unknown))(
        (yield* probe.files).get(path) ?? "",
      );
      assert.deepStrictEqual(profile, { nodes: [{ id: 1 }] });
      assert.deepStrictEqual(yield* probe.calls, [
        "mkdir:/diagnostics",
        "cpu:start",
        "cpu:stop",
        "disconnect",
      ]);
    }),
  );

  it.effect("stops CPU profiling when capture is interrupted", () =>
    Effect.gen(function* () {
      const probe = makeProbe();
      const fiber = yield* probe.profiler
        .capture(
          ProcessProfileInput.cases.CpuProfile.make({
            directory: "/diagnostics",
            durationMillis: 30_000,
          }),
        )
        .pipe(Effect.forkChild);
      yield* Effect.yieldNow;
      yield* Fiber.interrupt(fiber);

      assert.deepStrictEqual(yield* probe.calls, [
        "mkdir:/diagnostics",
        "cpu:start",
        "cpu:stop",
        "remove:/diagnostics/CPU.42.1234.cpuprofile",
        "disconnect",
      ]);
    }),
  );

  it.effect("removes a partial heap snapshot after capture fails", () =>
    Effect.gen(function* () {
      const probe = makeProbe((write) =>
        Effect.sync(() => {
          write("partial");
        }).pipe(
          Effect.andThen(() =>
            Effect.fail(ProcessProfileError.make({ operation: "capture heap", cause: "failed" })),
          ),
        ),
      );
      yield* Effect.flip(
        probe.profiler.capture(
          ProcessProfileInput.cases.HeapSnapshot.make({
            directory: "/diagnostics",
          }),
        ),
      );

      assert.deepStrictEqual(yield* probe.calls, [
        "mkdir:/diagnostics",
        "heap",
        "remove:/diagnostics/Heap.42.1234.heapsnapshot",
        "disconnect",
      ]);
    }),
  );
});
