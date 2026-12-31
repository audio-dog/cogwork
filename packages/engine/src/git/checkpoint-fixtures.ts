import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Path from "effect/Path";
import * as ChildProcess from "effect/process/ChildProcess";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";
import * as Result from "effect/Result";
import * as Stream from "effect/Stream";
import * as SubscriptionRef from "effect/SubscriptionRef";

import * as CheckpointCapture from "./checkpoint-capture";
import {
  commandText,
  executeFixtureCommand,
  gitFixtureEnvironment,
  shell,
  testLayer,
} from "./platform-fixtures";

export class CaptureCommands extends Context.Service<
  CaptureCommands,
  SubscriptionRef.SubscriptionRef<ReadonlyArray<string>>
>()("@cogwork/engine/git/checkpoint-fixtures/CaptureCommands") {
  static readonly layer = Layer.effect(CaptureCommands, SubscriptionRef.make<ReadonlyArray<string>>([]));
}

const recordedText = (command: ChildProcess.Command) =>
  ChildProcess.isStandardCommand(command)
    ? `${command.options.cwd}$ ${commandText(command)}`
    : commandText(command);

const recordingSpawnerLayer = Layer.effect(
  ChildProcessSpawner.ChildProcessSpawner,
  Effect.gen(function* () {
    const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
    const commands = yield* CaptureCommands;
    return ChildProcessSpawner.make((command) =>
      SubscriptionRef.update(commands, (current) => [...current, recordedText(command)]).pipe(
        Effect.andThen(spawner.spawn(command)),
      ),
    );
  }),
);

export const checkpointLayer = CheckpointCapture.layer.pipe(
  Layer.provide(recordingSpawnerLayer),
  Layer.provideMerge(Layer.merge(testLayer, CaptureCommands.layer)),
);

export const awaitCommand = Effect.fn("test.awaitCommand")(function* (repository: string, text: string) {
  yield* SubscriptionRef.changes(yield* CaptureCommands).pipe(
    Stream.filter((commands) =>
      commands.some((command) => command.startsWith(`${repository}$ `) && command.includes(text)),
    ),
    Stream.runHead,
  );
});

export const gitOutput = Effect.fn("test.gitOutput")(function* (
  repository: string,
  ...args: ReadonlyArray<string>
) {
  const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
  const output = yield* spawner.string(
    ChildProcess.make("git", [...args], { cwd: repository, env: gitFixtureEnvironment }),
  );
  return output.trimEnd();
});

export const filesOf = (repository: string, commit: string) =>
  gitOutput(repository, "ls-tree", "-r", "--name-only", commit).pipe(
    Effect.map((names) => names.split("\n")),
  );

export const parentsOf = (repository: string, commit: string) =>
  gitOutput(repository, "log", "--no-walk", "--format=%P", commit).pipe(
    Effect.map((parents) => parents.split(" ").filter(Boolean)),
  );

export const refsOf = (repository: string) => gitOutput(repository, "for-each-ref", "refs/cogwork");

export const checkpointFixture = Effect.fn("test.checkpointFixture")(function* () {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const root = yield* fs.realPath(yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-checkpoint-" }));
  const repository = path.join(root, "repository");
  yield* executeFixtureCommand(root, "git init -q -b main repository");
  yield* shell(
    root,
    repository,
    "echo ignored.txt > .gitignore && echo base > tracked.txt && git add -A && git commit -qm base",
  );
  return {
    root,
    repository,
    run: (script: string) => shell(root, repository, script),
  };
});

export const capture = Effect.fn("test.capture")(function* (
  repository: string,
  ref: CheckpointCapture.CheckpointRef,
  previousRef?: CheckpointCapture.CheckpointRef,
) {
  const checkpoints = yield* CheckpointCapture.CheckpointCapture;
  const [entry] = yield* checkpoints.captureFolder({ repositories: [repository], ref, previousRef });
  if (entry === undefined) return yield* Effect.die("the capture gave no entry");
  return (yield* Effect.fromResult(entry.result)).commit;
});

export const failureReason = (entry: CheckpointCapture.RepositoryCheckpoint | undefined) =>
  entry !== undefined && Result.isFailure(entry.result) ? entry.result.failure.reason : "no failure";

export const first = "refs/cogwork/checkpoints/thread/0";
export const second = "refs/cogwork/checkpoints/thread/1";
export const otherThread = "refs/cogwork/checkpoints/other/0";
