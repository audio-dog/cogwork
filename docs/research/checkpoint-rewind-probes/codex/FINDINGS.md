# Codex: the turn diff, the rewind of the conversation, and `thread-move`

PROTOTYPE results for
[Prototype the checkpoint and the rewind](https://github.com/audio-dog/cogwork/issues/1741), cases
6, 13 and 17 on Codex. The rules are in [`../README.md`](../README.md).

A first agent wrote the drivers and ran them. It stopped before it wrote this file. A second agent
wrote this file from the logs in `out/` and from the source. It ran no case again. It added one
read with no model call (`raw-revert-stored.mjs`). Each fact here comes from a log line or a source
line that the second agent read.

- The CLI: `codex-cli` 0.178.0, as `codex app-server`, with the Host login of this machine.
- The packages: `@tanstack/ai` 1.12.0, `@tanstack/ai-harness` 0.8.0, `@tanstack/ai-codex` 1.3.0,
  `@tanstack/ai-sandbox` 1.7.2, `@tanstack/ai-persistence` 1.2.0,
  `@tanstack/ai-sandbox-local-process` 1.0.1, from the packages of this repository.
- The model: `gpt-6-luna`, with the reasoning effort `low`.
- The Permission mode: Full access (`approvalPolicy: "never"`, `sandbox: "danger-full-access"`).
  Two runs of case 17 used `sandbox: "workspace-write"`.
- The Codex source: `.repos/codex` at commit `30c23de` (2026-12-01). It is not the source of the
  release 0.178.0. Where a run and the source disagree, the run is correct.
- The t3code source: `.repos/t3code` at commit `61ee644f` (2026-12-11).

Each log has the CLI version in its first line. Each log of a case has the packages in its second
line.

## Terms

- A **Harness** is an external coding-agent CLI that Cogwork drives. Here it is Codex.
- A **thread** is the durable conversation in Cogwork. A **Session** is the conversation of one
  Harness in a thread.
- A **Codex thread** is the conversation that Codex keeps. It has an id. A **Codex turn** is one
  turn of a Codex thread. It has an id.
- The **app-server process** is the Harness process: `codex app-server`. It speaks JSON-RPC on its
  standard input and output. One process can hold a Codex thread across many turns.
- A Codex thread is **loaded** in a process after `thread/start` or `thread/resume` in that process.
- The **native conversation** is the copy of the conversation that the Harness keeps. For Codex it
  is one or more **rollout files**: `~/.codex/sessions/<year>/<month>/<day>/rollout-<time>-<id>.jsonl`.
  The state database of Codex (`~/.codex/state_5.sqlite`) names the rollout file that a Codex
  thread uses now.
- The **history mode** of a Codex thread is `paginated` or `legacy`. A **paginated** Codex thread
  gives its turns in pages (`thread/turns/list`). An **ephemeral** Codex thread has no rollout file.
- The **working folder** is the folder in which the agent works. A **worktree folder** is a
  working folder that `git worktree add` made.
- A **checkpoint** is a commit on a hidden ref that Cogwork takes with Git. The **turn diff** is
  the difference of two checkpoints.
- A **rewind** takes the conversation back to a sent message.
- The **probe adapter** is the adapter of this folder (`codex-probe-adapter.mjs`). It drives
  `codex app-server`. It is not the adapter that Cogwork uses today.

## Labels

**[R]** ran (the log file is in `out/`), **[S]** read in source (file and line), **[D]** read in
docs, **[I]** inference. "no session" means that the driver used the raw connection with no
`@tanstack/ai-harness` session.

The short names of the source files:

| Short name              | File                                                                          |
| ----------------------- | ----------------------------------------------------------------------------- |
| `common.rs`             | `.repos/codex/codex-rs/app-server-protocol/src/protocol/common.rs`            |
| `v2/thread.rs`          | `.repos/codex/codex-rs/app-server-protocol/src/protocol/v2/thread.rs`         |
| `v2/turn.rs`            | `.repos/codex/codex-rs/app-server-protocol/src/protocol/v2/turn.rs`           |
| `thread_processor.rs`   | `.repos/codex/codex-rs/app-server/src/request_processors/thread_processor.rs` |
| `revert_thread.rs`      | `.repos/codex/codex-rs/thread-store/src/local/revert_thread.rs`               |
| `CodexAdapterV2.ts`     | `.repos/t3code/apps/server/src/orchestration-v2/Adapters/CodexAdapterV2.ts`   |
| `CodexThreadRevert.ts`  | `.repos/t3code/apps/server/src/provider/CodexThreadRevert.ts`                 |
| The bindings of the CLI | The files that `codex app-server generate-ts` of CLI 0.178.0 writes. [D]      |

## How to run

```sh
cd docs/research/checkpoint-rewind-probes/codex
../../../../node_modules/.bin/node run-all.mjs             # each run, three at a time
../../../../node_modules/.bin/node run-all.mjs case-13 raw # the runs whose title has a word
```

`run-all.mjs` writes `out/<title>.log`. It does not run `raw-revert-stored.mjs`. One run is also one
command:

```sh
../../../../node_modules/.bin/node case-06-turn-diff.mjs                    # EDIT=shell, EDIT=compound
../../../../node_modules/.bin/node raw-revert-facts.mjs
../../../../node_modules/.bin/node raw-revert-stored.mjs <codex thread id>  # no model call
../../../../node_modules/.bin/node case-13-rewind.mjs
../../../../node_modules/.bin/node case-17-thread-move.mjs                  # END=sigkill
HOW=turn-cwd ../../../../node_modules/.bin/node case-17-thread-move.mjs     # SANDBOX=workspace-write
HOW=settings ../../../../node_modules/.bin/node case-17-thread-move.mjs
```

Each run makes a new Git repository in `/tmp/wf1741/codex/<case>-<time>-<pid>/`.
`raw-revert-stored.mjs` makes an empty folder in `/tmp/wf1741-claude/codex/`. Each run uses
`~/.codex` of the person.

## Results

| Case | Sub-case                                                            | Result                                   | Label                                                  |
| ---- | ------------------------------------------------------------------- | ---------------------------------------- | ------------------------------------------------------ |
| 6    | The edit tool and a shell command in one turn (GC-43)               | passed, 11 of 11                         | [R] `case-06-turn-diff.log`, one session               |
| 6    | `apply_patch` as one shell command                                  | passed, 10 of 10                         | [R] `case-06-turn-diff-shell-apply-patch.log`          |
| 6    | `apply_patch` as a part of one longer shell command                 | passed, 10 of 10                         | [R] `case-06-turn-diff-shell-compound.log`             |
| 6    | A turn that changes nothing                                         | passed: the turn diff is empty           | [R] the three logs of case 6                           |
| 13   | A rewind to the end of turn 1 with `thread/revert` (GC-52)          | passed, 21 of 21 for the five steps      | [R] `case-13-rewind.log`, one session                  |
| 13   | A new process resumes the Codex thread after the rewind             | passed: it sees the rewound conversation | [R] `case-13-rewind.log`, step 3                       |
| 13   | `thread/revert`, then `session.revert`                              | passed                                   | [R] `case-13-rewind.log`, step 4                       |
| 13   | A rewind to the first message                                       | passed: the Codex thread has no turn     | [R] `case-13-rewind.log`, step 5                       |
| 13   | A Codex thread that is not paginated (`legacy`)                     | Codex refuses the call                   | [R] `raw-revert-facts.log`, no session                 |
| 13   | An ephemeral Codex thread                                           | Codex refuses the call                   | [R] `raw-revert-facts.log`, no session                 |
| 13   | `thread/revert` while a turn runs                                   | Codex does not refuse: it stops the turn | [R] `raw-revert-facts.log`, no session                 |
| 13   | `thread/revert` in a process that did not load the Codex thread     | Codex refuses the call                   | [R] `raw-revert-facts.log`, no session                 |
| 13   | A new process after a rewind, with no turn after the rewind         | it has the rewound conversation          | [R] `raw-revert-stored.log`, no session, no model call |
| 17   | A new process, the old process ends at the end of its input (GC-21) | passed, 9 of 9                           | [R] `case-17-thread-move.log`, one session             |
| 17   | A new process, the old process ends with SIGKILL                    | passed, 9 of 9                           | [R] `case-17-thread-move-sigkill.log`                  |
| 17   | No new process: `turn/interrupt`, then `turn/start` with `cwd`      | passed, 8 of 8                           | [R] `case-17-thread-move-turn-cwd.log`                 |
| 17   | No new process, no interrupt: `thread/settings/update` in the turn  | the turn that runs does not move, 3 of 3 | [R] `case-17-thread-move-settings-update.log`          |
| 17   | A new process, with `sandbox: "workspace-write"`                    | passed, 10 of 10                         | [R] `case-17-thread-move-workspace-write.log`          |
| 17   | No new process (`turn/start` with `cwd`), with `workspace-write`    | passed, 9 of 9                           | [R] `case-17-thread-move-turn-cwd-workspace-write.log` |

No log is truncated. No log has an assertion that failed.

## Case 6: the turn diff

The driver took checkpoint 0, ran turn 1, took checkpoint 1, ran turn 2, and took checkpoint 2.
It used `capture`, `diff` and `diffText` of `../git/checkpoint-promise.ts`. Each run had one
`@tanstack/ai-harness` session and one app-server process.

- **The turn diff of turn 1** has the two files, with the correct counts: `alpha.txt` +2 −1 and
  `notes.txt` +2 −0. `imported` is empty. The counts of `diff` are equal to the counts of the
  patch text of `diffText`. This is true in each of the three runs [R, the three logs of case 6].
- **The turn diff of turn 2 is empty:** `{ files: [], imported: [] }`, and the patch text is `""`.
  Turn 2 had no tool call. Checkpoint 2 has the tree of checkpoint 1 [R, the three logs].
- The captures did not move `HEAD` or the branch. `git status` showed only the two changed files.
  Thus Codex wrote no file of its own in the working folder [R, the three logs].
- The log line of a checkpoint came about 0.2 s after the end of its turn, in this repository of
  three files [R]. This is not a measurement for a large Repository.

### What the stream showed

The stream of a turn has items. A `fileChange` item is a change that Codex made with its edit tool
(`apply_patch`). A `commandExecution` item is a shell command.

| Run             | How the agent changed `alpha.txt`                         | `fileChange` | `commandExecution` |
| --------------- | --------------------------------------------------------- | ------------ | ------------------ |
| `EDIT=tool`     | The `apply_patch` tool                                    | 1            | 1                  |
| `EDIT=shell`    | `apply_patch` as one shell command                        | 1            | 1                  |
| `EDIT=compound` | `cat alpha.txt && apply_patch <<'PATCH' …` and `printf …` | 0            | 1                  |

- **The change of a shell command never gave a `fileChange` item.** `printf 'x\ny\n' >> notes.txt`
  gave a `commandExecution` item only [R, the three logs].
- **`apply_patch` in a longer shell command gave no `fileChange` item.** The output of the command
  shows that the patch applied (`Success. Updated the following files: M alpha.txt`). The turn
  diff has the file [R, `case-06-turn-diff-shell-compound.log`].
- **`apply_patch` as one shell command gave a `fileChange` item and no `commandExecution` item**
  for that change [R, `case-06-turn-diff-shell-apply-patch.log`]. Codex reads the command of its
  shell tool, and it applies a patch command itself
  [S, `.repos/codex/codex-rs/core/src/tools/handlers/unified_exec/exec_command.rs` 177].
- Thus a turn diff that reads the stream is not complete. The turn diff of two checkpoints is
  complete in each run [R] [I for "not complete" as a rule].

### The edit tool on this machine

- The model catalog of this machine (`model_catalog_json` in `~/.codex/config.toml`) gives no model
  the `apply_patch` tool: no entry has `apply_patch_tool_type`, and `gpt-6-luna` had `null`
  [R, `case-06-turn-diff.log`, the `EDIT TOOL` line].
- Codex adds the `apply_patch` tool only when the model has `apply_patch_tool_type`
  [S, `.repos/codex/codex-rs/core/src/tools/spec_plan.rs` 1400–1403].
- For `EDIT=tool`, the driver wrote a copy of the catalog in the folder of the run. The copy gives
  `gpt-6-luna` the value `"freeform"`. The driver gave the copy to the Codex thread with the
  `config` of `thread/start`. The file of the person did not change [R, the same line]
  [S, `codex-probe-setup.mjs`, `editToolConfig`].

The Git module had no defect in these runs.

## The parts of this document

- [Codex: case 13, the rewind of the conversation](FINDINGS-case-13.md)
- [Codex: case 17, `thread-move` in the middle of a turn](FINDINGS-case-17.md)
- [Codex: what an adapter needs, and what the runs say about the decisions](FINDINGS-adapter-and-decisions.md)
