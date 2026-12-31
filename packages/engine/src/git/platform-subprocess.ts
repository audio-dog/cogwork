import * as Effect from "effect/Effect";
import type * as ChildProcess from "effect/process/ChildProcess";
import type { ChildProcessSpawner } from "effect/process/ChildProcessSpawner";
import * as Stream from "effect/Stream";

export const timeoutMessage = (command: string, deadline: string) => `${command} timed out after ${deadline}`;

export const captureWith = (spawner: ChildProcessSpawner["Service"]) => (command: ChildProcess.Command) =>
  spawner.spawn(command).pipe(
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
  );
