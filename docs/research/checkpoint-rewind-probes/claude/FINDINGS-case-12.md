# Claude Code: case 12, the rewind of the conversation

A part of [Claude Code: the turn diff, the rewind of the conversation, and `thread-move`](FINDINGS.md).

## Case 12: the rewind of the conversation

The driver ran three turns in one session and one process: fact A (`HERON`), fact B
(`ZORBLAT-41`), and a short message. Then it took the conversation back to the end of turn 1.

### The option names and the value

- **The options** are `resume: <session id>` and `resumeSessionAt: <uuid>` of `query()`
  [D, `sdk.d.ts` 2337 and 2344–2351]. The SDK starts the CLI with `--resume=<session id>` and
  `--resume-session-at=<uuid>` [R, `case-12-rewind.log`, the `SPAWN` line].
- **The value is the uuid of the last chain entry that stays.** The entry with that uuid stays
  (the docs say "up to and including") [D, `sdk.d.ts` 2345]. For a rewind to the end of turn N, it
  is the uuid of the last `assistant` frame of turn N [R, `case-12-rewind.log`].
- **The uuid of a user message keeps that user message.** With the uuid of the first prompt, the
  agent still had fact A, which that prompt gave. The new prompt got the first prompt as its
  parent, with no answer between them [R, `case-12-rewind-points.log`, variant 4].
- **Where the adapter gets the value.** Each `assistant` frame and each `user` frame (a tool
  result) of the stream has `uuid`. The session file has an entry with the same uuid [R]. The
  probe adapter records the last one of each turn. It gives the turn cursor to the session as a
  CUSTOM event (`claude-probe.turn-cursor`) before `RUN_FINISHED`, so the log of the session has
  it with the turn [R, `case-12-rewind.log`].
- **The uuid of a prompt.** The adapter makes it, and it sends it as `uuid` of the
  `SDKUserMessage`. The session file keeps that uuid for the user entry [R].
- **After the last `assistant` entry of a turn, the chain has entries that the stream does not
  show:** an `attachment` entry (`prompt_snapshot`) and, with a Stop hook of the person, a `system`
  entry (`stop_hook_summary`). A rewind to the last `assistant` uuid removes them. The runs showed
  no effect of that [R, `case-12-rewind-points.log`, "THE END OF TURN 1"].
- In each turn that ran, the last `assistant` uuid was also the last chain entry of the stream
  [R].

### The session id, and the session file

- **The session id does not change.** `forkSession` is not necessary, and `resumeSessionAt` does
  not imply it [R, `case-12-rewind.log`].
- **The session file only grows. The removed turns stay as a dead branch.** The file had 43 lines
  before the rewind and 70 lines after two more turns. The entries of turn 2 and turn 3 are there.
  The prompt after the rewind has the rewind point as its `parentUuid`, so the removed entries are
  not in the chain of the last message [R, `case-12-rewind.log`].
- **With `forkSession: true`** the process gets a new session id. The first session file does not
  change. The file of the fork holds only the turns that stay: it has no text of fact B
  [R, `case-12-rewind-points.log`, variant 7].

### A later plain resume

Cogwork resumes at each new process, so this is the most important fact.

- **After one turn ended in the process that started at the rewind point, a plain resume sees the
  rewound conversation.** A third process with only `--resume` did not know fact B, and it knew
  fact A [R, `case-12-rewind.log`].
- **The CLI does not store the rewind point.** A process that starts with `resumeSessionAt` and
  that gets no prompt writes no chain entry. A plain resume after it has the removed turns again:
  the agent knew fact B [R, `case-12-rewind-points.log`, variant 1].
- Thus the adapter must keep the rewind point, and it must give it to each new process, until a
  turn wrote to the session file in such a process. t3code does this: it keeps
  `nativeConversationHeadRef` and clears it when a turn completed or wrote
  [S, `ClaudeAdapterV2.ts` 17115–17121, 11284–11310, 14962].
- **There is no redo with `resumeSessionAt`.** After a rewind with one turn, the uuid of an entry
  of a removed turn fails: the `result` frame has `subtype: error_during_execution` and the error
  `No message found with message.uuid of: <uuid>`, and the process exits with code 1. A uuid that
  the session never had fails in the same way, and the session file does not change
  [R, `case-12-rewind-points.log`, variants 5 and 6].

### The live process

- **A rewind needs a new process.** The CLI reads `--resume-session-at` only at its start. The
  `Query` object has no call that rewinds the conversation: its calls are at `sdk.d.ts` 3349–3780,
  and the only rewind call is `rewindFiles` (3654) [S].
- **What must happen to the live process:** no turn runs, the adapter ends the process, and the
  next turn starts a new process with `resume` and `resumeSessionAt`. In the run, one process ran
  the three turns. The adapter ended the input of the idle process, and the process ended by itself
  in 69 ms with exit code 0. The next turn ran in a new process, and the turn after it ran in that
  same process [R, `case-12-rewind.log`].
- Background work of the process ends with the process. The probes of
  [#1718](https://github.com/audio-dog/cogwork/issues/1718) ran that [I for this case].

### A point in the middle of a turn

Turn 2 of `rewind-points` ran one `Bash` tool call that printed fact B.

- **The rewind point is the `assistant` entry with the `tool_use`:** the process runs with no
  error. The agent does not know fact B, and it knows fact A. **Hazard: a later plain resume knows
  fact B again.** The agent said "Correction: my previous answer was wrong. The command output
  ZORBLAT-41". The removed `tool_result` entry is not in the parent chain of the file
  [R, `case-12-rewind-points.log`, variant 2]. The CLI gives a tool call its result again when it
  loads the file [I].
- **The rewind point is the `user` entry with the `tool_result`:** the process runs, and the agent
  knows fact A and fact B [R, variant 3].
- Thus a rewind point must not be an `assistant` entry that has a `tool_use`. The SDK docs give the
  same rule: use the last chain entry of the turn that stays [D, `sdk.d.ts` 2393–2400].

### A rewind to the first message

- The first prompt has `parentUuid: null`, and no chain entry is before it
  [R, `case-12-rewind-points.log`]. Thus `resumeSessionAt` has no value that keeps nothing.
- **It is a new Session.** The adapter started a process with no `resume`. The session id is new,
  the agent knew no fact, and the first session file stays on disk [R, `case-12-rewind.log`].
  t3code does the same for `thread_start` [S, `ClaudeAdapterV2.ts` 17081–17103].

### The file checkpointing of the SDK

- **`rewindFiles` and `enableFileCheckpointing` are not involved.** The probe did not set
  `enableFileCheckpointing`, and no process had `CLAUDE_CODE_ENABLE_SDK_FILE_CHECKPOINTING`, which
  is how the SDK turns it on [R, `case-12-rewind.log`] [S, `sdk.mjs` line 195].
- **A rewind of the conversation changes no file.** `secret.txt` of the removed turn 2 stayed
  after each rewind [R, `case-12-rewind-points.log`]. Cogwork restores the files itself with Git.

### `resumeDropsTurn`

`resumeDropsTurn: <uuid of a prompt>` is a guard of the CLI for a rewind that removes one turn
[D, `sdk.d.ts` 2352–2402]. It refuses a rewind that removes two turns:
`Resume rejected by --resume-drops-turn: … would discard entries not attributable to turn …`. It
permits a rewind that removes only the turn that it names [R, `case-12-rewind-points.log`,
variant 8]. A rewind of Cogwork can remove more than one turn, so Cogwork cannot use it.

### The session of the package

- The case ran through one `@tanstack/ai-harness` session. The rewind point went to the adapter
  through a call on the adapter object (`adapter.rewind`), not through the session.
- `session.revert({ messageId })` of the package was accepted with this external adapter. The
  next turn gave the adapter only the messages that stay (`user, assistant, user`). After that
  turn, the transcript of the session had turn 1 and the new turns [R, `case-12-rewind.log`].
- `session.revert` gives the adapter no rewind point: the adapter sees only a shorter
  `options.messages`. It takes the id of a message that stays, so it cannot remove the first
  message [S, `@tanstack/ai-harness` `src/session/state.ts` 971–1021].
