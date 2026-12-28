import { Effect, Schedule } from "effect";

/**
 * @param {() => boolean | Promise<boolean>} holds
 * @param {import("effect").Duration.Input} deadline
 * @param {string} problem The start of the message of the error, for example "The window did not show".
 */
export const waitUntil = (holds, deadline, problem) =>
  Effect.promise(async () => holds()).pipe(
    Effect.repeat({ until: (isDone) => isDone, schedule: Schedule.spaced("20 millis") }),
    Effect.timeoutOrElse({
      duration: deadline,
      orElse: () => Effect.fail(new Error(`${problem} within ${deadline}.`)),
    }),
    Effect.asVoid,
    Effect.runPromise,
  );
