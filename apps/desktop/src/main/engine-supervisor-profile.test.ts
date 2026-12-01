import { ProcessProfileInput, ProcessProfileResponse } from "@cogwork/process-diagnostics";
import { assert, describe, it } from "@effect/vitest";
import { Effect, Fiber, PlatformError } from "effect";

import { EngineSupervisor } from "./engine-supervisor";
import {
  FakeChild,
  options,
  supervisorTestLayer,
  SystemErrorReason,
  yieldUntil,
} from "./engine-supervisor-fixtures";

describe("EngineSupervisor", () => {
  it.live("captures a live daemon profile through file descriptors", () => {
    const child = new FakeChild();
    child.onSend = (request) =>
      child.respond(
        ProcessProfileResponse.cases.ProcessProfileCompleted.make({
          requestId: request.requestId,
          path: "/diagnostics/CPU.1234.cpuprofile",
        }),
      );

    return Effect.gen(function* () {
      const supervisor = yield* EngineSupervisor;
      yield* supervisor.start;
      const path = yield* supervisor.captureProfile(
        ProcessProfileInput.cases.CpuProfile.make({
          directory: "/diagnostics",
          durationMillis: 0,
        }),
      );

      assert.strictEqual(path, "/diagnostics/CPU.1234.cpuprofile");
      assert.lengthOf(child.messages, 1);
    }).pipe(Effect.provide(supervisorTestLayer(options({ spawn: () => child }))));
  });

  it.live("reports close details when the daemon exits during profile capture", () => {
    const child = new FakeChild();

    return Effect.gen(function* () {
      const supervisor = yield* EngineSupervisor;
      yield* supervisor.start;
      const capture = yield* supervisor
        .captureProfile(
          ProcessProfileInput.cases.HeapSnapshot.make({
            directory: "/diagnostics",
          }),
        )
        .pipe(Effect.flip, Effect.forkChild({ startImmediately: true }));
      yield* yieldUntil(() => child.messages.length === 1);
      child.stdout.end();
      child.stderr.end();
      child.close(137);

      const error = yield* Fiber.join(capture);
      assert.strictEqual(error.operation, "capture daemon profile");
      assert.strictEqual(error.cause, "Engine closed during profile capture (code 137)");
    }).pipe(Effect.provide(supervisorTestLayer(options({ maxRestarts: 0, spawn: () => child }))));
  });

  it.live("fails profile capture when the response descriptor closes", () => {
    const child = new FakeChild();

    return Effect.gen(function* () {
      const supervisor = yield* EngineSupervisor;
      yield* supervisor.start;
      child.closeProfileResponses();
      yield* Effect.yieldNow;

      const error = yield* supervisor
        .captureProfile(
          ProcessProfileInput.cases.HeapSnapshot.make({
            directory: "/diagnostics",
          }),
        )
        .pipe(Effect.flip);

      assert.strictEqual(error.operation, "capture daemon profile");
      assert.strictEqual(error.cause, "Profile response stream closed");
    }).pipe(Effect.provide(supervisorTestLayer(options({ spawn: () => child }))));
  });

  it.live("rejects oversized profile responses", () => {
    const child = new FakeChild();
    child.onSend = (request) =>
      child.respond(
        ProcessProfileResponse.cases.ProcessProfileFailed.make({
          requestId: request.requestId,
          message: "x".repeat(16_385),
        }),
      );

    return Effect.gen(function* () {
      const supervisor = yield* EngineSupervisor;
      yield* supervisor.start;

      const error = yield* supervisor
        .captureProfile(
          ProcessProfileInput.cases.HeapSnapshot.make({
            directory: "/diagnostics",
          }),
        )
        .pipe(Effect.flip);

      assert.strictEqual(error.operation, "capture daemon profile");
      assert.strictEqual(error.cause, "Profile response stream closed");
    }).pipe(Effect.provide(supervisorTestLayer(options({ spawn: () => child }))));
  });

  it.live("gives each serialized profile capture its full timeout", () => {
    const child = new FakeChild();
    child.onSend = (request) =>
      Effect.sleep("600 millis").pipe(
        Effect.andThen(
          child.respond(
            ProcessProfileResponse.cases.ProcessProfileCompleted.make({
              requestId: request.requestId,
              path: `/diagnostics/${request.requestId}.cpuprofile`,
            }),
          ),
        ),
      );
    const input = ProcessProfileInput.cases.CpuProfile.make({ directory: "/diagnostics", durationMillis: 0 });

    return Effect.gen(function* () {
      const supervisor = yield* EngineSupervisor;
      yield* supervisor.start;

      const paths = yield* Effect.all([supervisor.captureProfile(input), supervisor.captureProfile(input)], {
        concurrency: "unbounded",
      });

      assert.deepStrictEqual(paths, ["/diagnostics/1234:0.cpuprofile", "/diagnostics/1234:1.cpuprofile"]);
    }).pipe(
      Effect.provide(supervisorTestLayer(options({ profileCaptureTimeout: "1 second", spawn: () => child }))),
    );
  });

  it.live("fails profile capture when the request write fails", () => {
    const child = new FakeChild();
    child.onSend = () =>
      Effect.fail(
        PlatformError.systemError(
          SystemErrorReason.Unknown({
            module: "ChildProcess",
            method: "send",
            description: "send failed",
          }),
        ),
      );

    return Effect.gen(function* () {
      const supervisor = yield* EngineSupervisor;
      yield* supervisor.start;
      const error = yield* supervisor
        .captureProfile(
          ProcessProfileInput.cases.HeapSnapshot.make({
            directory: "/diagnostics",
          }),
        )
        .pipe(Effect.flip);

      assert.strictEqual(error.cause, "Profile request stream closed");
    }).pipe(Effect.provide(supervisorTestLayer(options({ spawn: () => child }))));
  });
});
