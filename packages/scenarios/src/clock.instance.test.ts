import { assert, describe, it } from "@effect/vitest";
import { Clock, DateTime, Effect } from "effect";

import { acquireCogwork } from "./acquire-cogwork.ts";
import { commentTimes } from "./clock-probe.mjs";
import { liveHarness } from "./start-cogwork-probe.mjs";
import { type Cogwork, startCogwork } from "./start-cogwork.mjs";

const minute = 60_000;

const timeOf = (iso: string) => DateTime.toEpochMillis(DateTime.makeUnsafe(iso));

const windowTime = ({ window }: Cogwork) => Effect.promise(() => window.evaluate<number>("Date.now()"));

const daemonStatus = ({ send }: Cogwork) => Effect.promise(() => send("GetStatus"));

const rejectionOf = <A>(start: () => Promise<A>) =>
  Effect.promise(start).pipe(
    Effect.as({ message: "It did not reject." }),
    Effect.catchDefect(Effect.succeed),
  );

const assertInMinuteAfter = (time: number, start: number) => {
  assert.isAtLeast(time, start);
  assert.isBelow(time, start + minute);
};

const checkStart = Effect.fn("checkStart")(function* (cogwork: Cogwork, start: number) {
  assertInMinuteAfter((yield* daemonStatus(cogwork)).startedAtMillis, start);
  assertInMinuteAfter(yield* windowTime(cogwork), start);
});

const refusedMoves = [
  { move: {}, message: "`moveClock` moves the clock forward, and it got a time of 0." },
  { move: { minutes: 0 }, message: "`moveClock` moves the clock forward, and it got a time of 0." },
  {
    move: { hours: 2, minutes: -1 },
    message:
      "`moveClock` takes days, hours, minutes and seconds, each a number of 0 or more. It got minutes: -1.",
  },
  {
    move: { weeks: 1 },
    message:
      "`moveClock` takes days, hours, minutes and seconds, each a number of 0 or more. It got weeks: 1.",
  },
];

const checkMove = Effect.fn("checkMove")(function* (cogwork: Cogwork) {
  const { github, moveClock } = cogwork;
  const pull = yield* Effect.promise(() => github.openPullRequest({ title: "A change", branch: "change" }));
  const before = yield* windowTime(cogwork);
  const moved = timeOf(yield* Effect.promise(() => moveClock({ minutes: 61 })));

  assertInMinuteAfter(yield* windowTime(cogwork), before + 61 * minute);
  const status = yield* daemonStatus(cogwork);
  assert.isAtLeast(status.uptimeMillis, 61 * minute);
  assert.strictEqual(status.health, "running");

  github.comment(pull.number, { author: "ada", body: "Later" });
  const [commented] = yield* Effect.promise(() => commentTimes(github, pull.number));
  assertInMinuteAfter(timeOf(String(commented)), moved);
  assertInMinuteAfter(timeOf(cogwork.now()), moved);
});

describe("the clock of an instance", () => {
  it.live("[AS-2305] starts at `startTime`, and moves the daemon, the window and the fake GitHub", () =>
    Effect.gen(function* () {
      const cogwork = yield* acquireCogwork({ startTime: "2026-12-14T09:51:00Z" });
      yield* checkStart(cogwork, timeOf("2026-12-14T09:51:00Z"));
      for (const { move, message } of refusedMoves) {
        assert.propertyVal(yield* rejectionOf(() => cogwork.moveClock(move)), "message", message);
      }
      yield* checkMove(cogwork);
    }),
  );

  it.live("[AS-2305] starts at 16 December 2026, 10:00 UTC with no option", () =>
    Effect.gen(function* () {
      yield* checkStart(yield* acquireCogwork(), timeOf("2026-12-16T10:00:00Z"));
    }),
  );

  it.live("[AS-2305] has the real time in a live run, and refuses a move", () =>
    Effect.gen(function* () {
      const start = yield* Clock.currentTimeMillis;
      const cogwork = yield* acquireCogwork({ live: liveHarness, startTime: "2026-12-14T09:51:00Z" });
      yield* checkStart(cogwork, start);
      assert.propertyVal(
        yield* rejectionOf(() => cogwork.moveClock({ minutes: 61 })),
        "message",
        "`moveClock` does nothing in a live run: a real Harness uses the real time (AS-2323).",
      );
      assert.isBelow(yield* windowTime(cogwork), start + 61 * minute);
    }),
  );

  it.live.each(["16 December 2026", "2026-12-14T09:51:00", "2026-02-30T09:51:00Z"])(
    "[AS-2305] does not start at a time of a different form: %s",
    (startTime) =>
      Effect.gen(function* () {
        const defect = yield* rejectionOf(() => startCogwork({ startTime }));
        assert.propertyVal(
          defect,
          "message",
          `The option \`startTime\` is an ISO time in UTC, for example "2026-12-14T09:51:00Z". It is "${startTime}".`,
        );
      }),
  );
});
