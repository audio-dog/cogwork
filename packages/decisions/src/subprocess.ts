import * as Effect from "effect/Effect";
import * as ChildProcess from "effect/process/ChildProcess";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";
import * as Stream from "effect/Stream";

import { DecisionsError } from "./decisions-error.ts";

const deadline = "5 minutes";

/** The output of a command that exits with 0. `label` names the command in an error. */
export const runCommand = Effect.fn("Decisions.runCommand")(function* (
  label: string,
  command: string,
  args: ReadonlyArray<string>,
  cwd: string,
) {
  const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
  const result = yield* spawner.spawn(ChildProcess.make(command, [...args], { cwd })).pipe(
    Effect.flatMap((handle) =>
      Effect.all(
        {
          stdout: Stream.mkString(Stream.decodeText(handle.stdout)),
          stderr: Stream.mkString(Stream.decodeText(handle.stderr)),
          exitCode: handle.exitCode,
        },
        { concurrency: "unbounded" },
      ),
    ),
    Effect.scoped,
    Effect.mapError((cause) => new DecisionsError({ message: `${label} did not run: ${cause.message}` })),
    Effect.timeoutOrElse({
      duration: deadline,
      orElse: () => new DecisionsError({ message: `${label} did not end in ${deadline}` }),
    }),
  );
  if (result.exitCode === 0) return result.stdout;
  return yield* new DecisionsError({
    message: `${label} exited with ${result.exitCode}: ${result.stderr.trim()}`,
  });
});
