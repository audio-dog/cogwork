import * as NodeChildProcessSpawner from "@effect/platform-node/NodeChildProcessSpawner";
import * as NodeFileSystem from "@effect/platform-node/NodeFileSystem";
import * as NodePath from "@effect/platform-node/NodePath";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert } from "@effect/vitest";
import * as Context from "effect/Context";
import * as Data from "effect/Data";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Latch from "effect/Latch";
import * as Layer from "effect/Layer";
import * as Logger from "effect/Logger";
import * as MutableRef from "effect/MutableRef";
import * as Path from "effect/Path";
import * as PlatformError from "effect/PlatformError";
import * as ChildProcess from "effect/process/ChildProcess";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";
import * as Redacted from "effect/Redacted";
import * as Ref from "effect/Ref";
import * as Sink from "effect/Sink";
import * as Stream from "effect/Stream";

import * as Git from "./git";
import { gitLayer } from "./platform";
import { SetupSandbox } from "./platform-setup-sandbox";
import { worktreeFsLayer } from "./platform-worktree-fs";
import * as WorktreeFs from "./worktree-fs";

const { Exited } = Data.taggedEnum<ChildProcessSpawner.ExitStatus>();

const interruptionGate = Latch.makeUnsafe();

export const gitFixtureEnvironment = {
  GIT_CONFIG_GLOBAL: "/dev/null",
  GIT_CONFIG_SYSTEM: "/dev/null",
  GIT_AUTHOR_NAME: "cogwork-test",
  GIT_AUTHOR_EMAIL: "cogwork-test@invalid",
  GIT_COMMITTER_NAME: "cogwork-test",
  GIT_COMMITTER_EMAIL: "cogwork-test@invalid",
};

const withGitFixtureEnvironment = (command: ChildProcess.Command) => {
  if (!ChildProcess.isStandardCommand(command)) return ChildProcess.setEnv(command, gitFixtureEnvironment);
  return ChildProcess.make(command.command, command.args, {
    ...command.options,
    env: { ...gitFixtureEnvironment, ...command.options.env },
    extendEnv: true,
  });
};

const nodeSpawnerLayer = NodeChildProcessSpawner.layer.pipe(
  Layer.provide(Layer.merge(NodeFileSystem.layer, NodePath.layer)),
);

const gitFixtureSpawnerLayer: Layer.Layer<ChildProcessSpawner.ChildProcessSpawner> = Layer.effect(
  ChildProcessSpawner.ChildProcessSpawner,
  Effect.map(ChildProcessSpawner.ChildProcessSpawner, (spawner) =>
    ChildProcessSpawner.make((command) => spawner.spawn(withGitFixtureEnvironment(command))),
  ),
).pipe(Layer.provide(nodeSpawnerLayer));

export const testLayer: Layer.Layer<
  Git.Git | ChildProcessSpawner.ChildProcessSpawner | FileSystem.FileSystem | Path.Path
> = gitLayer.pipe(
  Layer.provideMerge(Layer.mergeAll(gitFixtureSpawnerLayer, NodeFileSystem.layer, NodePath.layer)),
);

export const processHandle = (
  exitCode: Effect.Effect<ChildProcessSpawner.ExitCode>,
  stdout: Stream.Stream<Uint8Array> = Stream.empty,
  stderr: Stream.Stream<Uint8Array> = Stream.empty,
) =>
  ChildProcessSpawner.makeHandle({
    pid: ChildProcessSpawner.ProcessId(1),
    stdin: Sink.drain,
    stdout,
    stderr,
    all: Stream.empty,
    exitCode,
    exitStatus: Effect.map(exitCode, (code) => Exited({ code })),
    isRunning: Effect.succeed(true),
    kill: () => Effect.void,
    getInputFd: () => Sink.drain,
    getOutputFd: () => Stream.empty,
    unref: Effect.as(Effect.void, Effect.void),
  });

export const commandText = (command: ChildProcess.Command) => {
  if (!ChildProcess.isStandardCommand(command)) return "unsupported command";
  return [
    command.command,
    ...command.args.map((word) => (Redacted.isRedacted(word) ? "<redacted>" : word)),
  ].join(" ");
};

const textOutput = (value: string) => Stream.make(new TextEncoder().encode(value));
export const exitedProcess = (exitCode: number, stdout = "", stderr = "") =>
  processHandle(
    Effect.succeed(ChildProcessSpawner.ExitCode(exitCode)),
    stdout ? textOutput(stdout) : Stream.empty,
    stderr ? textOutput(stderr) : Stream.empty,
  );

const failedTargetedFetchResponses = new Map([
  ["fetch", () => exitedProcess(1, "", "fetch failed")],
  [
    "for-each-ref",
    (oldObjectId: string) => exitedProcess(0, `${oldObjectId}\trefs/remotes/origin/707-fix\n`),
  ],
  ["ls-remote", () => exitedProcess(0, `${"2".repeat(40)}\trefs/heads/main\n`)],
  ["update-ref", () => exitedProcess(1, "", "ref changed")],
]);

export const failedTargetedFetchProcess = (oldObjectId: string, command: string) =>
  failedTargetedFetchResponses.get(command.split(" ")[1] ?? "")?.(oldObjectId) ??
  exitedProcess(1, "", "unexpected command");

export const hangingSpawnerLayer = Layer.succeed(
  ChildProcessSpawner.ChildProcessSpawner,
  ChildProcessSpawner.make(() =>
    Effect.succeed(processHandle(Effect.map(interruptionGate.await, () => ChildProcessSpawner.ExitCode(0)))),
  ),
);

const platformDependenciesWithSpawner = (spawner: ChildProcessSpawner.ChildProcessSpawner["Service"]) =>
  Layer.mergeAll(
    Layer.succeed(ChildProcessSpawner.ChildProcessSpawner, spawner),
    FileSystem.layerNoop({}),
    Path.layer,
  );

export const gitLayerWithSpawner = (spawner: ChildProcessSpawner.ChildProcessSpawner["Service"]) =>
  gitLayer.pipe(Layer.provide(platformDependenciesWithSpawner(spawner)));

export class GitCommands extends Context.Service<GitCommands, Ref.Ref<ReadonlyArray<string>>>()(
  "@cogwork/engine/git/platform-fixtures/GitCommands",
) {
  static readonly layer = Layer.effect(GitCommands, Ref.make<ReadonlyArray<string>>([]));
}

export class GitLogProbe extends Context.Service<GitLogProbe, Ref.Ref<ReadonlyArray<unknown>>>()(
  "@cogwork/engine/git/platform-fixtures/GitLogProbe",
) {
  static readonly layer = Layer.effect(GitLogProbe, Ref.make<ReadonlyArray<unknown>>([]));
  static readonly captureLayer = Logger.layer([
    Effect.map(GitLogProbe, (entries) =>
      Logger.make<unknown, void>(({ message }) =>
        MutableRef.update(entries.ref, (current) => [...current, message]),
      ),
    ),
  ]).pipe(Layer.provideMerge(GitLogProbe.layer));
}

const recordCommand = (commands: Ref.Ref<ReadonlyArray<string>>, text: string) =>
  Ref.update(commands, (current) => [...current, text]).pipe(Effect.as(text));

const recordedSpawnerLayer = (handleFor: (command: string) => ChildProcessSpawner.ChildProcessHandle) =>
  Layer.effect(
    ChildProcessSpawner.ChildProcessSpawner,
    Effect.map(GitCommands, (commands) =>
      ChildProcessSpawner.make((command) =>
        recordCommand(commands, commandText(command)).pipe(Effect.map(handleFor)),
      ),
    ),
  ).pipe(Layer.provideMerge(GitCommands.layer));

export const recordedGitLayer = (handleFor: (command: string) => ChildProcessSpawner.ChildProcessHandle) =>
  gitLayer.pipe(
    Layer.provideMerge(Layer.mergeAll(recordedSpawnerLayer(handleFor), FileSystem.layerNoop({}), Path.layer)),
  );

export const interruptedGitLayer = () =>
  recordedGitLayer((text) =>
    processHandle(
      text.endsWith(" --abort")
        ? Effect.succeed(ChildProcessSpawner.ExitCode(0))
        : Effect.sleep("1 hour").pipe(Effect.as(ChildProcessSpawner.ExitCode(0))),
    ),
  );

const unconfinedSetupSandboxLayer = Layer.succeed(SetupSandbox, {
  confine: (_operation, worktree, [command, ...args]) =>
    Effect.succeed(ChildProcess.make(command, args, { cwd: worktree })),
});

export const unconfinedWorktreeFsLayer = worktreeFsLayer.pipe(Layer.provide(unconfinedSetupSandboxLayer));

export const hangingWorktreeFsLayer = unconfinedWorktreeFsLayer.pipe(
  Layer.provide(Layer.mergeAll(hangingSpawnerLayer, FileSystem.layerNoop({}), Path.layer)),
);

const worktreeFsLayerWithSpawner = (spawner: ChildProcessSpawner.ChildProcessSpawner["Service"]) =>
  unconfinedWorktreeFsLayer.pipe(Layer.provide(platformDependenciesWithSpawner(spawner)));

export const worktreeFsTestLayer = unconfinedWorktreeFsLayer.pipe(Layer.provideMerge(NodeServices.layer));

const spawnWithHostEnvironment = (command: ChildProcess.Command) => {
  if (!ChildProcess.isStandardCommand(command)) return Effect.die("unsupported command");
  assert.isUndefined(command.options.env);
  return Effect.succeed(exitedProcess(0));
};

export const setupEnvironmentLayer = worktreeFsLayerWithSpawner(
  ChildProcessSpawner.make(spawnWithHostEnvironment),
);

export const setupCommandFailures: ReadonlyArray<{
  readonly command: string;
  readonly exitCode: number;
  readonly expectedMessage: string;
  readonly expectedOutput: string | undefined;
  readonly stderr?: string;
  readonly stdout?: string;
}> = [
  {
    command: "fail-with-stderr",
    exitCode: 1,
    expectedMessage: "stderr diagnostic",
    expectedOutput: "stdout diagnostic\n  stderr diagnostic  \n",
    stderr: "  stderr diagnostic  \n",
    stdout: "stdout diagnostic\n",
  },
  {
    command: "fail-with-stdout",
    exitCode: 1,
    expectedMessage: "stdout diagnostic",
    expectedOutput: "  stdout diagnostic  \n",
    stdout: "  stdout diagnostic  \n",
  },
  { command: "fail-silently", exitCode: 17, expectedMessage: "exited with code 17", expectedOutput: "" },
  {
    command: "fail-to-apply-nested-sandbox",
    exitCode: 71,
    expectedMessage:
      "The cogwork daemon runs inside another sandbox (for example one that a Claude Code or Codex session started), so it cannot sandbox Worktree setup. Restart the daemon outside that sandbox.",
    expectedOutput: undefined,
    stderr: "sandbox-exec: sandbox_apply: Operation not permitted\n",
  },
  {
    command: "fail-with-exit-71",
    exitCode: 71,
    expectedMessage: "service unavailable",
    expectedOutput: "service unavailable\n",
    stderr: "service unavailable\n",
  },
  {
    command: "fail-with-output-and-sandbox-apply-text",
    exitCode: 71,
    expectedMessage: "sandbox-exec: sandbox_apply: Operation not permitted",
    expectedOutput: "installing\nsandbox-exec: sandbox_apply: Operation not permitted\n",
    stderr: "sandbox-exec: sandbox_apply: Operation not permitted\n",
    stdout: "installing\n",
  },
];

const spawnSetupFailure = (command: ChildProcess.Command) => {
  if (!ChildProcess.isStandardCommand(command)) return Effect.die("unsupported command");
  const [, script] = command.args;
  const failure = setupCommandFailures.find(({ command: expected }) => script === expected);
  if (!failure) return Effect.die(`unexpected command: ${commandText(command)}`);
  return Effect.succeed(exitedProcess(failure.exitCode, failure.stdout, failure.stderr));
};

export const setupFailureLayer = worktreeFsLayerWithSpawner(ChildProcessSpawner.make(spawnSetupFailure));

type SystemErrorReason = Data.TaggedEnum<{
  PermissionDenied: Omit<ConstructorParameters<typeof PlatformError.SystemError>[0], "_tag">;
  NotFound: Omit<ConstructorParameters<typeof PlatformError.SystemError>[0], "_tag">;
}>;
const SystemErrorReason = Data.taggedEnum<SystemErrorReason>();

export const denied = (method: string, target: string) =>
  PlatformError.systemError(
    SystemErrorReason.PermissionDenied({ module: "FileSystem", method, pathOrDescriptor: target }),
  );

export const missing = (method: string, target: string) =>
  PlatformError.systemError(
    SystemErrorReason.NotFound({ module: "FileSystem", method, pathOrDescriptor: target }),
  );

const debrisStatDeniedFileSystemLayer: Layer.Layer<FileSystem.FileSystem> = Layer.effect(
  FileSystem.FileSystem,
  Effect.map(FileSystem.FileSystem, (fs) =>
    FileSystem.FileSystem.of({
      ...fs,
      stat: (target) =>
        String(target).includes(".cogwork-debris-")
          ? Effect.fail(denied("stat", String(target)))
          : fs.stat(target),
    }),
  ),
).pipe(Layer.provide(NodeFileSystem.layer));

export const debrisInspectionFailureLayer: Layer.Layer<
  WorktreeFs.WorktreeFs | FileSystem.FileSystem | Path.Path | ChildProcessSpawner.ChildProcessSpawner
> = unconfinedWorktreeFsLayer.pipe(
  Layer.provideMerge(Layer.mergeAll(debrisStatDeniedFileSystemLayer, NodePath.layer, hangingSpawnerLayer)),
);

export const executeFixtureCommand = Effect.fn("test.executeFixtureCommand")(function* (
  cwd: string,
  script: string,
) {
  const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
  const exitCode = yield* spawner.exitCode(
    ChildProcess.make(script, { cwd, shell: true, env: gitFixtureEnvironment }),
  );
  if (exitCode === 0) return;
  return yield* Effect.die(new Error(`fixture failed (${exitCode}) in ${cwd}: ${script}`));
});

const shellArguments = (fixtureRoot: string, cwdOrScript: string, script?: string) => {
  if (script === undefined) return { cwd: fixtureRoot, script: cwdOrScript };
  return { cwd: cwdOrScript, script };
};

export const shell = Effect.fn("test.shell")(function* (
  fixtureRoot: string,
  cwdOrScript: string,
  command?: string,
) {
  const { cwd, script } = shellArguments(fixtureRoot, cwdOrScript, command);
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
  const topLevel = yield* spawner.string(
    ChildProcess.make("git rev-parse --show-toplevel", { cwd, shell: true, env: gitFixtureEnvironment }),
  );
  const repositoryRoot = topLevel.trim();
  if (!repositoryRoot)
    return yield* Effect.die(new Error(`fixture working directory ${cwd} is not in a repository`));

  const [realFixtureRoot, realRepositoryRoot] = yield* Effect.all(
    [fs.realPath(fixtureRoot), fs.realPath(repositoryRoot)],
    { concurrency: 1 },
  );
  const relative = path.relative(realFixtureRoot, realRepositoryRoot);
  if (relative !== "" && (relative.startsWith("..") || path.isAbsolute(relative)))
    return yield* Effect.die(
      new Error(`fixture repository ${realRepositoryRoot} is outside fixture root ${realFixtureRoot}`),
    );

  return yield* executeFixtureCommand(cwd, script);
});

export const fixture = Effect.fn("test.fixture")(function* (branch: string) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const root = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-git-" });
  const remote = path.join(root, "remote.git");
  const checkout = path.join(root, "checkout");
  const peer = path.join(root, "peer");

  yield* executeFixtureCommand(root, `git init -q --bare ${remote}`);
  yield* executeFixtureCommand(root, `git -c init.defaultBranch=main clone -q ${remote} checkout`);
  yield* shell(
    root,
    checkout,
    "git checkout -q -b main && echo base > base.txt && git add -A && git commit -qm base && git push -q -u origin main",
  );
  yield* shell(
    root,
    checkout,
    `git worktree add -q -B ${branch} ${path.join(root, "wt")} origin/main && cd ${path.join(root, "wt")} && echo work > work.txt && git add -A && git commit -qm work && git push -q origin ${branch}`,
  );
  yield* executeFixtureCommand(root, `git clone -q ${remote} peer`);

  return { root, checkout, worktree: path.join(root, "wt"), peer, branch };
});

export const conflictedFixture = Effect.fn("test.conflictedFixture")(function* (branch: string) {
  const state = yield* fixture(branch);
  yield* shell(
    state.root,
    state.worktree,
    "echo base > shared.txt && git add -A && git commit -qm shared && git push -q origin HEAD",
  );
  yield* shell(
    state.root,
    state.peer,
    `git fetch -q origin && git checkout -q -B ${branch} origin/${branch} && echo theirs > shared.txt && git add -A && git commit -qm theirs && git push -q origin HEAD`,
  );
  yield* shell(
    state.root,
    state.worktree,
    "echo ours > shared.txt && git add -A && git commit -qm ours && git fetch -q origin",
  );
  return state;
});

export const revision = Effect.fn("test.revision")(function* (cwd: string, name: string) {
  const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
  const output = yield* spawner.string(
    ChildProcess.make("git", ["rev-parse", "--verify", name], { cwd, env: gitFixtureEnvironment }),
  );
  return output.trim();
});

interface OperationRevisions {
  readonly theirs: string;
  readonly ours: string;
}

export const operationFixtures: ReadonlyArray<{
  readonly operation: Git.GitOperation;
  readonly head: string;
  readonly command: (branch: string) => string;
  readonly identity: (revisions: OperationRevisions) => string;
  readonly headDuring: (revisions: OperationRevisions) => string;
}> = [
  {
    operation: "merge",
    head: "MERGE_HEAD",
    command: (branch) => `git merge origin/${branch}`,
    identity: ({ theirs }) => theirs,
    headDuring: ({ ours }) => ours,
  },
  {
    operation: "rebase",
    head: "REBASE_HEAD",
    command: (branch) => `git rebase origin/${branch}`,
    identity: ({ theirs, ours }) => `${theirs},${ours}`,
    headDuring: ({ theirs }) => theirs,
  },
  {
    operation: "cherry-pick",
    head: "CHERRY_PICK_HEAD",
    command: (branch) => `git cherry-pick origin/${branch}`,
    identity: ({ theirs }) => theirs,
    headDuring: ({ ours }) => ours,
  },
];

// Each test builds its own throwaway repository, so the only thing they share is wall clock
// time spent waiting on real git subprocesses. Overlap that wait. Overlapping it is also why
// these tests need their own ceiling: five fixtures competing for the same git stretch each one
// past the 5s default, and a test here is slow because it queued, not because it hung.
