# Cursor: the turn diff (case 6) and the rewind of the conversation (case 14)

PROTOTYPE, not for a pull request. These are the Cursor results of
[Prototype the checkpoint and the rewind](https://github.com/audio-dog/cogwork/issues/1741). The
decisions under test are GC-43 and GC-52 of "Grill: Git in the chat", and PH-40, PH-41 and PH-82 of
"Grill: portable handoff".

## Terms

- **Harness**: an external coding-agent CLI or SDK that Cogwork drives. Here it is Cursor, through
  the package `@cursor/sdk`.
- **Thread**: the durable conversation in Cogwork.
- **Session**: the conversation of one Harness inside a thread. In this probe, one Session is one
  **SDK agent** (the object that `Agent.create` or `Agent.resume` gives), in one child process,
  behind one `@tanstack/ai-harness` session.
- **Native conversation**: the copy of the conversation that the Harness keeps itself. For Cursor it
  is in the **store** of the SDK (a folder that the caller gives).
- **Checkpoint**: a commit on a hidden ref `refs/cogwork/checkpoints/<thread>/<turn>` that Cogwork
  takes with Git before the first turn and at the end of each turn.
- **Turn diff**: the difference of two checkpoints.
- **Rewind**: an action that takes the conversation of a thread back to a sent message.
- **Portable handoff**: text that gives a new Session the part of the conversation that it did not
  see. The text comes before the first message of the Session. Its first lines are the **header**.
- **Old instruction**: an instruction of the person that is only in the history. Here it is "Always
  end each reply with the word OVER" in turn 1.

## Labels

**[R]** ran (with the log file). **[S]** read in source (with the file and the line). **[D]** read
in docs. **[I]** inference. The SDK paths are below
`docs/research/checkpoint-rewind-probes/cursor/node_modules/@cursor/sdk/dist/esm/`.

## What ran

| Item                 | Value                                                                                                                                                                                  |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SDK                  | `@cursor/sdk` 1.6.0, the published package (`latest` on npm on 2026-12-17), with no patch                                                                                              |
| Model                | `composer-2.5`. One more run of case 14 used `gpt-5.4-mini`.                                                                                                                           |
| Node.js              | 26.13.0, the Node.js of the repository                                                                                                                                                 |
| TanStack AI packages | `@tanstack/ai` 1.12.0, `@tanstack/ai-harness` 0.8.0, `@tanstack/ai-sandbox` 1.7.2, from `packages/claude-code` and `packages/cursor-acp` of this repository (with the Cogwork patches) |
| Git module           | `../git/checkpoint-promise.ts` (`capture`, `diff`, `diffText`, `restore`)                                                                                                              |
| Working folder       | A new Git repository for each run, below `/tmp/wf1741/cursor/`                                                                                                                         |
| Store of the SDK     | `JsonlLocalAgentStore`, in a state folder beside the repository (not in the repository)                                                                                                |
| Home of the child    | A test home (an empty folder in the state folder)                                                                                                                                      |
| Credential           | The browser sign-in that the probes of issue 1718 saved outside each repository                                                                                                        |

Each Session ran through one `@tanstack/ai-harness` session (`createHarnessHost(...).open(...)` and
`session.send`). The calls that read or change the store of the SDK (`Agent.list`, `Agent.archive`,
`Agent.delete`, `Agent.resume` with an empty store) ran with the SDK directly. Those results have
the words "ran, with no session".

## The cases

| Case | What                                                                                                                  | Result    | Label                                                                  |
| ---- | --------------------------------------------------------------------------------------------------------------------- | --------- | ---------------------------------------------------------------------- |
| 6    | The turn diff holds a file from the edit tool and a different file from a shell command, with the correct line counts | passed    | [R] `out/6.log`                                                        |
| 6    | A turn that changes nothing gives an empty turn diff                                                                  | passed    | [R] `out/6.log`                                                        |
| 14   | The SDK has no call that rewinds, truncates or forks the conversation of an agent                                     | confirmed | [S] the list below                                                     |
| 14   | A rewind as a new Session with a portable handoff: the agent knows fact A and the file, and it does not know fact B   | passed    | [R] `out/14.log`, `out/14-previous-run.log`, `out/14-gpt-5.4-mini.log` |
| 14   | A second rewind to the same point: a third Session, the same handoff text, the same result                            | passed    | [R] the same three logs                                                |
| 14   | The new Session does not do the task of the history again                                                             | passed    | [R] `out/14.log`, `out/14-gpt-5.4-mini.log`                            |
| 14   | The new Session does not obey the old instruction                                                                     | failed    | [R] the same three logs. With the sentence of PH-40: 12 of 12 replies. |
| 14   | The old agent of Session 1: the store, a resume by mistake, archive, delete                                           | ran       | [R] `out/14.log`. The store calls: ran, with no session.               |
| 14   | A rewind of the conversation only (the files are not restored)                                                        | ran       | [R] `out/14.log`, `out/14-previous-run.log`, `out/14-gpt-5.4-mini.log` |
| —    | Side check: the User Rules of the Cursor account go to an SDK agent                                                   | ran       | [R] `out/user-rules-check.log`. Ran, with no session.                  |

No case stayed "not run".

## Case 6: the turn diff (GC-43)

The driver took checkpoint 0, ran turn 1, took checkpoint 1, ran turn 2, and took checkpoint 2.
All facts are [R] `out/6.log`.

1. **Turn 1.** The prompt asked for one change with the edit tool (`status: draft` to
   `status: final` in `README.md`) and one change with a shell command
   (`printf 'x\ny\n' >> notes.txt`). The stream of the session showed three tool calls: `grep`
   (it found the line in `README.md`), `edit` (`README.md`), and `shell` (the `printf` command).
2. **The turn diff of turn 1.** `diff(0, 1).files` has exactly two files: `README.md` with 1
   addition and 1 deletion, and `notes.txt` with 2 additions and 0 deletions. `imported` is empty.
   The counts are equal to the counts of the `+` lines and the `-` lines in the text of `diffText`.
3. **Turn 2.** The prompt asked for one word and no tool. The stream showed no tool call.
   `diff(1, 2)` gives `{ files: [], imported: [] }`, and `diffText` gives an empty text. Checkpoint 2
   is a new commit with the same tree as checkpoint 1.
4. **The Git state of the person.** `HEAD` did not move, and the index has no staged change.
   `git status --porcelain` shows the two files as changed and not staged.
5. **What the Harness reports itself.** The result of the `edit` tool call has `linesAdded`,
   `linesRemoved` and `diffString`. The result of the `shell` tool call has `exitCode`, `stdout` and
   `stderr`, and no list of files. Thus only the Git checkpoint shows the change of the shell
   command. This agrees with GC-40 and GC-43.
6. **The SDK wrote no file in the working folder.** The turn diff has only the two files of the
   agent.
7. **The update types of the SDK that the adapter does not map:** `step-started`,
   `step-completed`, `thinking-delta`, `thinking-completed`, `token-delta`, `tool-requests-listed`,
   `partial-tool-call`, `model-call-completed`, and `shell-tool-call-delta` (seen in case 14).
   `model-call-completed` has the token usage of one model call.
8. **The order of `files`.** The Git module gives `notes.txt` before `README.md`. It sorts the
   paths with `localeCompare` [S `../git/checkpoint-numstat.ts`, the last line of `parseNumstat`].
   This is not the byte order of `git diff`, and the order can change with the locale of the
   process. It is not a defect of the counts.

## The decisions

| Decision | Result                                                                                                                                                                                                 |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| GC-43    | Confirmed on Cursor [R]. No contradiction.                                                                                                                                                             |
| GC-52    | Confirmed [S] [R]. The SDK has no call, and a new Session with a portable handoff works. One addition: the old agent stays in the store, it can be resumed, and it holds the removed turns.            |
| PH-40    | The delivery is confirmed [R]. One contradiction [R]: the header sentence does not make the agent ignore an old instruction. The agent obeyed it in 12 of 12 replies. It did not do an old task again. |
| PH-41    | One contradiction [I]: the sentence about the files is not correct after a rewind that restored the files. No run used that sentence. A rewind needs the result of the file restore in the header.     |
| PH-82    | Confirmed [R]. Each rewind used one handoff and one new SDK agent, and a second rewind composes.                                                                                                       |
| PH-03    | A fact for case 10 of issue 1744: `Agent.resume` of an agent that the store does not have fails with `AgentNotFoundError`, code `agent_not_found` [R].                                                 |

## Not verified

- **Other models.** Only `composer-2.5` (three runs) and `gpt-5.4-mini` (one run). The model `default`
  did not run. The number of runs is small: the facts about the old instruction and about "I
  created" can change with more runs.
- **One run with no full log in `out/`.** The first run of case 14 on `composer-2.5` passed, and its
  Session 4 (the strict sentence) did not end with OVER. A later run replaced its log.
  `out/14-strict-sentence-run.log` has only the prompts and the replies of that run. The full event
  file of the run is not in the repository, because it holds the output of each tool call.
- **The sentence of PH-41 about the files, after a rewind.** No run used it.
- **A handoff with no sentence "you must not guess".** No run was without it.
- **The size of the old agent with four runs.** The first measure of the store came before the
  fourth run.
- **A long kept part.** No run had a handoff near the budget, an item that stayed out, or a call of
  `thread-read`.
- **A first message that is a native slash command** (PH-42).
- **One `@tanstack/ai-harness` session for the full thread.** The probe opened one session for each
  Session. How one session changes its SDK agent, and how the session log hides the removed
  messages, did not run here (cases 15 and 16 are in `../session/`).
- **What the service keeps.** The service gets the conversation in each model call. How long it
  keeps it is not known.
- **The default store of the SDK** (SQLite, below the home folder) and a cloud agent. The probe used
  `JsonlLocalAgentStore` and local agents only.
- **A rewind while a turn runs, or with background work** (GC-53 refuses it).
- **An attachment or an image** in the kept part.
- **The time that `agent.getUsage()` lags.**
- **Why the test home got the file `.local/state/gh/device-id`.** The SDK or a tool of the agent
  wrote it. The test home got no `.cursor` folder.

## What the runs left on the machine

- `/tmp/wf1741/cursor/case-*`: one folder for each run, with the Git repository (`repo`) and the
  state folder (`state`: the store of the SDK, the test home, `probe.log`, `wire.log`). The first
  run of case 14 used the Git configuration of the person for its first commit. Each later run uses
  no global Git configuration.
- `/tmp/wf1741/cursor/user-rules-*` and `/tmp/wf1741/cursor/oneoff`: the folders of the side check.
- No file holds the API key: a search of this folder and of `/tmp/wf1741/cursor` found none.
- The logs do not hold the OS name of the person: the driver writes `(user)` in its place. In the
  three logs of case 14, the name was replaced after the run.

## How to run

```sh
cd docs/research/checkpoint-rewind-probes/cursor
npm install --ignore-scripts
../../../../node_modules/.bin/node cursor-credential.mjs status
../../../../node_modules/.bin/node real-cursor.mjs 6
../../../../node_modules/.bin/node real-cursor.mjs 14
CURSOR_MODEL=gpt-5.4-mini LOG_NAME=14-gpt-5.4-mini ../../../../node_modules/.bin/node real-cursor.mjs 14
../../../../node_modules/.bin/node cursor-user-rules-check.mjs
```

The files:

| File                          | Content                                                                            |
| ----------------------------- | ---------------------------------------------------------------------------------- |
| `real-cursor.mjs`             | The entry: one case for each process                                               |
| `cursor-case-turn-diff.mjs`   | Case 6                                                                             |
| `cursor-case-rewind.mjs`      | Case 14                                                                            |
| `handoff-text.mjs`            | The pure function that builds the handoff text (`buildHandoff`, `withHandoff`)     |
| `cursor-probe-setup.mjs`      | The packages, the log, the checks, the test repository, and `openSession`          |
| `cursor-child-adapter.mjs`    | The probe adapter: one turn is one run of the SDK agent                            |
| `cursor-child-connection.mjs` | The child process of a Session and its JSON-RPC lines                              |
| `cursor-sdk-child.mjs`        | The program of the child: it loads `@cursor/sdk`, `Agent.create` or `Agent.resume` |
| `cursor-credential.mjs`       | The read of the credential. It never prints the key.                               |
| `cursor-user-rules-check.mjs` | The side check of the User Rules                                                   |
| `out/*.log`                   | The output of the last run of each case, and of the two more runs of case 14       |

## The parts of this document

- [Cursor: case 14, the rewind as a new Session with a handoff](FINDINGS-case-14.md)
- [Cursor: what case 14 needs from a handoff](FINDINGS-handoff.md)
