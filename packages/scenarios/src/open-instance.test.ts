import { assert, describe, it } from "@effect/vitest";
import { Effect, Schedule } from "effect";

import { openOnUsedPort, openProgram } from "./open-instance-probe.mjs";

const startProgram = () => Effect.sync(openProgram);

const acquireProgram = () =>
  Effect.acquireRelease(startProgram(), ({ close }) => Effect.promise(() => close()));

const awaitEvent = Effect.fn("awaitEvent")(function* (
  { events }: ReturnType<typeof openProgram>,
  event: string,
) {
  return yield* Effect.sync(events).pipe(
    Effect.repeat({
      until: (seen) => seen.includes(event),
      schedule: Schedule.spaced("20 millis"),
      times: 100,
    }),
  );
});

describe("openInstance", () => {
  it.effect("[OI-03] stops with exit code 2 and prepares no instance when the port is in use", () =>
    Effect.gen(function* () {
      const { port, exitCode, errors } = yield* Effect.promise(() => openOnUsedPort());

      assert.strictEqual(exitCode, 2);
      assert.lengthOf(errors, 1);
      assert.include(errors[0], `Port ${port} is in use.`);
    }),
  );

  it.live("[OI-04] reports the open instance, and removes its folder when the app stops", () =>
    Effect.gen(function* () {
      const program = yield* acquireProgram();

      const { text, events } = yield* Effect.promise(() => program.opened);
      assert.deepStrictEqual(events, ["start", "DevTools"]);
      assert.include(text, "The instance is open");
      assert.include(text, `Data folder: ${program.dataFolder}\n`);
      assert.include(text, `Desktop log: ${program.dataFolder}/cache/logs/main.log`);

      program.signals.emit("SIGTERM");
      assert.deepStrictEqual(yield* awaitEvent(program, "SIGTERM"), ["start", "DevTools", "SIGTERM"]);

      program.signals.emit("SIGTERM");
      assert.strictEqual(yield* Effect.promise(() => program.ended), 0);
      assert.deepStrictEqual(program.events().slice(-2), ["stop", "remove"]);
    }),
  );

  it.live.each(["SIGINT", "SIGTERM", "SIGHUP"])("[OI-05] passes on each %s to the app", (signal) =>
    Effect.gen(function* () {
      const program = yield* acquireProgram();

      yield* awaitEvent(program, "start");
      program.signals.emit(signal);
      assert.deepStrictEqual(yield* awaitEvent(program, "SIGTERM"), ["start", "DevTools", "SIGTERM"]);

      program.signals.emit(signal);
      assert.strictEqual(yield* Effect.promise(() => program.ended), 0);
      assert.deepStrictEqual(program.events().slice(2), ["SIGTERM", "SIGTERM", "stop", "remove"]);
    }),
  );
});
