import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";

import {
  check,
  checkpointRef,
  emptyFolder,
  fact,
  git,
  newRepository,
  probeCase,
  read,
  run,
  write,
} from "./case-kit.ts";
import { capture, deleteRefs, diff, diffText, restore } from "./checkpoint.ts";

const objectExists = (repository: string, object: string) =>
  run(repository, "git", ["cat-file", "-e", object]).pipe(Effect.map((result) => result.exitCode === 0));

const case18 = probeCase(
  "18",
  "Remove a worktree folder, then start a turn: the folder comes back from its local branch, and the checkpoints are still there (GC-16)",
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const source = yield* newRepository("case-18-source");
    const parent = yield* emptyFolder("case-18-worktrees");
    const folder = `${parent}/feature`;
    const ref = (turn: number) => checkpointRef("thread-18", turn);
    yield* git(source, "worktree", "add", "--quiet", "-b", "cogwork/feature", folder);
    yield* capture({ repository: folder, ref: ref(0) });
    yield* write(folder, "work.txt", "the committed work of turn 1\n");
    yield* git(folder, "add", "work.txt");
    yield* git(folder, "commit", "--quiet", "-m", "the work of turn 1");
    yield* write(folder, "draft.txt", "a file of turn 1 that is not committed\n");
    yield* capture({ repository: folder, ref: ref(1) });
    const storedAtTurnEnd = yield* diff({ repository: folder, from: ref(0), to: ref(1) });
    const storedPaths = storedAtTurnEnd.files.map((file) => file.path);

    const removeDirty = yield* run(source, "git", ["worktree", "remove", folder]);
    yield* git(source, "worktree", "remove", "--force", folder);
    const goneFromDisk = !(yield* fs.exists(folder));
    yield* git(source, "worktree", "prune");
    yield* git(source, "gc", "--quiet", "--prune=now");
    const refsAfterRemoval = yield* git(source, "for-each-ref", "--format=%(refname)", "refs/cogwork");

    yield* git(source, "worktree", "add", "--quiet", folder, "cogwork/feature");
    const committedBack = yield* read(folder, "work.txt");
    const draftBeforeRestore = yield* read(folder, "draft.txt");
    const patch = yield* diffText({ repository: folder, from: ref(0), to: ref(1), paths: storedPaths });
    const computedAgain = yield* diff({ repository: folder, from: ref(0), to: ref(1) });
    yield* restore({ repository: folder, ref: ref(1) });
    const draftAfterRestore = yield* read(folder, "draft.txt");

    yield* git(source, "worktree", "remove", "--force", folder);
    yield* git(source, "branch", "--quiet", "-D", "cogwork/feature");
    const withoutBranch = yield* run(source, "git", ["worktree", "add", folder, "cogwork/feature"]);

    return [
      check(
        "Git refuses to remove a worktree that has a file that is not committed, without --force",
        removeDirty.exitCode !== 0,
        removeDirty.stderr.trim(),
      ),
      check("the folder is removed from the disk", goneFromDisk),
      check(
        "the checkpoints stay after the removal, `worktree prune` and `gc --prune=now`",
        refsAfterRemoval.split("\n").length === 2,
        refsAfterRemoval,
      ),
      check(
        "the folder comes back from its local branch with the committed work",
        committedBack === "the committed work of turn 1\n",
        committedBack,
      ),
      check("a file that was not committed does not come back with the branch", draftBeforeRestore === null),
      check(
        "the list of files that Cogwork stored at the end of the turn has the two files",
        storedPaths.join(",") === "draft.txt,work.txt",
        storedAtTurnEnd.files,
      ),
      check(
        "the diff text of the stored files is still available on demand",
        patch.includes("+the committed work of turn 1") &&
          patch.includes("+a file of turn 1 that is not committed"),
        `${patch.length} characters`,
      ),
      fact(
        "the list of files, calculated again after the folder came back (the reflog of HEAD of the worktree went with the folder)",
        {
          files: computedAgain.files.map((file) => file.path),
          imported: computedAgain.imported.map((file) => file.path),
        },
      ),
      check(
        "a restore of the last checkpoint brings the file that was not committed",
        draftAfterRestore === "a file of turn 1 that is not committed\n",
        draftAfterRestore,
      ),
      check(
        "when the branch is gone, Git cannot make the folder again",
        withoutBranch.exitCode !== 0,
        withoutBranch.stderr.trim(),
      ),
    ];
  }),
);

const looseObjects = (repository: string) =>
  git(repository, "count-objects", "-v").pipe(
    Effect.map((text) => Number(/^count: (\d+)$/m.exec(text)?.[1] ?? "0")),
  );

const case19 = probeCase(
  "19",
  "Delete the refs of one thread. When does Git remove the objects? (GC-34)",
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const repository = yield* newRepository("case-19");
    const refA = (turn: number) => checkpointRef("thread-A", turn);
    const refB = (turn: number) => checkpointRef("thread-B", turn);
    yield* write(repository, "only-in-a.txt", "a file that only the checkpoints of thread A hold\n");
    const checkpointA0 = yield* capture({ repository, ref: refA(0) });
    yield* write(repository, "only-in-a.txt", "a second text that only thread A holds\n");
    const checkpointA1 = yield* capture({ repository, ref: refA(1) });
    const blobOnlyInA = yield* git(repository, "rev-parse", `${refA(1)}:only-in-a.txt`);
    yield* fs.remove(`${repository}/only-in-a.txt`);
    yield* write(repository, "only-in-b.txt", "a file that the checkpoint of thread B holds\n");
    const checkpointB0 = yield* capture({ repository, ref: refB(0) });
    const blobOnlyInB = yield* git(repository, "rev-parse", `${refB(0)}:only-in-b.txt`);
    const sharedBlob = yield* git(repository, "rev-parse", `${refA(0)}:a.txt`);

    const deleted = yield* deleteRefs({ repository, prefix: "refs/cogwork/checkpoints/thread-A/" });
    const afterDelete = {
      commit: yield* objectExists(repository, checkpointA1.commit),
      blob: yield* objectExists(repository, blobOnlyInA),
    };
    const unreachable = yield* git(repository, "fsck", "--unreachable", "--no-reflogs");
    const looseBeforeGc = yield* looseObjects(repository);
    yield* git(repository, "gc", "--quiet");
    const afterDefaultGc = {
      commit: yield* objectExists(repository, checkpointA1.commit),
      blob: yield* objectExists(repository, blobOnlyInA),
    };
    const pruneExpire = yield* run(repository, "git", ["config", "--get", "gc.pruneExpire"]);
    yield* git(repository, "gc", "--quiet", "--prune=now");
    const afterPruneNow = {
      commitA0: yield* objectExists(repository, checkpointA0.commit),
      commitA1: yield* objectExists(repository, checkpointA1.commit),
      blob: yield* objectExists(repository, blobOnlyInA),
    };
    const threadBStays = {
      commit: yield* objectExists(repository, checkpointB0.commit),
      blob: yield* objectExists(repository, blobOnlyInB),
      shared: yield* objectExists(repository, sharedBlob),
    };
    const gcAuto = yield* run(repository, "git", ["config", "--get", "gc.auto"]);

    return [
      check("the delete removes the two refs of thread A", deleted.length === 2, deleted),
      check(
        "after the delete, the objects are still in the Repository",
        afterDelete.commit && afterDelete.blob,
        afterDelete,
      ),
      check(
        "`git fsck --unreachable` names the commit of the deleted checkpoint",
        unreachable.includes(checkpointA1.commit),
        unreachable.split("\n").length,
      ),
      check(
        "`git gc` with the default settings keeps the objects (they are newer than 2 weeks)",
        afterDefaultGc.commit && afterDefaultGc.blob,
        afterDefaultGc,
      ),
      check(
        "`git gc --prune=now` removes the objects",
        !afterPruneNow.commitA0 && !afterPruneNow.commitA1 && !afterPruneNow.blob,
        afterPruneNow,
      ),
      check(
        "the objects of thread B, and the objects that HEAD also has, stay",
        threadBStays.commit && threadBStays.blob && threadBStays.shared,
        threadBStays,
      ),
      fact("loose objects before `git gc`", looseBeforeGc),
      fact("gc.pruneExpire in this Repository (empty = the default, 2 weeks ago)", pruneExpire.stdout.trim()),
      fact("gc.auto in this Repository (empty = the default, 6700 loose objects)", gcAuto.stdout.trim()),
    ];
  }),
);

export const cleanupCases = [case18, case19];
