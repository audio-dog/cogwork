# Git: the three calls, with their Git commands

A part of [Git: the capture, the turn diff, the restore, and the cleanup](FINDINGS.md).

## The three calls, with their Git commands

The module is `checkpoint.ts`, with `checkpoint-git.ts` (the runner), `checkpoint-numstat.ts`,
`checkpoint-authored-paths.ts` and `checkpoint-folder.ts`. Each command runs with
`-c core.fsmonitor=false -c core.splitIndex=false` and `LC_ALL=C`. Each command ran [R].

### `capture({ repository, ref, seed? })`

| Step | Command                                                                            | Environment      |
| ---- | ---------------------------------------------------------------------------------- | ---------------- |
| 1    | `git rev-parse --path-format=absolute --absolute-git-dir --git-path index`         |                  |
| 2    | `git rev-parse --verify --quiet HEAD^{commit}` (exit code 1 = no commit)           |                  |
| 3    | Make the temporary index `<git folder>/cogwork-checkpoint-index-<uuid>`: see below |                  |
| 4    | `git add -A -- .`                                                                  | `GIT_INDEX_FILE` |
| 5    | `git write-tree`                                                                   | `GIT_INDEX_FILE` |
| 6    | `git commit-tree <tree> -p <HEAD> -m "cogwork checkpoint <ref>"`                   | author `Cogwork` |
| 7    | `git update-ref <ref> <commit>`                                                    |                  |
| 8    | Rename the temporary index to `cogwork-kept-capture-index`                         |                  |

Step 3 uses the first source that exists:

1. **The kept index.** A copy of `cogwork-kept-capture-index`.
2. **The index of the person.** A copy of `index`, then `git read-tree --reset HEAD` on the copy.
3. **`HEAD`.** `git read-tree HEAD` into a new file. Git then reads each file of the folder.

After a copy, the capture sets the time of the new file to the time of its source. Git trusts the
stat data of an index entry only when the index file is older than the file of the folder. t3code
does the same for source 2 [S, `vcs/GitVcsDriver.ts:1566-1585`].

**t3code also keeps the index of the last capture,** one for each checkpoint scope, in the common
Git folder, with a check that the index is not stale [S, `vcs/checkpointCaptureIndex.ts:12-16`,
`vcs/GitVcsDriver.ts:1551-1564`]. The module has one kept index for each Git folder, and no stale
check. When t3code has no kept index, it starts the capture from the index of
the person, or from `HEAD` [S, `vcs/GitVcsDriver.ts:1397`, `:1566-1585`, `:1706-1707`].

The capture removes the temporary index and its `.lock` file at each end, also at an interrupt.

### `diff({ repository, from, to })`

| Step | Command                                                                                      |
| ---- | -------------------------------------------------------------------------------------------- |
| 1    | `git diff --numstat -z --no-color --no-ext-diff --no-textconv <from>^{commit} <to>^{commit}` |
| 2    | `git rev-parse --verify --quiet <ref>^1`, for `from` and for `to`                            |

When the first parent of the two checkpoints is the same commit, each path is from the turn. When
`HEAD` moved in the turn, the call finds the paths that the work changed:

| Step | Command                                                                    |
| ---- | -------------------------------------------------------------------------- |
| 3    | `git log --no-walk --format=%ct <from>^{commit}`                           |
| 4    | `git rev-list --max-age=<time of step 3> <old HEAD>..<new HEAD>`           |
| 5    | `git log --walk-reflogs --format="%H %gs" HEAD`                            |
| 6    | `git log --no-walk=unsorted --format= --diff-merges=remerge <own commits>` |
| 7    | `git diff <old HEAD> <from>^{commit}`                                      |
| 8    | `git diff <new HEAD> <to>^{commit}`                                        |
| 9    | `git log --format= --diff-merges=remerge <new HEAD>..<old HEAD>`           |

Each command of steps 6 to 9 also has `--name-only -z --no-renames --no-ext-diff`.

An "own commit" is a commit of step 4 whose reflog subject is not a ref move (a checkout, a reset,
a fetch, a fast-forward). The pattern is the one of t3code [S, `vcs/GitVcsDriver.ts:622`]. The
result is `{ files, imported }`: `files` is the turn diff, and `imported` holds the paths that a
pull, a merge or a rebase brought.

`diffText` gives the patch on demand: `git diff --patch --no-color --no-ext-diff --no-textconv
<from>^{commit} <to>^{commit} -- :(top,literal)<path>`.

### `restore({ repository, ref })`

| Step | Command                                                                   |
| ---- | ------------------------------------------------------------------------- |
| 1    | `git rev-parse --verify --quiet <ref>^{commit}`                           |
| 2    | `git ls-files --cached --with-tree=<commit> -z -- .`                      |
| 3    | `git restore --source <commit> --worktree --staged -- .`                  |
| 4    | `git clean -fd -- .`, again while a pass removed a file, 4 passes at most |
| 5    | `git reset --quiet -- .`                                                  |

Step 5 sets the index to `HEAD`. t3code has these five steps, and more steps for a sparse checkout [S,
`vcs/GitVcsDriver.ts:2409-2632`].

`captureFolder` and `restoreFolder` do the calls for each Repository of a working folder.
`restoreFolder` first takes a checkpoint of the files as they are, on a second ref. When one
restore fails, it restores each changed Repository from that second ref, in the reverse order.
