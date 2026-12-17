# Git: the capture, the turn diff, the restore, and the cleanup

PROTOTYPE results for cases 1 to 5, 7 to 11, 18 and 19 of
[Prototype the checkpoint and the rewind](https://github.com/audio-dog/cogwork/issues/1741). Date:
2026-12-17.

**Versions.** Git 2.50.1 (Apple Git-155), Node.js 26.13.0, macOS on APFS, `effect` as installed in
this repository. t3code at `61ee644f`; a path with no repository is in `.repos/t3code/apps/server/src`.

**Labels.** **[R]** ran, with the log file in `out/`. **[S]** read in source, with the file and the
line. **[I]** inference.

## Terms

- A **checkpoint** is a copy of the files of one Repository at one moment. It is a commit on a
  hidden ref.
- A **hidden ref** is a ref below `refs/cogwork/checkpoints/`. Git does not show it as a branch.
- The **index of the person** is the file `index` in the Git folder of the Repository.
- A **temporary index** is an index file that one capture makes and removes.
- The **kept index** is the temporary index of the last capture. The capture keeps it in the Git
  folder as `cogwork-kept-capture-index`.
- The **turn diff** is the difference of two checkpoints.

## How to run

```sh
cd docs/research/checkpoint-rewind-probes/git
../../../../node_modules/.bin/node run-all.ts        # each case; `run-all.ts 9 10` runs two
```

Each case makes its Repositories below `/tmp/wf1741/git/`. All 12 cases ran two times on
2026-12-17, in two worktrees of this repository. Each time, 12 of 12 cases passed, with 116 checks
[R]. The logs in `out/` are from the second run.

## The table of results

| Case | Result                                                                                                                                                                                                                                                                                         | Label        |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| 1    | Passed. The capture makes a commit on `refs/cogwork/checkpoints/…` with `HEAD` as its parent. The index, `HEAD`, the branch, the stash and `git status` do not change. An untracked file is in it. An ignored file is not.                                                                     | [R] `1.log`  |
| 2    | Passed, with a condition. In this repository the first capture took 219 ms. With 100,000 files it took 366 ms from a current index of the person, and 4.9 to 9.2 seconds in three other states (10 to 51 seconds on a loaded machine). A later capture from the kept index took 254 to 452 ms. | [R] `2.log`  |
| 3    | Passed. Each Repository of a worktree folder gets one checkpoint. A submodule is one commit entry in the checkpoint of its parent, and it gets a checkpoint only from a capture in its own folder.                                                                                             | [R] `3.log`  |
| 4    | Passed. With a staged change, and with a merge in progress, the capture changes nothing. `MERGE_HEAD` stays, and the person completes the merge after the capture.                                                                                                                             | [R] `4.log`  |
| 5    | Passed. A capture that fails or that passes its time limit is data. The wait was 32 ms for a limit of 30 ms. The Git process stops, no ref is made, and the next capture is correct.                                                                                                           | [R] `5.log`  |
| 7    | Passed. The files of a pull are not in the turn diff, for a fast-forward, a merge commit and a rebase. They are in `imported`.                                                                                                                                                                 | [R] `7.log`  |
| 8    | Ran. The turn diff of thread A holds the file that thread B wrote in the same time. A checkpoint cannot tell which thread changed a file.                                                                                                                                                      | [R] `8.log`  |
| 9    | Passed, with one difference from the ticket text. The files are equal to the checkpoint. The index is equal to `HEAD`, not to the checkpoint. `HEAD`, the branch and the later commit stay.                                                                                                    | [R] `9.log`  |
| 10   | Passed. The second Repository fails, and the first one gets its files of before the rewind again.                                                                                                                                                                                              | [R] `10.log` |
| 11   | Passed. The rule of GC-50 gives the decided answer for the four cases of the ticket, and for seven more.                                                                                                                                                                                       | [R] `11.log` |
| 18   | Passed. The checkpoints stay after the removal of the worktree, `git worktree prune` and `git gc --prune=now`. The folder comes back from its local branch.                                                                                                                                    | [R] `18.log` |
| 19   | Ran. After the delete of the refs, the objects stay. `git gc` with the default settings keeps them for 2 weeks. `git gc --prune=now` removes them.                                                                                                                                             | [R] `19.log` |

## What the runs say about the decisions

| ID    | Fact                                                                                                                                                                                                                                    |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GC-40 | Confirmed. Add: the capture keeps its index between captures, as t3code does. The module has no stale check for that index. Add: `git push --mirror` sends the refs, and `git log --all` shows them.                                    |
| GC-41 | Confirmed for the Repositories of a worktree folder. A submodule gets no checkpoint from the capture of its parent: a decision is necessary (see "Not verified").                                                                       |
| GC-42 | Confirmed, with a condition: in a Repository of 100,000 files, the first capture is fast only when the index of the person is current (366 ms). If not, it took 4.9 to 9.2 seconds. The kept index is necessary for the later captures. |
| GC-43 | Confirmed. The stored list is the authority: a later calculation can give a different list (case 18).                                                                                                                                   |
| GC-53 | More exact: a restore sets the files to the checkpoint, and it sets the index to `HEAD`. A staged change of the person does not stay staged. The dialog must say this.                                                                  |
| GC-54 | Confirmed. Add: Cogwork takes a checkpoint of each Repository before it restores, and it keeps that checkpoint in a Repository that it could not put back.                                                                              |
| GC-50 | Confirmed as a pure function of thread facts.                                                                                                                                                                                           |
| GC-16 | Confirmed. The checkpoints stay when the folder goes.                                                                                                                                                                                   |
| GC-34 | Confirmed. The delete of the refs frees no disk space at once. Git removes an object at a `git gc` when the object is older than 2 weeks.                                                                                               |

## Not verified

- **Windows and Linux.** Each case ran on macOS only.
- **A sparse checkout, Git LFS, a file filter, long paths.** t3code has code for each
  [S, `vcs/GitVcsDriver.ts:1337-1440`, `:2434-2570`]. The module has none.
- **A submodule and a nested Repository in the capture of the parent.** The module leaves a
  submodule as one commit entry.
- **A Repository with more than 100,000 files,** and a file system that is slow (a network
  folder).
- **A crash in the middle of a capture.** The temporary index file would stay in the Git folder.
  Nothing removes an old one.
- **A restore that fails in the middle of one Repository** can leave that Repository in part
  restored, when Cogwork also cannot put it back.
- **The kept index with two threads** that capture at the same time: the result was correct in
  case 8, and the time was not measured.

## The parts of this document

- [Git: the three calls, with their Git commands](FINDINGS-calls.md)
- [Git: the facts of each case](FINDINGS-cases.md)
