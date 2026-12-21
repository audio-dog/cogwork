import * as Effect from "effect/Effect";
import * as ChildProcess from "effect/process/ChildProcess";
import type * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";
import * as Stream from "effect/Stream";

import { DecisionsError } from "./decisions-error.ts";

const deadline = "5 minutes";

export const runCommandWith =
  (spawner: ChildProcessSpawner.ChildProcessSpawner["Service"]) =>
  (label: string, command: string, args: ReadonlyArray<string>, cwd: string) =>
    spawner.spawn(ChildProcess.make(command, [...args], { cwd })).pipe(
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
      Effect.filterOrFail(
        ({ exitCode }) => exitCode === 0,
        ({ exitCode, stderr }) =>
          new DecisionsError({ message: `${label} exited with ${exitCode}: ${stderr.trim()}` }),
      ),
      Effect.map(({ stdout }) => stdout),
    );

export type RunCommand = ReturnType<typeof runCommandWith>;
