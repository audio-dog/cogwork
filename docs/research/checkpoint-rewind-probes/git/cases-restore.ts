import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";

import { check, checkpointRef, fact, git, newRepository, probeCase, read, run, write } from "./case-kit.ts";
import { restoreFolder } from "./checkpoint-folder.ts";
import { capture, restore } from "./checkpoint.ts";
import { canRevertFiles, type ThreadFacts } from "./revert-rule.ts";

/** The files of the folder that differ from a checkpoint: empty when the folder is equal to it. */
const differenceFromCheckpoint = Effect.fnUntraced(function* (repository: string, ref: string) {
  const probe = checkpointRef("probe", "compare");
  yield* capture({ repository, ref: probe });
  const names = yield* git(repository, "diff", "--name-status", "--no-renames", ref, probe);
  yield* git(repository, "update-ref", "-d", probe);
  return names;
});

const afterCheckpointWork = Effect.fnUntraced(function* (repository: string) {
  const fs = yield* FileSystem.FileSystem;
  yield* write(repository, "a.txt", "one\ntwo\nthree\nfour, committed after the checkpoint\n");
  yield* write(repository, "committed.txt", "a new file in a later commit\n");
  yield* git(repository, "add", "-A", "a.txt", "committed.txt");
  yield* git(repository, "commit", "--quiet", "-m", "a commit after the checkpoint");
  yield* write(repository, "a.txt", "one\ntwo\nthree\nfour\nfive, not committed\n");
  yield* write(repository, "src/b.txt", "alpha\nstaged after the checkpoint\n");
  yield* git(repository, "add", "src/b.txt");
  yield* write(repository, "later.txt", "a file that the agent made after the checkpoint\n");
  yield* write(repository, "nested/deep/later.txt", "a new folder after the checkpoint\n");
  yield* fs.remove(`${repository}/untracked.txt`);
  yield* fs.remove(`${repository}/tool.sh`);
  yield* write(repository, "debug.log", "ignored, written after the checkpoint\n");
});

const case9 = probeCase(
  "9",
  "A restore to a checkpoint changes the files only: HEAD, the branch and a later commit stay (GC-53)",
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const repository = yield* newRepository("case-9");
    yield* write(repository, "untracked.txt", "not tracked at the checkpoint\n");
    yield* write(repository, "tool.sh", "#!/bin/sh\necho tool\n");
    yield* fs.chmod(`${repository}/tool.sh`, 0o755);
    yield* write(repository, "debug.log", "ignored, written before the checkpoint\n");
    const ref = checkpointRef("thread-9", 0);
    yield* capture({ repository, ref });

    yield* afterCheckpointWork(repository);
    const headBefore = yield* git(repository, "rev-parse", "HEAD");
    const branchBefore = yield* git(repository, "symbolic-ref", "HEAD");

    yield* restore({ repository, ref });

    const difference = yield* differenceFromCheckpoint(repository, ref);
    const mode = yield* run(repository, "stat", ["-f", "%Lp", "tool.sh"]);
    const status = yield* git(repository, "status", "--porcelain", "--untracked-files=all");
    const staged = yield* git(repository, "diff", "--cached", "--name-only");
    const log = yield* git(repository, "log", "--format=%s");
    const ignored = yield* read(repository, "debug.log");

    const indexVariant = yield* newRepository("case-9-index-of-the-checkpoint");
    yield* write(indexVariant, "untracked.txt", "not tracked at the checkpoint\n");
    yield* write(indexVariant, "tool.sh", "#!/bin/sh\necho tool\n");
    yield* capture({ repository: indexVariant, ref });
    yield* afterCheckpointWork(indexVariant);
    const commit = yield* git(indexVariant, "rev-parse", ref);
    yield* git(indexVariant, "restore", "--source", commit, "--worktree", "--staged", "--", ".");
    yield* git(indexVariant, "clean", "-fd", "--", ".");
    const statusWithIndexOfCheckpoint = yield* git(
      indexVariant,
      "status",
      "--porcelain",
      "--untracked-files=all",
    );

    return [
      check("each file of the folder is equal to the checkpoint", difference === "", difference),
      check("a file mode is restored", mode.stdout.trim() === "755", mode.stdout.trim()),
      check("HEAD does not move", (yield* git(repository, "rev-parse", "HEAD")) === headBefore),
      check("the branch does not change", (yield* git(repository, "symbolic-ref", "HEAD")) === branchBefore),
      check(
        "the commit that was made after the checkpoint stays",
        log.includes("a commit after the checkpoint"),
        log,
      ),
      check("nothing is staged after the restore: the index is equal to HEAD", staged === "", staged),
      check(
        "a file that was not tracked at the checkpoint is not tracked after the restore",
        status.includes("?? untracked.txt"),
        status,
      ),
      check(
        "an ignored file is not restored",
        ignored === "ignored, written after the checkpoint\n",
        ignored,
      ),
      fact("`git status` after the restore (the later commit shows as a change that is not staged)", status),
      fact(
        "`git status` when the index is also set to the checkpoint (the ticket text; not used)",
        statusWithIndexOfCheckpoint,
      ),
    ];
  }),
);

const case10 = probeCase(
  "10",
  "A restore in two Repositories, where the second one fails: Cogwork puts the first one back (GC-54)",
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const first = yield* newRepository("case-10-first");
    const second = yield* newRepository("case-10-second");
    const third = yield* newRepository("case-10-no-checkpoint");
    yield* write(second, "locked/file.txt", "the text at the checkpoint\n");
    const ref = checkpointRef("thread-10", 0);
    const preRewindRef = checkpointRef("thread-10", "pre-rewind");
    yield* capture({ repository: first, ref });
    yield* capture({ repository: second, ref });

    yield* write(first, "a.txt", "the work after the checkpoint, in the first Repository\n");
    yield* write(first, "later.txt", "a later file in the first Repository\n");
    yield* write(second, "a.txt", "the work after the checkpoint, in the second Repository\n");
    yield* write(second, "locked/file.txt", "the text after the checkpoint\n");
    yield* fs.chmod(`${second}/locked`, 0o555);

    const targets = [first, second, third].map((repository) => ({ repository, ref }));
    const failed = yield* Effect.result(restoreFolder({ targets, preRewindRef }));
    yield* fs.chmod(`${second}/locked`, 0o755);

    const firstText = yield* read(first, "a.txt");
    const firstLater = yield* read(first, "later.txt");
    const firstSnapshot = (yield* run(first, "git", ["rev-parse", "--verify", "--quiet", preRewindRef]))
      .exitCode;
    const secondSnapshot = (yield* run(second, "git", ["rev-parse", "--verify", "--quiet", preRewindRef]))
      .exitCode;
    const secondText = yield* read(second, "a.txt");

    const repaired = yield* Effect.result(restoreFolder({ targets, preRewindRef }));
    const firstAfterSuccess = yield* read(first, "a.txt");
    const secondLockedAfterSuccess = yield* read(second, "locked/file.txt");

    return [
      check(
        "the restore of the folder fails when one Repository fails",
        failed._tag === "Failure",
        failed._tag === "Failure" ? String(failed.failure) : "",
      ),
      check(
        "the first Repository has its files of before the rewind again",
        firstText === "the work after the checkpoint, in the first Repository\n",
        firstText,
      ),
      check(
        "a later file of the first Repository is back",
        firstLater === "a later file in the first Repository\n",
        firstLater,
      ),
      check(
        "the checkpoint of before the rewind is removed in the Repository that Cogwork put back",
        firstSnapshot === 1,
      ),
      fact(
        "the second Repository, which failed: the checkpoint of before the rewind stays (exit 0 = stays)",
        secondSnapshot,
      ),
      fact("the second Repository, which failed: the text of `a.txt`", secondText),
      check(
        "with the cause removed, the same restore is correct",
        repaired._tag === "Success",
        repaired._tag === "Success" ? repaired.success : String(repaired.failure),
      ),
      check(
        "the restore names the Repository that has no checkpoint",
        repaired._tag === "Success" &&
          repaired.success.skipped.length === 1 &&
          repaired.success.skipped[0] === third,
        repaired._tag === "Success" ? repaired.success.skipped : "",
      ),
      check(
        "after the correct restore, the first Repository is at the checkpoint",
        firstAfterSuccess === "one\ntwo\nthree\n",
        firstAfterSuccess,
      ),
      check(
        "after the correct restore, the second Repository is at the checkpoint",
        secondLockedAfterSuccess === "the text at the checkpoint\n",
        secondLockedAfterSuccess,
      ),
    ];
  }),
);

const folder = "/data/worktrees/project/feature";
const thread = (id: string, facts: Partial<ThreadFacts> = {}): ThreadFacts => ({
  id,
  workingFolder: { kind: "worktree", path: folder },
  deleted: false,
  liveSession: false,
  activity: "idle",
  relation: "none",
  changedFiles: true,
  ended: false,
  ...facts,
});

const case11 = probeCase(
  "11",
  'The rule of GC-50 ("Revert files too"), calculated',
  Effect.sync(() => {
    const subject = thread("subject");
    const alone = canRevertFiles(subject, [subject]);
    const second = canRevertFiles(subject, [subject, thread("second")]);
    const sideChat = canRevertFiles(subject, [
      subject,
      thread("side", { relation: "side-chat", changedFiles: false }),
    ]);
    const sideChatThatChanged = canRevertFiles(subject, [
      subject,
      thread("side", { relation: "side-chat", changedFiles: true }),
    ]);
    const sideChatThatWorks = canRevertFiles(subject, [
      subject,
      thread("side", { relation: "side-chat", changedFiles: false, activity: "working" }),
    ]);
    const endedSubagent = canRevertFiles(subject, [
      subject,
      thread("sub", { relation: "subagent", ended: true }),
    ]);
    const runningSubagent = canRevertFiles(subject, [
      subject,
      thread("sub", { relation: "subagent", ended: false, liveSession: true }),
    ]);
    const deletedSecond = canRevertFiles(subject, [subject, thread("second", { deleted: true })]);
    const local = canRevertFiles(
      thread("local", { workingFolder: { kind: "project", path: "/code/project" } }),
      [],
    );
    const scratch = canRevertFiles(
      thread("scratch", { workingFolder: { kind: "scratch", path: "/data/scratch/1" } }),
      [],
    );
    const nested = canRevertFiles(subject, [
      subject,
      thread("nested", { workingFolder: { kind: "worktree", path: `${folder}/api` } }),
    ]);
    return [
      check("a thread alone on its worktree folder: available", alone.allowed, alone),
      check("a second thread on the folder: not available", !second.allowed, second),
      check("an idle side chat that changed no file: available", sideChat.allowed, sideChat),
      check(
        "a side chat that changed a file: not available",
        !sideChatThatChanged.allowed,
        sideChatThatChanged,
      ),
      check(
        "a side chat with a turn that runs: not available",
        !sideChatThatWorks.allowed,
        sideChatThatWorks,
      ),
      check("a Subagent thread that ended: available", endedSubagent.allowed, endedSubagent),
      check("a Subagent thread that works: not available", !runningSubagent.allowed, runningSubagent),
      check("a deleted thread on the folder: available", deletedSecond.allowed, deletedSecond),
      check("Local mode: never available", !local.allowed, local),
      check("a Scratch folder: never available", !scratch.allowed, scratch),
      check("a thread in a folder inside the worktree folder: not available", !nested.allowed, nested),
    ];
  }),
);

export const restoreCases = [case9, case10, case11];
