import type * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as ChildProcess from "effect/process/ChildProcess";
import { ChildProcessSpawner } from "effect/process/ChildProcessSpawner";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";

export class HarnessCommandError extends Schema.TaggedError<HarnessCommandError>()("HarnessCommandError", {
  reason: Schema.Literals(["spawn", "timeout"]),
  command: Schema.String,
  cause: Schema.optional(Schema.Defect()),
}) {}

/**
 * A Harness CLI that a Claude Code session started must not join that session, and it must not get
 * a credential from the environment of this process.
 */
const cleanEnvironment = (overrides: Record<string, string>) => {
  const inherited = Object.entries(process.env).filter(
    ([name]) => !/^(CLAUDE|ANTHROPIC|CODEX|OPENAI|CURSOR_API)/u.test(name),
  );
  return { ...Object.fromEntries(inherited), ...overrides };
};

export interface HarnessCommand {
  readonly command: string;
  readonly args: ReadonlyArray<string>;
  readonly env: Record<string, string>;
  readonly cwd: string;
  readonly deadline: Duration.Input;
}

export const makeHarnessProcess = (input: HarnessCommand, stdin: "pipe" | "ignore") =>
  ChildProcess.make(input.command, [...input.args], {
    cwd: input.cwd,
    env: cleanEnvironment(input.env),
    extendEnv: false,
    forceKillAfter: "3 seconds",
    stdin,
  });

/** Runs a Harness CLI to its end, with no input, and returns its exit code and its output. */
export const runHarnessCommand = Effect.fn("runHarnessCommand")(function* (input: HarnessCommand) {
  const spawner = yield* ChildProcessSpawner;
  const label = `${input.command} ${input.args.join(" ")}`;
  return yield* spawner.spawn(makeHarnessProcess(input, "ignore")).pipe(
    Effect.flatMap((handle) =>
      Effect.all(
        {
          stdout: Stream.mkString(Stream.decodeText(handle.stdout)),
          stderr: Stream.mkString(Stream.decodeText(handle.stderr)),
          exitCode: Effect.map(handle.exitCode, Number),
        },
        { concurrency: "unbounded" },
      ),
    ),
    Effect.scoped,
    Effect.mapError((cause) => new HarnessCommandError({ reason: "spawn", command: label, cause })),
    Effect.timeoutOrElse({
      duration: input.deadline,
      orElse: () => Effect.fail(new HarnessCommandError({ reason: "timeout", command: label })),
    }),
  );
});
