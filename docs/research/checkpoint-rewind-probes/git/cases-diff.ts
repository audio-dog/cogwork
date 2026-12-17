import * as Effect from "effect/Effect";

import {
  check,
  checkpointRef,
  emptyFolder,
  fact,
  git,
  gitInThePast,
  newRepository,
  probeCase,
  write,
  type ProbeServices,
} from "./case-kit.ts";
import { capture, diff } from "./checkpoint.ts";

const paths = (files: ReadonlyArray<{ readonly path: string }>) => files.map((file) => file.path);
const same = (left: ReadonlyArray<string>, right: ReadonlyArray<string>) =>
  left.length === right.length && left.every((value, index) => value === right[index]);

/** A Repository of the person with a remote, and a second clone that makes the commits of other people. */
const withRemote = Effect.fnUntraced(function* (name: string) {
  const origin = yield* emptyFolder(`${name}-origin.git`);
  yield* git(origin, "init", "--quiet", "--bare", "--initial-branch=main");
  const person = yield* newRepository(name);
  yield* git(person, "remote", "add", "origin", origin);
  yield* git(person, "push", "--quiet", "--set-upstream", "origin", "main");
  const other = yield* emptyFolder(`${name}-other`);
  yield* git(other, "clone", "--quiet", origin, ".");
  yield* git(other, "config", "user.name", "Other Person");
  yield* git(other, "config", "user.email", "other@example.invalid");
  const upstreamCommit = Effect.gen(function* () {
    yield* write(other, "pulled.txt", "a file from a different person\n");
    yield* write(other, "src/b.txt", "alpha\nbeta\nupstream line\n");
    yield* git(other, "add", "-A");
    yield* git(other, "commit", "--quiet", "-m", "upstream work");
    yield* git(other, "push", "--quiet", "origin", "main");
  });
  return { person, upstreamCommit };
});

const turnDiff = (
  name: string,
  turn: (
    person: string,
    upstreamCommit: Effect.Effect<void, never, ProbeServices>,
  ) => Effect.Effect<unknown, never, ProbeServices>,
) =>
  Effect.gen(function* () {
    const { person, upstreamCommit } = yield* withRemote(name);
    const from = checkpointRef(name, 0);
    const to = checkpointRef(name, 1);
    yield* capture({ repository: person, ref: from });
    yield* turn(person, upstreamCommit);
    yield* capture({ repository: person, ref: to });
    const result = yield* diff({ repository: person, from, to });
    return { files: paths(result.files), imported: paths(result.imported), counts: result.files };
  });

const upstreamPaths = ["pulled.txt", "src/b.txt"];

const case7 = probeCase(
  "7",
  "A `git pull` in the turn brings files. They are not in the turn diff (GC-43)",
  Effect.gen(function* () {
    const fastForward = yield* turnDiff("case-7-fast-forward", (person, upstreamCommit) =>
      Effect.gen(function* () {
        yield* write(person, "a.txt", "one\ntwo\nthree\nfour from the agent\n");
        yield* upstreamCommit;
        yield* git(person, "pull", "--quiet", "--ff-only");
      }),
    );
    const mergeCommit = yield* turnDiff("case-7-merge", (person, upstreamCommit) =>
      Effect.gen(function* () {
        yield* write(person, "agent.txt", "a file that the agent commits\n");
        yield* git(person, "add", "agent.txt");
        yield* git(person, "commit", "--quiet", "-m", "agent work");
        yield* upstreamCommit;
        yield* git(person, "pull", "--quiet", "--no-rebase", "--no-edit");
      }),
    );
    const rebase = yield* turnDiff("case-7-rebase", (person, upstreamCommit) =>
      Effect.gen(function* () {
        yield* write(person, "agent.txt", "a file that the agent commits\n");
        yield* git(person, "add", "agent.txt");
        yield* git(person, "commit", "--quiet", "-m", "agent work");
        yield* upstreamCommit;
        yield* git(person, "pull", "--quiet", "--rebase");
      }),
    );
    const pullOnly = yield* turnDiff("case-7-pull-only", (person, upstreamCommit) =>
      Effect.gen(function* () {
        yield* upstreamCommit;
        yield* git(person, "pull", "--quiet", "--ff-only");
      }),
    );
    const commitOnly = yield* turnDiff("case-7-commit-only", (person) =>
      Effect.gen(function* () {
        yield* write(person, "agent.txt", "a file that the agent commits\n");
        yield* git(person, "add", "agent.txt");
        yield* git(person, "commit", "--quiet", "-m", "agent work");
        yield* write(person, "a.txt", "one\ntwo\nthree\nnot committed\n");
      }),
    );

    const local = yield* newRepository("case-7-local-merge");
    yield* git(local, "checkout", "--quiet", "-b", "feature");
    yield* write(local, "feature.txt", "an old commit of a local branch\n");
    yield* git(local, "add", "feature.txt");
    yield* gitInThePast(local, "commit", "--quiet", "-m", "old feature work");
    yield* git(local, "checkout", "--quiet", "main");
    yield* capture({ repository: local, ref: checkpointRef("case-7-local", 0) });
    yield* write(local, "a.txt", "one\ntwo\nthree\nfour from the agent\n");
    yield* git(local, "merge", "--quiet", "feature");
    yield* capture({ repository: local, ref: checkpointRef("case-7-local", 1) });
    const localMerge = yield* diff({
      repository: local,
      from: checkpointRef("case-7-local", 0),
      to: checkpointRef("case-7-local", 1),
    });

    const switched = yield* newRepository("case-7-switch");
    yield* git(switched, "checkout", "--quiet", "-b", "side");
    yield* write(switched, "side.txt", "a file of a different branch\n");
    yield* git(switched, "add", "side.txt");
    yield* gitInThePast(switched, "commit", "--quiet", "-m", "old side work");
    yield* git(switched, "checkout", "--quiet", "main");
    yield* capture({ repository: switched, ref: checkpointRef("case-7-switch", 0) });
    yield* git(switched, "checkout", "--quiet", "side");
    yield* write(switched, "a.txt", "one\ntwo\nthree\nfour from the agent\n");
    yield* capture({ repository: switched, ref: checkpointRef("case-7-switch", 1) });
    const branchSwitch = yield* diff({
      repository: switched,
      from: checkpointRef("case-7-switch", 0),
      to: checkpointRef("case-7-switch", 1),
    });

    return [
      check(
        "fast-forward pull: the turn diff holds only the file of the agent",
        same(fastForward.files, ["a.txt"]),
        fastForward,
      ),
      check(
        "fast-forward pull: the pulled files are named as brought by Git",
        same(fastForward.imported, upstreamPaths),
        fastForward.imported,
      ),
      check(
        "pull with a merge commit: the turn diff holds only the file that the agent committed",
        same(mergeCommit.files, ["agent.txt"]),
        mergeCommit,
      ),
      check(
        "pull with a rebase: the turn diff holds only the file that the agent committed",
        same(rebase.files, ["agent.txt"]),
        rebase,
      ),
      check(
        "a turn with a pull only has an empty turn diff",
        pullOnly.files.length === 0 && same(pullOnly.imported, upstreamPaths),
        pullOnly,
      ),
      check(
        "a commit of the agent and a later change are in the turn diff",
        same(commitOnly.files, ["a.txt", "agent.txt"]),
        commitOnly,
      ),
      check(
        "a merge of a local branch with old commits: its file is not in the turn diff",
        same(paths(localMerge.files), ["a.txt"]),
        { files: paths(localMerge.files), imported: paths(localMerge.imported) },
      ),
      fact("a branch switch in the turn (the module does not replay the switch as t3code does)", {
        files: paths(branchSwitch.files),
        imported: paths(branchSwitch.imported),
      }),
    ];
  }),
);

const case8 = probeCase(
  "8",
  "Two threads have turns at the same time in one worktree folder (GC-43)",
  Effect.gen(function* () {
    const repository = yield* newRepository("case-8");
    const threadA = (turn: number) => checkpointRef("thread-A", turn);
    const threadB = (turn: number) => checkpointRef("thread-B", turn);

    yield* capture({ repository, ref: threadA(0) });
    yield* write(repository, "from-a.txt", "the agent of thread A wrote this\n");
    yield* capture({ repository, ref: threadB(0) });
    yield* write(repository, "from-b.txt", "the agent of thread B wrote this\n");
    yield* capture({ repository, ref: threadA(1) });
    yield* write(repository, "from-b-later.txt", "thread B wrote this after the turn of thread A ended\n");
    yield* write(repository, "from-a.txt", "the agent of thread A wrote this\nthread B added a line\n");
    yield* capture({ repository, ref: threadB(1) });

    const diffA = yield* diff({ repository, from: threadA(0), to: threadA(1) });
    const diffB = yield* diff({ repository, from: threadB(0), to: threadB(1) });

    const rounds = Array.from({ length: 10 }, (_, round) => round);
    const parallel = yield* Effect.forEach(
      rounds,
      (round) =>
        Effect.all(
          [
            capture({ repository, ref: checkpointRef("thread-A", `parallel-${round}`) }),
            capture({ repository, ref: checkpointRef("thread-B", `parallel-${round}`) }),
          ],
          { concurrency: "unbounded" },
        ),
      { concurrency: 4 },
    );
    const sameTree = parallel.every(([left, right]) => left.tree === right.tree);

    return [
      check(
        "the turn diff of thread A holds the file of thread B that was written in its turn",
        same(paths(diffA.files), ["from-a.txt", "from-b.txt"]),
        diffA.files,
      ),
      check(
        "the turn diff of thread B holds its files, and the line that it added to the file of thread A",
        same(paths(diffB.files), ["from-a.txt", "from-b-later.txt", "from-b.txt"]),
        diffB.files,
      ),
      check(
        "the turn diff of thread B does not hold the lines that thread A wrote before the turn of B",
        diffB.files.find((file) => file.path === "from-a.txt")?.additions === 1,
        diffB.files,
      ),
      check(
        "20 captures of two threads at the same time in one Repository are correct",
        parallel.length === 10 && sameTree,
      ),
      fact(
        "a checkpoint cannot tell which thread changed a file",
        "the turn diff is the difference of the folder between two moments",
      ),
    ];
  }),
);

export const diffCases = [case7, case8];
