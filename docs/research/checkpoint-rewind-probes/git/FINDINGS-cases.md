# Git: the facts of each case

A part of [Git: the capture, the turn diff, the restore, and the cleanup](FINDINGS.md).

## The facts of each case

### Case 1: the capture (GC-40)

- The ref has no reflog. `git branch --all` does not show it. A clone does not get it. `git push
  --all` does not send it [R].
- **`git push --mirror` sends the ref** [R]. `git log --all` shows the checkpoint commit [R].
- A Repository with no commit gets a checkpoint with no parent [R].
- The checkpoint holds each file as it is in the folder, not as it is staged [R].
- **A file that becomes ignored after a capture stays in the next checkpoint** when the capture
  starts from the kept index. `git add -A` does not remove an entry that is in the index. It is
  not in the checkpoint when the capture starts from the index of the person [R].

### Case 2: the time (GC-42)

Each number is one measurement, in milliseconds. The case ran two times. In the **quiet run** the
load average of the machine was 3.7 to 5.2. In the **loaded run**, four Harness probes ran at the
same time, and the load average was 24 to 35. Each cell is "quiet run / loaded run".

| State                                                             | From `HEAD`        | From the index of the person          | From the kept index       |
| ----------------------------------------------------------------- | ------------------ | ------------------------------------- | ------------------------- |
| This repository (1,721 tracked files), first capture              | 219 / 1,141        | 219 / 640                             | 199 / 483 (later capture) |
| This repository, the worktree of the session with `node_modules`  |                    | 187 / 1,122                           | 95 / 863 (later capture)  |
| 100,000 files, after `git status` of the person                   | **6,526 / 32,889** | 366 / 681                             | 270 / 452 (later capture) |
| 100,000 files, after the time of each file changed, first capture |                    | **4,943 / 50,817**                    | **6,128 / 9,879**         |
| The same, next capture                                            |                    | **5,209 / 14,957**                    | 254 / 314                 |
| 100,000 files and 20,000 new files that are not tracked           |                    | **9,244** / 1,801, then 2,791 / 1,393 | 334 / 452 (third capture) |

- The log of the loaded run is not in `out/`: the quiet run wrote the file again. The numbers of
  the loaded run are from its output on 2026-12-17 at 12:06 [R].
- The load of the machine changes a slow capture by a factor of 2 to 10. It does not change the
  order: a capture with current stat data is below 1 second in the two runs [R].
- In the last row, the capture from the kept index came after the two captures from the index of
  the person. Each capture writes the kept index, so that capture did not see the new files for
  the first time [S, `checkpoint.ts`].
- With 100,000 files, a turn diff of 15 files took 39 ms, and a restore took 682 ms, in the quiet
  run [R].
- A capture is fast only when its index has current stat data for each file. If not, Git reads
  each file, and that is the 5 to 9 seconds of the quiet run [R].
- A capture never writes to the index of the person. Thus a capture from the index of the person
  that was slow is slow again at the next turn, until the person runs `git status` (5,209 ms, then
  291 ms after `git status`, in the quiet run) [R].
- **The kept index makes the cost a one-time cost.** The first capture after the time of each file changed is slow also from the kept index (6,128 ms). After one slow capture, the next one is in
  the limit again [R].

### Case 3: two Repositories and a submodule (GC-41)

- The ref of a worktree is in the ref store of its Repository, not in the worktree. The temporary
  index is in the Git folder of the worktree (`.git/worktrees/<name>`) [R].
- The capture of a parent Repository makes no checkpoint in a submodule. A restore of the parent
  does not change a file of the submodule [R].
- t3code takes a checkpoint in each submodule and leaves out a nested Repository
  [S, `vcs/GitVcsDriver.ts:1264`, `:2202`]. The module does not do this.

### Case 5: a failure and the time limit (GC-42)

- The time limit is on the wait of the caller. `captureFolder` gives `{ repository, checkpoint:
  null, error }` for a Repository whose capture failed [R].
- A file that Git cannot read, a folder that is not a Repository: each is a failure as data [R].
- A capture is correct while the file `index.lock` of the person exists, because the capture does
  not use the index of the person for a write [R].
- With no first checkpoint, `diff` fails with `git-failed`, so the turn has no diff [R].
- A capture that stops at its time limit keeps no index [S, `checkpoint.ts`]. The capture at the
  end of a turn has no person who waits, so it can run to its end and write the kept index [I].
- In t3code, only the capture before a turn
  has the limit of 5 seconds, and two captures in a row that pass it stop that capture for the
  folder [S, `orchestration-v2/CheckpointService.ts:41`, `:422`, `:480-487`].

### Case 7: a pull in the turn (GC-43)

- A turn with a pull only has an empty turn diff [R].
- A commit of the agent and a later change that is not committed are in the turn diff [R].
- A merge of a local branch with old commits: its files are in `imported` [R].
- A branch switch in the turn: the files of the other branch are in `imported`. t3code replays the
  switch to give a more exact diff [S, `vcs/GitVcsDriver.ts:1936-2014`]; the module does not [R].

### Case 8: two threads in one folder (GC-43)

- Each thread has its own refs. 20 captures of two threads at the same time in one Repository were
  correct, because each capture has its own temporary index [R].
- The turn diff of a thread holds each change in the folder between its two checkpoints. It does
  not hold a line that a different thread wrote before the first checkpoint [R].
- The two threads write one kept index. The last capture that ends gives the file [I].

### Case 9: the restore (GC-53)

- A file mode is restored. An ignored file is not restored and is not removed [R].
- After the restore, nothing is staged. A file that was not tracked at the checkpoint is not
  tracked after it. The later commit shows as a change that is not staged [R].
- **A staged change of the person is lost as a staged change.** Step 5 sets the index to `HEAD`.
  A checkpoint holds a tree, and it does not hold the index [R].
- The log also has the status for an index that is set to the checkpoint, which is the text of the
  ticket. In that state each file of the checkpoint shows as staged (`A  untracked.txt`) [R].

### Case 10: a restore that fails in the second Repository (GC-54)

- The failure was a folder with no write permission [R].
- The first Repository has its files of before the rewind again, also a file that was not
  tracked. The second ref is removed in each Repository that Cogwork put back [R].
- Cogwork also tries to put back the Repository that failed. That failed for the same cause, so
  its second ref stays: it can be the only copy of the files. Its `a.txt` had the text of before
  the rewind [R].
- With the cause removed, the same restore is correct, and it names the Repository that has no
  checkpoint [R].

### Case 11: the rule of GC-50

`revert-rule.ts` is one pure function. It needs these facts of each thread: the working folder and
its kind, deleted or not, a live Session, the activity, the relation (side chat or Subagent), a
file change in its record, and ended or not.

| Thread set                                      | "Revert files too" |
| ----------------------------------------------- | ------------------ |
| A thread alone on its worktree folder           | Available          |
| A second thread on the folder                   | Not available      |
| An idle side chat that changed no file          | Available          |
| A side chat that changed a file, or with a turn | Not available      |
| A Subagent thread that ended                    | Available          |
| A Subagent thread that works                    | Not available      |
| A deleted thread on the folder                  | Available          |
| Local mode, or a Scratch folder                 | Never available    |
| A thread in a folder inside the worktree folder | Not available      |

### Case 18: the folder comes back (GC-16)

- Git refuses `git worktree remove` for a folder with a file that is not committed, without
  `--force` [R].
- A file that was not committed does not come back with the branch. A restore of the last
  checkpoint brings it back [R].
- **The list of files of a turn must be stored at the end of the turn** (GC-43 says so). The list
  that is calculated again after the folder came back is different: the reflog of `HEAD` of the
  worktree went with the folder, so a committed file of the agent moved to `imported` [R].
- When the branch is gone, `git worktree add` fails with `invalid reference` [R].

### Case 19: the objects after a delete (GC-34)

- The delete is `git update-ref -d` for each ref of `git for-each-ref <prefix>` [R].
- The objects that only the deleted checkpoints had are unreachable. `git gc` removes an
  unreachable object when it is older than `gc.pruneExpire` (the default is 2 weeks) [R].
- `git gc --auto` starts at 6,700 loose objects (the default of `gc.auto`). Cogwork does not have
  to run `git gc` [I].
- The objects of a different thread, and the objects that `HEAD` also has, stay [R].
