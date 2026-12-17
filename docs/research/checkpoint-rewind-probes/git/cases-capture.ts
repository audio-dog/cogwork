import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";

import {
  check,
  checkpointRef,
  emptyFolder,
  fact,
  git,
  newRepository,
  personState,
  probeCase,
  read,
  run,
  samePersonState,
  write,
} from "./case-kit.ts";
import { captureFolder } from "./checkpoint-folder.ts";
import { capture, diff, restore } from "./checkpoint.ts";

const treePaths = (repository: string, ref: string) =>
  git(repository, "ls-tree", "-r", "--name-only", ref).pipe(Effect.map((names) => names.split("\n")));

const leftoverIndexFiles = Effect.fnUntraced(function* (repository: string) {
  const fs = yield* FileSystem.FileSystem;
  const gitDir = yield* git(repository, "rev-parse", "--absolute-git-dir");
  const entries = yield* fs.readDirectory(gitDir);
  return entries.filter((entry) => entry.startsWith("cogwork-checkpoint-index"));
});

const case1 = probeCase(
  "1",
  "A capture makes a commit on a hidden ref and does not change the state of the person (GC-40)",
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const repository = yield* newRepository("case-1");
    yield* write(repository, "a.txt", "one\ntwo\nthree\nstashed\n");
    yield* git(repository, "stash", "push", "--quiet", "-m", "a stash of the person");
    yield* write(repository, "a.txt", "one\ntwo CHANGED\nthree\n");
    yield* write(repository, "src/b.txt", "alpha\nbeta\nstaged line\n");
    yield* git(repository, "add", "src/b.txt");
    yield* write(repository, "untracked.txt", "not tracked\n");
    yield* write(repository, "debug.log", "ignored\n");

    const ref = checkpointRef("thread-1", 0);
    const before = yield* personState(repository);
    const checkpoint = yield* capture({ repository, ref });
    const after = yield* personState(repository);

    const paths = yield* treePaths(repository, ref);
    const refType = yield* git(repository, "cat-file", "-t", ref);
    const parent = yield* git(repository, "rev-parse", `${ref}^1`);
    const author = yield* git(repository, "log", "--no-walk", "--format=%an <%ae> | %s", ref);
    const capturedText = yield* git(repository, "show", `${ref}:a.txt`);
    const hasReflog = yield* fs.exists(path.join(repository, ".git", "logs", "refs", "cogwork"));
    const allRefsLog = yield* git(repository, "log", "--all", "--format=%H");
    const branches = yield* git(repository, "branch", "--all", "--format=%(refname)");
    const clone = yield* emptyFolder("case-1-clone");
    yield* git(clone, "clone", "--quiet", repository, ".");
    const clonedRefs = yield* git(clone, "for-each-ref", "--format=%(refname)");

    const remote = yield* emptyFolder("case-1-remote.git");
    yield* git(remote, "init", "--quiet", "--bare", "--initial-branch=main");
    yield* git(repository, "push", "--quiet", "--all", remote);
    const pushedByAll = yield* git(remote, "for-each-ref", "--format=%(refname)");
    yield* git(repository, "push", "--quiet", "--mirror", remote);
    const pushedByMirror = yield* git(remote, "for-each-ref", "--format=%(refname)");

    const unborn = yield* emptyFolder("case-1-unborn");
    yield* git(unborn, "init", "--quiet", "--initial-branch=main");
    yield* write(unborn, "first.txt", "no commit yet\n");
    const unbornCheckpoint = yield* capture({ repository: unborn, ref });
    const unbornParents = yield* git(unborn, "log", "--no-walk", "--format=%P", ref);

    const keptIndexCase = yield* newRepository("case-1-kept-index");
    const keptRef = (name: string) => checkpointRef("thread-1", name);
    yield* write(keptIndexCase, "cache.tmp", "not tracked, and not ignored at the first capture\n");
    yield* capture({ repository: keptIndexCase, ref: keptRef("kept-0") });
    yield* write(keptIndexCase, ".gitignore", "*.log\n*.tmp\n");
    yield* capture({ repository: keptIndexCase, ref: keptRef("kept-1") });
    yield* capture({ repository: keptIndexCase, ref: keptRef("person-1"), seed: "person-index" });
    const nowIgnoredFile = {
      withTheKeptIndex: (yield* treePaths(keptIndexCase, keptRef("kept-1"))).includes("cache.tmp"),
      withTheIndexOfThePerson: (yield* treePaths(keptIndexCase, keptRef("person-1"))).includes("cache.tmp"),
    };

    return [
      check("the ref is a commit below refs/cogwork/checkpoints/", refType === "commit", {
        ref,
        commit: checkpoint.commit,
      }),
      check("the first parent of the checkpoint is HEAD", parent === before.head, parent),
      ...samePersonState(before, after),
      check("an untracked file is in the checkpoint", paths.includes("untracked.txt"), paths),
      check("an ignored file is not in the checkpoint", !paths.includes("debug.log"), paths),
      check(
        "the checkpoint holds the file as it is in the folder, not as it is staged",
        capturedText.includes("two CHANGED"),
        capturedText,
      ),
      check("the temporary index is removed", (yield* leftoverIndexFiles(repository)).length === 0),
      check("a hidden ref has no reflog", !hasReflog),
      check("`git branch --all` does not show the ref", !branches.includes("cogwork"), branches),
      check("a clone does not get the ref", !clonedRefs.includes("cogwork"), clonedRefs),
      check(
        "a Repository with no commit gets a checkpoint with no parent",
        unbornParents === "",
        unbornCheckpoint,
      ),
      check("`git push --all` does not send the ref", !pushedByAll.includes("cogwork"), pushedByAll),
      fact("`git push --mirror` sends the ref", pushedByMirror.includes("refs/cogwork/")),
      fact("the author and the subject of the checkpoint commit", author),
      fact("a file that becomes ignored after a capture: is it in the next checkpoint?", nowIgnoredFile),
      fact("`git log --all` shows the checkpoint commit", allRefsLog.includes(checkpoint.commit)),
    ];
  }),
);

const case3 = probeCase(
  "3",
  "A capture in a worktree folder with two Repositories, and in a Repository with a submodule (GC-41)",
  Effect.gen(function* () {
    const api = yield* newRepository("case-3-source-api");
    const web = yield* newRepository("case-3-source-web");
    const folder = yield* emptyFolder("case-3-worktree-folder");
    yield* git(api, "worktree", "add", "--quiet", "-b", "cogwork/feature", `${folder}/api`);
    yield* git(web, "worktree", "add", "--quiet", "-b", "cogwork/feature", `${folder}/web`);
    yield* write(`${folder}/api`, "a.txt", "api change\n");
    yield* write(`${folder}/web`, "new-page.txt", "web file\n");

    const ref = checkpointRef("thread-3", 0);
    const results = yield* captureFolder({
      repositories: [`${folder}/api`, `${folder}/web`],
      ref,
      budget: "5 seconds",
    });
    const apiRefInSource = yield* git(api, "for-each-ref", "--format=%(refname)", "refs/cogwork");
    const webTree = yield* treePaths(`${folder}/web`, ref);
    const apiParent = yield* git(`${folder}/api`, "rev-parse", `${ref}^1`);
    const apiBranchHead = yield* git(api, "rev-parse", "cogwork/feature");
    const worktreeGitDir = yield* git(`${folder}/api`, "rev-parse", "--absolute-git-dir");

    const library = yield* newRepository("case-3-library");
    const parent = yield* newRepository("case-3-with-submodule");
    yield* git(parent, "-c", "protocol.file.allow=always", "submodule", "--quiet", "add", library, "lib");
    yield* git(parent, "commit", "--quiet", "-m", "add the submodule");
    yield* write(parent, "a.txt", "parent change\n");
    yield* write(`${parent}/lib`, "a.txt", "change inside the submodule\n");
    const subRef = checkpointRef("thread-3", "sub-0");
    yield* capture({ repository: parent, ref: subRef });
    const parentEntry = yield* git(parent, "ls-tree", subRef, "lib");
    const parentListsSubmoduleFile = (yield* treePaths(parent, subRef)).some((name) =>
      name.startsWith("lib/"),
    );
    const submoduleHadRefBefore =
      (yield* run(`${parent}/lib`, "git", ["rev-parse", "--verify", "--quiet", subRef])).exitCode === 0;
    yield* capture({ repository: `${parent}/lib`, ref: subRef });
    const submoduleText = yield* git(`${parent}/lib`, "show", `${subRef}:a.txt`);
    const submoduleGitDir = yield* git(`${parent}/lib`, "rev-parse", "--absolute-git-dir");

    yield* write(parent, "a.txt", "later parent change\n");
    yield* write(`${parent}/lib`, "a.txt", "later change inside the submodule\n");
    yield* restore({ repository: parent, ref: subRef });
    const submoduleAfterParentRestore = yield* read(`${parent}/lib`, "a.txt");
    yield* restore({ repository: `${parent}/lib`, ref: subRef });
    const submoduleAfterOwnRestore = yield* read(`${parent}/lib`, "a.txt");

    return [
      check(
        "each Repository of the folder gets one checkpoint",
        results.every((result) => result.checkpoint !== null),
        results,
      ),
      check(
        "the ref of a worktree is in the ref store of its Repository",
        apiRefInSource.includes(ref),
        apiRefInSource,
      ),
      check("the parent of the checkpoint is the HEAD of the worktree", apiParent === apiBranchHead),
      check(
        "the checkpoint of the second Repository holds its new file",
        webTree.includes("new-page.txt"),
        webTree,
      ),
      fact("the temporary index of a worktree is in its own Git folder", worktreeGitDir),
      check(
        "the checkpoint of the parent holds the submodule as one commit entry",
        parentEntry.startsWith("160000 commit"),
        parentEntry,
      ),
      check("the checkpoint of the parent does not hold a file of the submodule", !parentListsSubmoduleFile),
      check("the capture of the parent makes no checkpoint in the submodule", !submoduleHadRefBefore),
      check(
        "a capture in the submodule folder holds the change of the submodule",
        submoduleText === "change inside the submodule",
        submoduleText,
      ),
      fact("the ref of the submodule is in the Git folder of the submodule", submoduleGitDir),
      check(
        "a restore of the parent does not change a file of the submodule",
        submoduleAfterParentRestore === "later change inside the submodule\n",
        submoduleAfterParentRestore,
      ),
      check(
        "a restore in the submodule folder restores its file",
        submoduleAfterOwnRestore === "change inside the submodule\n",
        submoduleAfterOwnRestore,
      ),
    ];
  }),
);

const case4 = probeCase(
  "4",
  "A capture while the person has a staged change, and while a merge is in progress",
  Effect.gen(function* () {
    const repository = yield* newRepository("case-4");
    yield* git(repository, "checkout", "--quiet", "-b", "other");
    yield* write(repository, "a.txt", "one\ntwo from other\nthree\n");
    yield* git(repository, "commit", "--quiet", "-am", "other changes line two");
    yield* git(repository, "checkout", "--quiet", "main");
    yield* write(repository, "a.txt", "one\ntwo from main\nthree\n");
    yield* git(repository, "commit", "--quiet", "-am", "main changes line two");

    yield* write(repository, "src/b.txt", "alpha\nbeta\nstaged\n");
    yield* git(repository, "add", "src/b.txt");
    yield* write(repository, "src/b.txt", "alpha\nbeta\nstaged\nnot staged\n");
    const stagedRef = checkpointRef("thread-4", "staged");
    const beforeStaged = yield* personState(repository);
    yield* capture({ repository, ref: stagedRef });
    const afterStaged = yield* personState(repository);
    const stagedCheckpointText = yield* git(repository, "show", `${stagedRef}:src/b.txt`);
    yield* git(repository, "commit", "--quiet", "-m", "the person commits the staged change");
    const committedText = yield* git(repository, "show", "HEAD:src/b.txt");
    yield* git(repository, "checkout", "--quiet", "--", "src/b.txt");

    const merge = yield* run(repository, "git", ["merge", "other"]);
    const mergeRef = checkpointRef("thread-4", "merge");
    const beforeMerge = yield* personState(repository);
    const mergeHeadBefore = yield* git(repository, "rev-parse", "MERGE_HEAD");
    yield* capture({ repository, ref: mergeRef });
    const afterMerge = yield* personState(repository);
    const mergeHeadAfter = yield* git(repository, "rev-parse", "MERGE_HEAD");
    const conflictText = yield* git(repository, "show", `${mergeRef}:a.txt`);
    const parents = yield* git(repository, "log", "--no-walk", "--format=%P", mergeRef);
    yield* write(repository, "a.txt", "one\ntwo resolved\nthree\n");
    yield* git(repository, "add", "a.txt");
    const finish = yield* run(repository, "git", ["-c", "core.editor=true", "merge", "--continue"]);

    return [
      ...samePersonState(beforeStaged, afterStaged).map((item) => ({
        ...item,
        claim: `staged change: ${item.claim}`,
      })),
      check(
        "staged change: the checkpoint holds the text of the folder, with the line that is not staged",
        stagedCheckpointText.includes("not staged"),
        stagedCheckpointText,
      ),
      check(
        "staged change: the commit of the person holds only the staged text",
        !committedText.includes("not staged"),
        committedText,
      ),
      check("the merge stops with a conflict", merge.exitCode === 1, merge.stdout.trim()),
      ...samePersonState(beforeMerge, afterMerge).map((item) => ({ ...item, claim: `merge: ${item.claim}` })),
      check("merge: MERGE_HEAD stays", mergeHeadBefore === mergeHeadAfter),
      check(
        "merge: the checkpoint holds the file with the conflict marks",
        conflictText.includes("<<<<<<<"),
        conflictText,
      ),
      check("merge: the checkpoint has one parent, HEAD", parents === beforeMerge.head, parents),
      check(
        "merge: the person completes the merge after the capture",
        finish.exitCode === 0,
        finish.stderr.trim(),
      ),
    ];
  }),
);

const childProcesses = run("/", "pgrep", ["-P", String(process.pid)]).pipe(
  Effect.map((result) =>
    result.stdout
      .trim()
      .split("\n")
      .filter((pid) => pid !== ""),
  ),
);

const case5 = probeCase(
  "5",
  "A capture that fails, or that passes its time limit, does not block the turn (GC-42)",
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const ref = checkpointRef("thread-5", 0);

    const slow = yield* newRepository("case-5-slow");
    yield* Effect.forEach(
      Array.from({ length: 4000 }, (_, index) => index),
      (index) => write(slow, `bulk/${index % 50}/file-${index}.txt`, `content of file ${index}\n`.repeat(40)),
      { concurrency: 32, discard: true },
    );
    const started = performance.now();
    const [timedOut] = yield* captureFolder({ repositories: [slow], ref, budget: "30 millis" });
    const waited = Math.round(performance.now() - started);
    yield* Effect.sleep("500 millis");
    const childrenAfterTimeout = yield* childProcesses;
    const leftover = yield* leftoverIndexFiles(slow);
    const refAfterTimeout = (yield* run(slow, "git", ["rev-parse", "--verify", "--quiet", ref])).exitCode;
    const [second] = yield* captureFolder({
      repositories: [slow],
      ref: checkpointRef("thread-5", 1),
      budget: "30 seconds",
    });
    const noDiff = yield* Effect.result(
      diff({ repository: slow, from: ref, to: checkpointRef("thread-5", 1) }),
    );

    const unreadable = yield* newRepository("case-5-unreadable");
    yield* write(unreadable, "secret.txt", "git cannot read this file\n");
    yield* fs.chmod(`${unreadable}/secret.txt`, 0o000);
    const [failed] = yield* captureFolder({ repositories: [unreadable], ref, budget: "5 seconds" });
    yield* fs.chmod(`${unreadable}/secret.txt`, 0o644);

    const scratch = yield* emptyFolder("case-5-scratch");
    yield* write(scratch, "note.txt", "a folder that is not a Repository\n");
    const [notRepository] = yield* captureFolder({ repositories: [scratch], ref, budget: "5 seconds" });

    const locked = yield* newRepository("case-5-index-lock");
    yield* write(locked, ".git/index.lock", "");
    yield* write(locked, "a.txt", "changed while a Git command of the person runs\n");
    const [whileLocked] = yield* captureFolder({ repositories: [locked], ref, budget: "5 seconds" });

    return [
      check(
        "a capture that is too slow gives data, not a failure of the turn",
        timedOut?.checkpoint === null && timedOut.error?.reason === "timeout",
        timedOut?.error,
      ),
      check(
        "the turn waits no longer than the limit (30 ms) plus the start of the processes",
        waited < 1000,
        `${waited} ms`,
      ),
      check(
        "the Git process of the capture is stopped",
        childrenAfterTimeout.length === 0,
        childrenAfterTimeout,
      ),
      check("the temporary index is removed after the time limit", leftover.length === 0, leftover),
      check("a capture that passed its time limit makes no ref", refAfterTimeout === 1),
      check("the next capture in that Repository is correct", second?.checkpoint !== null, second?.error),
      check(
        "the turn has no diff when its first checkpoint is missing",
        noDiff._tag === "Failure",
        noDiff._tag === "Failure" ? noDiff.failure.message : "",
      ),
      check(
        "a file that Git cannot read makes the capture fail as data",
        failed?.checkpoint === null && failed.error?.reason === "git-failed",
        failed?.error?.message,
      ),
      check(
        "a folder that is not a Repository gives a failure as data",
        notRepository?.checkpoint === null,
        notRepository?.error?.message,
      ),
      check(
        "a capture is correct while `index.lock` of the person exists",
        whileLocked?.checkpoint !== null,
        whileLocked?.error,
      ),
    ];
  }),
);

export const captureCases = [case1, case3, case4, case5];
