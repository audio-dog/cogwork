# Probes for the checkpoint and the rewind

PROTOTYPE code for
[Prototype the checkpoint and the rewind: the capture on a hidden ref, the turn diff, the restore, and the conversation on each Harness](https://github.com/audio-dog/cogwork/issues/1741).
It is on a prototype branch and it is never merged. The result note is
[`../checkpoint-and-rewind.md`](../checkpoint-and-rewind.md).

A **Harness** is an external coding-agent CLI that Cogwork drives: Claude Code, Codex, Cursor. A
**checkpoint** is a copy of the files of one Repository that Cogwork saves at a turn, as a commit
on a hidden ref. A **rewind** takes the conversation of a thread back to a sent message, and it
can also restore the files.

## Layout

| Folder     | Content                                                                                     |
| ---------- | ------------------------------------------------------------------------------------------- |
| `git/`     | The Git module (capture, diff, restore), and the driver of each case that needs no Harness. |
| `claude/`  | Cases 6, 12 and 17 on Claude Code.                                                          |
| `codex/`   | Cases 6, 13 and 17 on Codex.                                                                |
| `cursor/`  | Cases 6 and 14 on Cursor.                                                                   |
| `session/` | Cases 15 and 16: `session.revert` and the `snapshots()` plugin of `@tanstack/ai-harness`.   |

Each folder has `out/<case>.log` (the output of the last run of a case) and `FINDINGS.md` (the
table of results and the labels). A long `FINDINGS.md` has parts in `FINDINGS-<part>.md` files, and
it links to each part.

## How this work ran

- **Two sessions on 2026-12-17.** The first session wrote the module and the drivers, and it ran
  each case. It stopped before it wrote the result note. The second session ran the Git cases
  again, wrote the Codex findings from the logs and the source, and checked each other
  `FINDINGS.md` against its logs and its source lines. The Harness cases did not run a second time.
- **The logs.** One script changed three things in the logs before the commit: the home folder of
  the person is `~`, the user name is `(user)`, and the name of one private configuration file of
  Codex is `(model catalog of the person).json`. Nothing else in a log changed.

## The Git module

`git/checkpoint.ts` is Effect code. It needs `ChildProcessSpawner`, `FileSystem` and `Path`
(`NodeServices.layer`).

| Call                                         | Result                                                                         |
| -------------------------------------------- | ------------------------------------------------------------------------------ |
| `capture({ repository, ref })`               | `{ repository, ref, commit, tree, head }`. It makes a commit on `ref`.         |
| `diff({ repository, from, to })`             | `{ files, imported }`. Each file has `path`, `additions`, `deletions`.         |
| `diffText({ repository, from, to, paths? })` | The patch text, on demand.                                                     |
| `restore({ repository, ref })`               | The files are equal to the checkpoint. The index is equal to `HEAD`.           |
| `captureFolder`, `restoreFolder`             | The same for each Repository of a working folder (`git/checkpoint-folder.ts`). |

A driver that is not Effect code imports `git/checkpoint-promise.ts`: the same calls return a
Promise. Node.js 26 loads a `.ts` file directly.

```js
import { checkpoints } from "../git/checkpoint-promise.ts";

const ref = (turn) => `refs/cogwork/checkpoints/${threadId}/${turn}`;
await checkpoints.capture({ repository, ref: ref(0) }); // before the first turn
// ... one turn of the Harness ...
await checkpoints.capture({ repository, ref: ref(1) }); // at the end of the turn
const { files } = await checkpoints.diff({ repository, from: ref(0), to: ref(1) });
await checkpoints.dispose(); // at the end of the process
```

## How to run

Use the Node.js of the repository: `<repository>/node_modules/.bin/node` (26.13).

```sh
cd docs/research/checkpoint-rewind-probes/git
../../../../node_modules/.bin/node run-all.ts            # each case that needs no Harness
../../../../node_modules/.bin/tsc -p tsconfig.json       # the type check of the module
```

A Harness driver loads the TanStack AI packages from the packages of this repository, as the
probes of [#1718](https://github.com/audio-dog/cogwork/issues/1718) did (branch
`research/background-work-wake-turn`, folder `docs/research/background-work-probes/`).

## Rules for each probe

1. **A real Harness.** A case that names a Harness runs against the real CLI or the real service.
   A raw script with no `@tanstack/ai-harness` session is permitted when the case is about the
   native conversation of the Harness; label that result "ran, with no session".
2. **Labels.** Each claim in `FINDINGS.md` has one label: **[R]** ran, **[S]** read in source,
   **[D]** read in docs, **[I]** inference. For [R], name the log file. For [S], give the file and
   the line.
3. **A test folder.** A Harness works in a new Git repository in a temporary folder, not in this
   repository. A probe that needs a Harness home uses a test home when the Harness permits it.
4. **No patch.** A probe must not change `node_modules` or a patch file.
5. **Small usage.** Use the smallest model of the Harness that passes the case, and short prompts.
6. **Language.** Write `FINDINGS.md` in ASD-STE100 Simplified Technical English with the terms of
   the glossaries. Write `@tanstack/ai-harness` in full for the package.
