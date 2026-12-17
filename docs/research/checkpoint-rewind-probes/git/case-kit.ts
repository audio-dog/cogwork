import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import * as ChildProcess from "effect/process/ChildProcess";
import { ChildProcessSpawner } from "effect/process/ChildProcessSpawner";
import * as Stream from "effect/Stream";

export const probeRoot = "/tmp/wf1741/git";

export interface Check {
  readonly claim: string;
  readonly ok: boolean;
  readonly detail: string;
}

export const check = (claim: string, ok: boolean, detail: unknown = ""): Check => ({
  claim,
  ok,
  detail: typeof detail === "string" ? detail : JSON.stringify(detail),
});

/** A fact that the case reports, with no pass or fail. */
export const fact = (claim: string, detail: unknown): Check => check(`FACT ${claim}`, true, detail);

export interface RunOptions {
  readonly env?: Record<string, string>;
}

/** Runs a command and gives its output. An exit code that is not 0 is data, not a failure. */
export const run = Effect.fnUntraced(function* (
  cwd: string,
  command: string,
  args: ReadonlyArray<string>,
  options: RunOptions = {},
) {
  const spawner = yield* ChildProcessSpawner;
  return yield* spawner
    .spawn(
      ChildProcess.make(command, [...args], { cwd, env: { LC_ALL: "C", ...options.env }, extendEnv: true }),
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
      Effect.timeout("10 minutes"),
      Effect.orDie,
    );
});

/** Runs `git` and gives its trimmed output. A failure of the command stops the case. */
export const git = Effect.fnUntraced(function* (cwd: string, ...args: ReadonlyArray<string>) {
  const result = yield* run(cwd, "git", args);
  if (result.exitCode !== 0) {
    return yield* Effect.die(new Error(`git ${args.join(" ")} in ${cwd}: ${result.stderr.trim()}`));
  }
  return result.stdout.trim();
});

export const write = Effect.fnUntraced(function* (repository: string, file: string, text: string) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const target = path.join(repository, file);
  yield* Effect.orDie(fs.makeDirectory(path.dirname(target), { recursive: true }));
  yield* Effect.orDie(fs.writeFileString(target, text));
});

export const read = Effect.fnUntraced(function* (repository: string, file: string) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  return yield* fs.readFileString(path.join(repository, file)).pipe(Effect.orElseSucceed(() => null));
});

export const emptyFolder = Effect.fnUntraced(function* (name: string) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const folder = path.join(probeRoot, name);
  // A restore case can leave a folder that nobody can write to.
  yield* run(probeRoot, "chmod", ["-R", "u+rwx", folder]).pipe(Effect.ignore);
  yield* Effect.orDie(fs.remove(folder, { recursive: true, force: true }));
  yield* Effect.orDie(fs.makeDirectory(folder, { recursive: true }));
  return yield* Effect.orDie(fs.realPath(folder));
});

/** A new Repository with one commit: two tracked files, and a `.gitignore` for `*.log`. */
export const newRepository = Effect.fnUntraced(function* (name: string) {
  const repository = yield* emptyFolder(name);
  yield* git(repository, "init", "--quiet", "--initial-branch=main");
  yield* git(repository, "config", "user.name", "Probe Person");
  yield* git(repository, "config", "user.email", "person@example.invalid");
  yield* write(repository, "a.txt", "one\ntwo\nthree\n");
  yield* write(repository, "src/b.txt", "alpha\nbeta\n");
  yield* write(repository, ".gitignore", "*.log\n");
  yield* git(repository, "add", "-A");
  yield* git(repository, "commit", "--quiet", "-m", "first commit");
  return repository;
});

export const checkpointRef = (thread: string, turn: number | string) =>
  `refs/cogwork/checkpoints/${thread}/${turn}`;

/** The state of a Repository that a capture must not change (GC-40). */
export const personState = Effect.fnUntraced(function* (repository: string) {
  const status = yield* git(repository, "status", "--porcelain=v2", "--branch", "--untracked-files=all");
  const indexPath = yield* git(repository, "rev-parse", "--path-format=absolute", "--git-path", "index");
  const index = yield* run(repository, "shasum", ["-a", "256", indexPath]);
  return {
    index: index.stdout.split(" ")[0] ?? "",
    head: yield* git(repository, "rev-parse", "HEAD"),
    branch: yield* git(repository, "symbolic-ref", "--quiet", "HEAD"),
    stash: yield* git(repository, "stash", "list"),
    staged: yield* git(repository, "diff", "--cached", "--raw"),
    unmerged: yield* git(repository, "ls-files", "--unmerged"),
    status,
  };
});

export const samePersonState = (
  before: Effect.Success<ReturnType<typeof personState>>,
  after: Effect.Success<ReturnType<typeof personState>>,
) =>
  (Object.keys(before) as Array<keyof typeof before>).map((key) =>
    check(
      `the capture does not change: ${key}`,
      before[key] === after[key],
      before[key] === after[key] ? "" : { before: before[key], after: after[key] },
    ),
  );

export const timed = <A, E, R>(effect: Effect.Effect<A, E, R>) =>
  Effect.gen(function* () {
    const started = performance.now();
    const value = yield* effect;
    return { value, millis: Math.round(performance.now() - started) };
  });

export interface CaseResult {
  readonly id: string;
  readonly title: string;
  readonly checks: ReadonlyArray<Check>;
}

export type ProbeServices = ChildProcessSpawner | FileSystem.FileSystem | Path.Path;

export interface ProbeCase {
  readonly id: string;
  readonly title: string;
  readonly body: Effect.Effect<ReadonlyArray<Check>, unknown, ProbeServices>;
}

export const probeCase = (id: string, title: string, body: ProbeCase["body"]): ProbeCase => ({
  id,
  title,
  body,
});

/** Runs `git` with dates in the past, for a commit that must be older than a checkpoint. */
export const gitInThePast = Effect.fnUntraced(function* (cwd: string, ...args: ReadonlyArray<string>) {
  const past = "2026-01-01T00:00:00+00:00";
  const result = yield* run(cwd, "git", args, { env: { GIT_AUTHOR_DATE: past, GIT_COMMITTER_DATE: past } });
  if (result.exitCode !== 0) {
    return yield* Effect.die(new Error(`git ${args.join(" ")} in ${cwd}: ${result.stderr.trim()}`));
  }
  return result.stdout.trim();
});
