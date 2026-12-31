import * as Effect from "effect/Effect";
import type * as ChildProcess from "effect/process/ChildProcess";
import type { ChildProcessSpawner } from "effect/process/ChildProcessSpawner";
import * as Stream from "effect/Stream";

export const timeoutMessage = (command: string, deadline: string) => `${command} timed out after ${deadline}`;

const readPrefix = <E>(output: Stream.Stream<Uint8Array, E>, maxBytes: number) =>
  output.pipe(
    Stream.runFold(
      () => ({ text: "", bytes: 0, decoder: new TextDecoder() }),
      ({ text, bytes, decoder }, chunk) => ({
        text: text + decoder.decode(chunk.subarray(0, Math.max(0, maxBytes - bytes)), { stream: true }),
        bytes: bytes + chunk.length,
        decoder,
      }),
    ),
    Effect.map(({ text, bytes, decoder }) => ({ text: text + decoder.decode(), bytes })),
  );

export const captureWith =
  (spawner: ChildProcessSpawner["Service"]) =>
  (command: ChildProcess.Command, maxStdoutBytes = Number.POSITIVE_INFINITY) =>
    spawner.spawn(command).pipe(
      Effect.flatMap((handle) =>
        Effect.all(
          {
            stdout: readPrefix(handle.stdout, maxStdoutBytes),
            stderr: Stream.mkString(Stream.decodeText(handle.stderr)),
            exitCode: handle.exitCode,
          },
          { concurrency: "unbounded" },
        ),
      ),
      Effect.map(({ stdout, ...ended }) => ({ ...ended, stdout: stdout.text, stdoutBytes: stdout.bytes })),
      Effect.scoped,
    );
