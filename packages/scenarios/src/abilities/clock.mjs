import { existsSync } from "node:fs";
import { chmod, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { Effect, Schedule } from "effect";

import { ability } from "../ability.mjs";
import { appliedFileOf, clockFileOf, daemonIdFileOf, now, readOffset, writeOffset } from "../clock.mjs";

export const preload = pathToFileURL(path.join(import.meta.dirname, "../clock-preload.mjs")).href;

const unitMilliseconds = { days: 86_400_000, hours: 3_600_000, minutes: 60_000, seconds: 1000 };

const moveDeadline = "10 seconds";

const windowClocks = new WeakMap();

const isoTime = (file) => new Date(now(file)).toISOString();

const startOffsetOf = (startTime) => {
  const start = new Date(startTime);
  const isUtcTime =
    !Number.isNaN(start.getTime()) &&
    [startTime, startTime.replace(/Z$/, ".000Z")].includes(start.toISOString());
  if (!isUtcTime)
    throw new Error(
      `The option \`startTime\` is an ISO time in UTC, for example "2026-12-14T09:51:00Z". It is ${JSON.stringify(startTime)}.`,
    );
  return start.getTime() - Date.now();
};

const millisecondsOf = (amounts) => {
  const wrong = Object.entries(amounts).find(
    ([unit, amount]) => !Object.hasOwn(unitMilliseconds, unit) || !(Number.isFinite(amount) && amount >= 0),
  );
  if (wrong !== undefined)
    throw new Error(
      `\`moveClock\` takes days, hours, minutes and seconds, each a number of 0 or more. It got ${wrong[0]}: ${wrong[1]}.`,
    );
  const milliseconds = Math.round(
    Object.entries(amounts).reduce((sum, [unit, amount]) => sum + amount * unitMilliseconds[unit], 0),
  );
  if (milliseconds === 0) throw new Error("`moveClock` moves the clock forward, and it got a time of 0.");
  return milliseconds;
};

/**
 * Writes `clock.json` and the wrapper that starts a Node program with the clock of the instance.
 *
 * @param {string} folder The instance folder.
 * @param {string} node The Node binary that the wrapper starts.
 * @param {number} offsetMillis
 */
export const writeClock = async (folder, node, offsetMillis) => {
  const file = clockFileOf(folder);
  writeOffset(file, offsetMillis);
  const wrapper = path.join(folder, "clock-node");
  // `tsx` gives its own flags of Node to the engine process, and not the flags that it got. So the
  // script goes in `NODE_OPTIONS`.
  await writeFile(
    wrapper,
    `#!/bin/sh\nCOGWORK_SCENARIO_DAEMON_ID_FILE='${daemonIdFileOf(folder)}' NODE_OPTIONS='--import=${preload}' exec '${node}' "$@"\n`,
  );
  await chmod(wrapper, 0o755);
  return { COGWORK_NODE: wrapper, COGWORK_SCENARIO_CLOCK: file };
};

/**
 * Moves the clock of a daemon that runs, and waits until each timer that is due ended.
 *
 * @param {string} file The path of `clock.json`.
 * @param {number} offsetMillis
 */
export const moveDaemon = (file, offsetMillis) => {
  writeOffset(file, offsetMillis);
  const applied = appliedFileOf(file);
  return Effect.sync(() => existsSync(applied) && readOffset(applied) >= offsetMillis).pipe(
    Effect.repeat({ until: (isApplied) => isApplied, schedule: Schedule.spaced("20 millis") }),
    Effect.timeoutOrElse({
      duration: moveDeadline,
      orElse: () => Effect.fail(new Error(`The daemon did not move its clock within ${moveDeadline}.`)),
    }),
    Effect.runPromise,
  );
};

export default ability({
  prepare: async (instance, { live, startTime }) => {
    const offset = live === undefined && startTime !== undefined ? startOffsetOf(startTime) : 0;
    const variables = await writeClock(instance.folder, instance.env.COGWORK_NODE, offset);
    instance.env = { ...instance.env, ...variables };
  },
  onStart: async (app, { instance, live }) => {
    if (live !== undefined) return;
    // The clock is of the browser context, so a window that opens later gets the time and each move.
    const { clock } = app.context();
    windowClocks.set(instance, clock);
    app.on("close", () => windowClocks.delete(instance));
    await clock.install({ time: now(clockFileOf(instance.folder)) });
  },
  verbs: ({ instance, live }) => {
    const file = clockFileOf(instance.folder);
    return {
      now: () => isoTime(file),
      moveClock: async (amounts) => {
        if (live !== undefined)
          throw new Error(
            "`moveClock` does nothing in a live run: a real Harness uses the real time (AS-2323).",
          );
        const milliseconds = millisecondsOf(amounts);
        const offset = readOffset(file) + milliseconds;
        const windowClock = windowClocks.get(instance);
        if (windowClock === undefined) {
          writeOffset(file, offset);
          return isoTime(file);
        }
        await moveDaemon(file, offset);
        await windowClock.fastForward(milliseconds);
        return isoTime(file);
      },
    };
  },
});
