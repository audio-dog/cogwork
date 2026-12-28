import { assert, describe, it } from "@effect/vitest";
import { Clock, Effect } from "effect";

import { moveDaemon } from "./abilities/clock.mjs";
import { commandReportsMove, runThroughTsx, startTimers } from "./clock-probe.mjs";
import { writeOffset } from "./clock.mjs";

const minute = 60_000;

const startProgram = () => Effect.promise(startTimers);

const acquireTimers = () => Effect.acquireRelease(startProgram(), ({ end }) => Effect.promise(end));

describe("the clock of the daemon", () => {
  it.live("[AS-2305] ends each timer that is due after a move one time, and keeps the others", () =>
    Effect.gen(function* () {
      const { file, report } = yield* acquireTimers();
      const before = yield* Effect.promise(report);
      assert.deepStrictEqual(before.ended, []);

      yield* Effect.promise(() => moveDaemon(file, 61 * minute));
      const moved = yield* Effect.promise(report);
      const dueAfterTheMove = ["each 20 minutes", "50 minutes", "TimeoutError", "60 minutes"];
      assert.deepStrictEqual(moved.ended, dueAfterTheMove);
      const time = yield* Clock.currentTimeMillis;
      assert.approximately(moved.now, time + 61 * minute, 10_000);
      assert.approximately(moved.created, time + 61 * minute, 10_000);

      yield* Effect.promise(() => moveDaemon(file, 63 * minute));
      assert.deepStrictEqual((yield* Effect.promise(report)).ended, [...dueAfterTheMove, "62 minutes"]);
    }),
  );

  it.live("[AS-2305] refuses a smaller difference with one line, and the time does not go back", () =>
    Effect.gen(function* () {
      const { file, report, end } = yield* acquireTimers();
      yield* Effect.promise(() => moveDaemon(file, 10 * minute));
      const before = yield* Effect.promise(report);

      writeOffset(file, 5 * minute);
      // The script reads the file many times in this time.
      yield* Effect.sleep("500 millis");
      const after = yield* Effect.promise(report);
      assert.isAtLeast(after.now, before.now);
      assert.deepStrictEqual(after.ended, []);
      assert.strictEqual(
        yield* Effect.promise(end),
        "The clock of the instance only goes forward: it keeps the difference 600000 ms and refuses 300000 ms.\n",
      );
    }),
  );

  it.live("[AS-2337] reports no move from a command of the CLI, so `moveClock` waits for the daemon", () =>
    Effect.gen(function* () {
      assert.isFalse(yield* Effect.promise(commandReportsMove));
    }),
  );

  it.live(
    "[AS-2305, AS-2319] is in the process that `tsx` starts, whose ID it reports, and not in a program of it",
    () =>
      Effect.gen(function* () {
        const engine = yield* Effect.promise(() => runThroughTsx(61 * minute));
        const time = yield* Clock.currentTimeMillis;
        assert.approximately(engine.now, time + 61 * minute, 30_000);
        assert.strictEqual(engine.reportedId, engine.id);
        assert.notInclude(engine.variablesOfProgram, "NODE_OPTIONS");
        assert.notInclude(engine.variablesOfProgram, "COGWORK_SCENARIO_DAEMON_ID_FILE");
      }),
  );
});
