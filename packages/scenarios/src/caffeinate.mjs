import { Effect, Schedule } from "effect";

import { isRunning } from "./is-running.mjs";

/** @param {ReadonlyArray<string>} args */
export default (args) => {
  const option = args.indexOf("-w");
  const watched = option === -1 ? process.pid : Number(args[option + 1]);
  return Effect.sync(() => isRunning(watched)).pipe(
    Effect.repeat({ while: (runs) => runs, schedule: Schedule.spaced("200 millis") }),
    Effect.runPromise,
  );
};
