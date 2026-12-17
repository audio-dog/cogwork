import * as Effect from "effect/Effect";
import * as ChildProcess from "effect/process/ChildProcess";
import { ChildProcessSpawner } from "effect/process/ChildProcessSpawner";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";

export class CheckpointError extends Schema.TaggedError<CheckpointError>()("CheckpointError", {
  operation: Schema.Literals(["capture", "diff", "restore", "delete"]),
  reason: Schema.Literals(["timeout", "git-failed", "missing-checkpoint"]),
  repository: Schema.String,
  command: Schema.String,
  message: Schema.String,
}) {}

export type CheckpointOperation = CheckpointError["operation"];

export interface GitCall {
  readonly args: ReadonlyArray<string>;
  readonly env?: Record<string, string>;
  readonly successfulExitCodes?: ReadonlyArray<number>;
}

const gitCommandDeadline = "5 minutes";

// A fsmonitor daemon or a split index of the person must not change because Cogwork reads the folder.
const isolationConfig = ["-c", "core.fsmonitor=false", "-c", "core.splitIndex=false"];

export const gitRunner = Effect.fnUntraced(function* (operation: CheckpointOperation, repository: string) {
  const spawner = yield* ChildProcessSpawner;
  const failure = (command: string, reason: CheckpointError["reason"], message: string) =>
    new CheckpointError({ operation, reason, repository, command, message });

  return (call: GitCall) => {
    const command = `git ${call.args.join(" ")}`;
    const successfulExitCodes = call.successfulExitCodes ?? [0];
    return spawner
      .spawn(
        ChildProcess.make("git", [...isolationConfig, ...call.args], {
          cwd: repository,
          env: { LC_ALL: "C", ...call.env },
          extendEnv: true,
        }),
      )
      .pipe(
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
        Effect.mapError((cause) => failure(command, "git-failed", String(cause))),
        Effect.timeoutOrElse({
          duration: gitCommandDeadline,
          orElse: () => Effect.fail(failure(command, "timeout", `no result after ${gitCommandDeadline}`)),
        }),
        Effect.filterOrFail(
          (result) => successfulExitCodes.includes(result.exitCode),
          (result) => failure(command, "git-failed", result.stderr.trim() || `exit code ${result.exitCode}`),
        ),
      );
  };
});

export type GitRunner = Effect.Success<ReturnType<typeof gitRunner>>;
