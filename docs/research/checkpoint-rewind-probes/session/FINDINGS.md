# Findings: `session.revert` and the `snapshots()` plugin of `@tanstack/ai-harness`

PROTOTYPE results for cases 15 and 16 of
[Prototype the checkpoint and the rewind](https://github.com/audio-dog/cogwork/issues/1741). Date:
2026-12-17.

**Versions.** `@tanstack/ai-harness` 0.8.0 with the Cogwork patch, `@tanstack/ai` 1.12.0,
`@tanstack/ai-persistence` 1.2.0, `@tanstack/ai-claude-code` 1.2.0, `@tanstack/ai-sandbox` 1.7.2 (the
packages in `packages/engine/node_modules` and `packages/claude-code/node_modules`). Node.js 26.13.0.
`claude` CLI 2.1.351, Claude Agent SDK 0.3.347, model `haiku`.

**Labels.** **[R]** ran, with the log file in `out/`. **[S]** read in source, with the file and the
line. **[D]** read in docs. **[I]** inference. A source path with no folder is below
`packages/engine/node_modules/@tanstack/ai-harness/src/`. The Cogwork patch does not change a line
that this note refers to (`patches/@tanstack__ai-harness@0.8.0.patch`).

## Terms

- **Harness**: an external coding-agent CLI that Cogwork drives (Claude Code, Codex, Cursor).
- **`@tanstack/ai-harness`**: the session layer of TanStack AI. It is not a Harness.
- **session**: the object of `@tanstack/ai-harness` for one thread (`host.open`).
- **Session**: the native conversation of a Harness (the Cogwork glossary term).
- **External Harness adapter**: an adapter that drives a Harness. One CLI turn is one model call for
  TanStack AI, with no tool phase.
- **Log**: the session log of `@tanstack/ai-harness` for one thread. A **record** is one row of the
  log. A **public event** is a record of type `harness.event`: only these records are on the feed,
  and only they have a cursor that a client gets (`log.ts:2996-3008`).
- **Transcript**: the list of messages that `session.transcript()` gives.
- **Client**: a reader that follows the log by cursor (`host.observe(...).events({ from })`).
- **Fold**: the function that makes the timeline from the public events (SS-52). In the probe it is
  `makeFold` in `probe-setup.mjs`: `StreamProcessor` of `@tanstack/ai`, and a user message that
  enters at `harness.input.applied`.
- **Rewind**: the Cogwork feature. **Revert**: the call `session.revert` of the package.
- **Own cut**: a rewind of the log that a Cogwork plugin makes with `ctx.emit` and
  `ctx.session.replaceTranscript`, with no `session.revert`.

## How the cases ran

- **The store.** A SQLite file with `node:sqlite` (`sqlite-stores.mjs`). It is a port of the memory
  reference stores of `@tanstack/ai-persistence` (`memory.ts:739-1124`, `1203-1311`) to the tables of
  the earlier prototype. The SQLite stores of the earlier prototype did not run: they are Effect code
  on the `SqlClient` of the Control store, and this branch does not have those files. The conformance
  suite did not run on the new stores.
- **The adapters.** `scriptedExternalAdapter` (`probe-setup.mjs`) is a scripted external-style
  adapter: one call is one full turn, the tool events come resolved, and the run ends with
  `finishReason: "stop"`. The real adapter is the Claude probe adapter of #1718, copied with no
  change (`claude-background-probe-adapter.mjs`, `claude-connection.mjs`).
- **The flow.** Turn 1 says fact A. Turn 2 says fact B. Turn 3 is short. Then `session.revert` to the
  last message of turn 1. Then turn 4.

```sh
cd docs/research/checkpoint-rewind-probes/session
../../../../node_modules/.bin/node run.mjs 15-main          # also 15-edges, 15-busy, 15-restart,
                                                            # 15-own-cut, 15-truncate, 16-scripted, 16-control
npm install --ignore-scripts
../../../../node_modules/.bin/node run-claude.mjs 15-claude # also 16-claude
```

## The table of results

| Case   | Sub-case                                                                        | Result                                                                                                                                                         | Label                                                |
| ------ | ------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| 15     | The source of `session.revert`                                                  | The target is a message id of the transcript. It writes one record and one public event. It deletes no record. It calls no adapter.                            | [S] see section 1                                    |
| 15     | The main flow, scripted adapter, SQLite store                                   | Passed: 25 of 25 checks.                                                                                                                                       | [R] `15-main.log`                                    |
| 15     | The main flow, real Claude adapter (Haiku)                                      | Passed: 14 of 14 checks. The records and the events are the same as with the scripted adapter.                                                                 | [R] `15-claude.log`                                  |
| 15     | What a client gets after the revert                                             | One public event: `CUSTOM harness.revert { messageId }`. At the next turn: `CUSTOM harness.revert { messageId: null }`.                                        | [R] `15-main.log`                                    |
| 15     | The same fold computes the new timeline                                         | Only with a new rule for `harness.revert`. With no rule the fold continues to show the 6 messages.                                                             | [R] `15-main.log`                                    |
| 15     | A client from cursor 0 after the revert                                         | It gets the events of the removed turns, then the revert event. Its fold is equal to the transcript.                                                           | [R] `15-main.log`                                    |
| 15     | The cursor                                                                      | It only increases, in each run.                                                                                                                                | [R] `15-main.log`, `15-claude.log`                   |
| 15     | `keepLogRecords: 'all'`                                                         | No row is deleted or changed: 60 rows after turn 3, 63 after the revert, 86 after turn 4, 107 after a restart and turn 5.                                      | [R] `15-main.log`                                    |
| 15     | The setting that deletes records                                                | `keepLogRecords: 'since-snapshot'`. The default is `'all'`. With it the store had 0 rows, and a new host gave a client `harness.gap`.                          | [S] `host.ts:369-375`, `1665`; [R] `15-truncate.log` |
| 15     | The fourth turn                                                                 | The adapter gets the messages of turn 1 and the new message. The new records go to the end of the log.                                                         | [R] `15-main.log`, `15-claude.log`                   |
| 15     | The hidden messages after the next turn                                         | They do not come back: not in the transcript, not in a fork, not for `unrevert`. A revert or a fork to a removed id is refused.                                | [R] `15-main.log`                                    |
| 15     | A redo before the next turn                                                     | It exists. `session.unrevert()` brings the messages back. A second revert to a later hidden message also brings messages back.                                 | [R] `15-edges.log`                                   |
| 15     | A restart after turn 4                                                          | The transcript and the fold from cursor 0 are the rewound conversation with turn 4.                                                                            | [R] `15-main.log`, `15-claude.log`                   |
| 15     | A restart between the revert and turn 4 (kill 300 ms after the revert)          | The revert stands. The client gets the revert event from its cursor. Turn 4 gets no removed message.                                                           | [R] `15-restart.log`                                 |
| 15     | A restart between the revert and turn 4 (kill in the tick in which it resolved) | **The public event is lost.** The transcript is rewound, but no fold is equal to it: the fold shows 8 messages, the transcript 4.                              | [R] `15-restart.log`                                 |
| 15     | The native conversation                                                         | The adapter gets no signal. With no native rewind, Claude still knows fact B: its reply was "APRICOT BISON".                                                   | [R] `15-claude.log`                                  |
| 15     | A revert while a turn runs, with a queued input, with an open request           | The package refuses each one: `{ status: 'rejected', reason: 'busy' }`.                                                                                        | [R] `15-busy.log`                                    |
| 15     | A revert just after a `send`, with no wait between them                         | The revert is accepted. The adapter of the turn gets all messages. At the end, the revert hides that new turn too.                                             | [R] `15-busy.log`                                    |
| 15     | A revert to the first message                                                   | The first message stays. `session.revert` cannot make an empty transcript.                                                                                     | [R] `15-edges.log`                                   |
| 15     | The own cut (a Cogwork plugin, no `session.revert`)                             | Passed: 19 of 19 checks. It also cuts to an empty transcript, it has no redo, and the kill in the tick loses nothing.                                          | [R] `15-own-cut.log`                                 |
| 16 (a) | `snapshots()` with the scripted external-style adapter that writes a file       | No `tanstack/snapshots:step` record. `session.revert` and `/undo` restore no file.                                                                             | [R] `16-scripted.log`                                |
| 16 (b) | `snapshots()` with the real Claude adapter; the agent runs `Write`              | No `tanstack/snapshots:step` record. `session.revert` restores no file.                                                                                        | [R] `16-claude.log`                                  |
| 16 (c) | Control: a model-provider style adapter and a tool that `chat()` runs           | One `tanstack/snapshots:step` record. `session.revert` removes the file, and `session.unrevert` brings it back.                                                | [R] `16-control.log`                                 |
| 16     | What the plugin needs                                                           | A folder (`root`), a folder for its shadow Git repositories (`dataDir`), the `git` CLI, and a tool phase of `chat()`. It does not need `@tanstack/ai-sandbox`. | [S] see section 9                                    |

## What Cogwork must build

1. **How the log hides the later messages.** Two ways passed. Each one keeps all records
   (`keepLogRecords: 'all'`) and keeps the cursor monotonic.
   - _With `session.revert`:_ Cogwork never calls `unrevert`; it refuses a target that is not in
     `session.transcript()`; it finds a target message with an id (the last message before the sent
     message); and it has a different path for a rewind to the first sent message (GC-51), because
     `session.revert` cannot remove it. It also needs item 3.
   - _With the own cut:_ one Cogwork plugin with `ctx.emit` and `ctx.session.replaceTranscript`.
     Cogwork does the idle check and holds the sends itself. This is the recommended way: it has no
     redo, it can cut to any point, its event carries Cogwork facts (SS-42), and its event is
     written before the cut.
2. **One sequence for each thread.** The module that holds the session must run a rewind and a send
   of one thread one after the other. The check of the package is not sufficient (section 7).
3. **A public fact that cannot be lost.** With `session.revert`, a crash can lose the public event
   while the transcript is rewound. Cogwork must write its own event before the revert (the plugin
   event of item 1), or it must compare the transcript and the timeline at the open of a thread.
4. **The client fold (SS-52).** One new rule in the Cogwork reducer: at the rewind event, remove
   each message after the target (`StreamProcessor.removeMessagesAfter`), or each message when the
   target is "no message". The same rule serves a client that continues and a client that starts
   from cursor 0. The property test of SS-60 must have a case with a rewind.
5. **The projector (SS-30, SS-31).** One new case: at the rewind event, mark the turn rows after the
   target as removed. The rows stay, because their tokens were used (SS-33). The event of the own cut
   can carry the turn ids directly.
6. **The rewind point for the adapter.** A row that Cogwork changes in place (SS-43), written with
   the rewind and cleared after the native rewind: the target message, and what the adapter needs
   for its Harness call. The adapter reads it from the module that holds the Harness process, or
   from `options.modelOptions` of the next turn. The package gives no signal.
7. **The order of GC-52.** The log rewind, then the native rewind (or a new Session with a handoff),
   then the files. Cogwork runs the three steps; `session.revert` runs only the first.
8. **No `snapshots()` plugin.** The Git checkpoint of GC-40 restores the files.

## Decisions that these results touch

- **GC-40:** confirmed, now [R]. Correct the reason: the plugin needs a tool phase of `chat()`, and
  it does not need `@tanstack/ai-sandbox`.
- **GC-52:** no contradiction. The run shows that the log rewind and the native rewind are two
  steps, and that the package gives no hook for the second.
- **GC-53 ("There is no redo"):** the package has a redo until the next turn (`unrevert`, and a
  revert to a hidden message). Cogwork must close the two, or use the own cut.
- **GC-53 ("Cogwork refuses a rewind while a turn runs"):** the package also refuses, but a rewind
  that comes just after a send is accepted and then hides the new turn.
- **GC-51 (a rewind to the first message that the Trigger sent):** `session.revert` cannot do it.
  The own cut can.
- **SS-20:** confirmed. One consequence: the text of the removed turns stays in the Thread store
  until the thread is deleted or the conversation of a Run is removed (SS-02, SS-03).
- **SS-31 and SS-53 (public events only; what a person saw is what the store has):** with
  `session.revert`, the store can hold the rewind as a bookkeeping record with no public event.
- **SS-50, SS-55 (the cursor):** no contradiction. The cursor stays monotonic and correct across a
  restart.
- **SS-52, SS-60 (one fold):** no contradiction, with the new rule. With `session.revert` the rule
  is wrong after an `unrevert`.

## Not verified

- **The stores.** The SQLite stores of the probe did not pass the conformance suite. The Thread
  store of the build is a different implementation.
- **The repair after a crash between the two writes** of the own cut, and of `session.revert`.
- **The native rewind.** `resumeSessionAt`, the Codex rollback and the Cursor handoff are the
  cases of the other folders. This folder shows only that `session.revert` does not do them.
- **A rewind in a thread with tool turns, Subagents, steers, notes, or a compaction.** The flow has
  text turns only. A note waits while a revert stands (`session/base.ts:1439-1444`) [S].
- **Work that is not a chat turn while a revert stands** (a command, an agent run, `host.transfer`).
  Only a chat turn calls `commitRevert`, and the model context keeps the hidden messages until then
  (`session/turn.ts:620-625`, `session/state.ts:503-506`) [S]. It did not run.
- **A session with the status `requires_action`,** and a thread with a wait of the log (a background
  agent, a question between turns).
- **Two hosts.** `revert` runs only on the host that gets the call. Cogwork has one daemon.
- **A long thread,** and the time of `replaceTranscript` on it.
- **The setting sources of the CLI.** With no setting source, the `claude` CLI of this machine
  answered "You've hit your individual spend limit". The Claude cases ran with the setting source
  `user`, in the real home of the person, because the sign-in is there. That first run is not in a
  log file.
- **ADR 0071** was not read: it is not in this worktree.

## The parts of this document

- [The log: the source of `session.revert`](FINDINGS-revert-source.md)
- [The log: the client, a later turn, and a daemon restart](FINDINGS-client-and-restart.md)
- [The log: the `snapshots()` plugin, and the own cut](FINDINGS-snapshots-and-own-cut.md)
