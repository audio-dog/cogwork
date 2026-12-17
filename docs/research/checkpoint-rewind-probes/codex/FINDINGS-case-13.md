# Codex: case 13, the rewind of the conversation

A part of [Codex: the turn diff, the rewind of the conversation, and `thread-move`](FINDINGS.md).

## Case 13: the rewind of the conversation

### The call

- **The method is `thread/revert`.** Its parameters are `threadId` and `beforeTurnId`. `beforeTurnId`
  is the id of the first Codex turn that goes. That turn and each later turn go
  [D, the bindings of the CLI, `v2/ThreadRevertParams.ts`] [S, `v2/thread.rs` 1358–1368].
- **The call is not experimental.** It worked after `initialize` with
  `capabilities.experimentalApi: false` [R, `raw-revert-facts.log`, part 1]. The source has no
  `experimental` mark on it [S, `common.rs` 818–822].
- **The result** has `thread`, `turnsBackwardsCursor` and `itemsBackwardsCursor`. `thread.turns` is
  empty: the caller reads the turns that stay with `thread/turns/list`. The status of the thread is
  `idle` [R, `raw-revert-facts.log`, part 1] [S, `v2/thread.rs` 1373–1385].
- **A notification `thread/reverted`** with the `threadId` comes after the response
  [R, `raw-revert-facts.log`, part 1] [S, `thread_processor.rs` 765–770].
- **No other form of the call exists in CLI 0.178.0.** `numTurns` with no `beforeTurnId` gives
  `Invalid request: missing field beforeTurnId`. `thread/rollback` gives `unknown variant`
  [R, `raw-revert-facts.log`, part 1].
- **`beforeTurnId` must be the id of a Codex turn.** The id of a `userMessage` item gives
  `turn not found: <id>`. An id that the thread never had gives the same error. After the calls
  that failed, the Codex thread had the same turns [R, `raw-revert-facts.log`, part 1].
- **The call changes the conversation only.** The docs of the call say: "It does not revert local
  file changes" [S, `v2/thread.rs` 1358–1360]. `git status`, `HEAD`, the branch and the size of each
  file were the same before and after each rewind [R, `case-13-rewind.log`, steps 2 and 5].

### A Codex thread that is not paginated

- **A new Codex thread is paginated.** `thread/start` with no `historyMode` gave
  `historyMode: "paginated"`, also with `experimentalApi: false` [R, `raw-revert-facts.log`,
  part 1]. Each Codex thread of each session run was paginated [R, each `TURN started in Codex`
  line]. The local store of Codex has the default `Paginated`
  [S, `.repos/codex/codex-rs/thread-store/src/local/mod.rs` 580–582].
- **`historyMode` of `thread/start` is experimental.** With `experimentalApi: false`, the value
  `"legacy"` gives `thread/start.historyMode requires experimentalApi capability`
  [R, `raw-revert-facts.log`, part 1] [S, `v2/thread.rs` 120–123].
- **Codex refuses `thread/revert` for a Codex thread that is not paginated.** The driver started a
  thread with `historyMode: "legacy"` and ran two turns. The call gave the error code −32600 and
  the message `thread/revert only supports paginated threads` [R, `raw-revert-facts.log`, part 2]
  [S, `thread_processor.rs` 2326–2330].
- **The refused call changes nothing.** After it, `thread/turns/list` and `thread/read` gave the
  same two turns. The next turn ran, and the agent gave the first word of the conversation
  (`ONE`) [R, `raw-revert-facts.log`, part 2].
- **Codex refuses `thread/revert` for an ephemeral Codex thread:**
  `ephemeral threads do not support thread/revert` [R, `raw-revert-facts.log`, part 2]
  [S, `thread_processor.rs` 2321–2325].
- **A Codex thread keeps its history mode at a resume.** A resumed thread takes the mode from the
  first line of its rollout file [S, `.repos/codex/codex-rs/history/src/lib.rs` 771–779]. Thus a
  `legacy` thread stays `legacy` [I].
- t3code reads the history mode before the call. For a `legacy` thread it fails the rewind with a
  message for the person [S, `CodexAdapterV2.ts` 10210–10219].

### What the call needs

- **Not a new process.** The call ran in the app-server process that ran the turns. The process id
  was the same after it, and the next turn ran in that process
  [R, `case-13-rewind.log`, step 2].
- **A loaded Codex thread.** In a new process with no `thread/resume`, the call gave
  `thread not found: <id>`. In that same process, `thread/turns/list` with no `thread/resume` gave
  the turns [R, `raw-revert-facts.log`, part 3b] [S, `thread_processor.rs` 2318, 1162–1166].
- **After `thread/resume` in a new process, the call works**
  [R, `case-13-rewind.log`, step 4]. t3code calls `thread/resume` first when the thread is not
  loaded [S, `CodexAdapterV2.ts` 10220–10232].
- **Not an idle thread. Codex does not refuse the call while a turn runs.** Turn 4 ran a
  `sleep` command. The driver called `thread/revert` with `beforeTurnId` = turn 3. The response
  came after 381 ms with a normal result. Turn 4 got `turn/completed` with the status
  `interrupted`. The command process of turn 4 was gone. Turn 3 and turn 4 were not in
  `thread/turns/list`. A new turn then ran in the same process
  [R, `raw-revert-facts.log`, part 3].
- The source agrees: the call stops the thread, waits a maximum of 10 s, cuts the history, and
  loads the thread again in the same process [S, `thread_processor.rs` 2374–2386, 2449–2473,
  2501–2509; `.repos/codex/codex-rs/app-server/src/request_processors/thread_lifecycle.rs`
  918–924].
- **The notifications of that call:** `thread/status/changed` (`idle`), `turn/completed`
  (`interrupted`), `thread/status/changed` (`notLoaded`), `thread/settings/updated`,
  `thread/status/changed` (`idle`) [R, `raw-revert-facts.log`, part 3]. The driver read the list
  when the response came, so `thread/reverted` is not in it.

### The run through one session

The driver ran three turns in one `@tanstack/ai-harness` session and one process: fact A (`HERON`),
fact B (`ZORBLAT-41`), and a shell command that changed `notes.txt`. Then the probe adapter called
`thread/turns/list` and `thread/revert` on the connection, between two turns (`adapter.rewind`).
All facts of this section are [R] `case-13-rewind.log`.

- **The agent does not know a fact of a removed turn.** After the rewind to the end of turn 1, the
  agent answered `UNKNOWN` for fact B. It answered `HERON` for fact A (step 2).
- **That result comes from the Codex thread, not from the session.** In step 2 the transcript of
  the session still had each message (7 messages, 4 of the person). The probe adapter sent only
  the new message to Codex (step 2, `WHAT THE ADAPTER GOT`).
- **The id of the Codex thread does not change** (steps 2, 4 and 5).
- **`thread/turns/list` after the rewind** gave one turn: turn 1 (step 2).

### The rollout files

- **Codex does not change the old rollout file.** It makes a new rollout file. After the first
  rewind, the Codex thread had two files. The old file had the same bytes (94002), and it still
  held fact B. The new file did not hold fact B (step 2) [R].
- **The new rollout file points at a part of the old file.** Its first line has the id of the
  Codex thread and a `history_base`: `{ thread_id, end_ordinal_exclusive: 18, end_byte_offset:
  55238 }`. The file had 3 lines and no turn (step 2) [R]. The name of the new file has a second
  id after the id of the Codex thread: `rollout-<time>-<thread id>_<rollout id>.jsonl` [R].
- **The state database names the new file** for the Codex thread (step 2) [R]. The source says the
  same: "Old rollouts stay intact", and the only change in place is the path in SQLite
  [S, `revert_thread.rs` 15–18, 125, 139–148].
- **Each rewind adds one file.** After three rewinds the Codex thread had four rollout files. The
  third file has a `history_base` that points at the second file. The fourth file (the rewind to
  the first message) has `history_base: null` (the `ROLLOUT FILES (at the end)` lines) [R].
- Thus the text of a removed turn stays on the disk of the person, in an older rollout file [R].

### A later resume in a new process

- **A new process sees the rewound conversation.** The driver ended the process. A new process
  called `thread/resume`. The response named the new rollout file. The agent answered
  `PASSWORD=UNKNOWN NAME=HERON`. `thread/turns/list` gave turn 1 and the three turns after the
  rewind, and not the removed turns (step 3) [R].
- **Codex stores the rewind when the call returns. A turn after the rewind is not necessary.** In
  part 1 of `raw-revert-facts.log`, the process ended directly after the rewind. A new process
  that did not load that Codex thread gave one turn with `thread/turns/list` (the turn that
  stays), and `thread/read` named the new rollout file [R, `raw-revert-stored.log`, no session, no
  model call].
- The same is true after a rewind while a turn ran, with one more turn after it: a new process gave
  the two turns that stay and the new turn [R, `raw-revert-facts.log`, part 3b].

### How an adapter maps a sent message to `beforeTurnId`

- **One message that starts a turn is one Codex turn.** The id of the turn is in the response of
  `turn/start`, and `thread/turns/list` gives the same id [R, `case-13-rewind.log`, the
  `TURN started in Codex` lines and the `CODEX TURNS` lines].
- **A steer does not make a new Codex turn.** A steer is a message that the person sends while a
  turn runs (`turn/steer`). The turn then has two `userMessage` items
  [R, `raw-revert-facts.log`, part 3].
- **An interrupted turn stays one Codex turn,** with the status `interrupted`
  [R, `raw-revert-facts.log`, part 3].
- Thus the mapping is: find the Codex turn that the message started, and give its id as
  `beforeTurnId` [R, `case-13-rewind.log`, the `MAPPING` line]. A count of turns from the end is
  not a parameter of the call [R].
- A rewind to a message that was a steer cannot keep the first part of that turn: the unit of the
  call is the turn [I].
- t3code keeps the id of the Codex turn of each turn. It reads `thread/turns/list` from the newest
  turn back to the turn that stays, and it gives the oldest turn that goes as `beforeTurnId`
  [S, `CodexThreadRevert.ts` 53–94].

### A rewind to the first message

- **`thread/revert` with `beforeTurnId` = turn 1 works.** The Codex thread has no turn. Its id is
  the same. Codex changed no file. In the next turn the agent knew no fact:
  `PASSWORD=UNKNOWN NAME=UNKNOWN` (step 5) [R, `case-13-rewind.log`].
- In that turn the agent ran three shell commands to look for the facts in the working folder. It
  found nothing (step 5) [R].
- t3code uses `thread/revert` for this point also [S, `CodexAdapterV2.ts` 10233–10238;
  `CodexThreadRevert.ts` 97–127].

### The session of the package

- `session.revert({ messageId })` was accepted after the native call. The transcript then had 2
  messages. The next turn gave the adapter 3 messages, and the agent answered
  `PASSWORD=UNKNOWN NAME=HERON` (step 4) [R, `case-13-rewind.log`].
- `session.revert` makes no call on the adapter. It takes the id of a message that stays, so it
  cannot hide the first message. It refuses while the session is not idle
  [S, `@tanstack/ai-harness` `src/session/state.ts` 971–1021].
- After the rewind to the first message, the transcript of the session still had 2 messages of the
  person (step 5) [R].
- The probe adapter counts the messages of the person that the Codex thread has. It sends each
  message after that count. A rewind must set the count (`keptUserMessages`)
  [S, `codex-probe-adapter.mjs`, `rewind` and `chatStream`] [R, the `WHAT THE ADAPTER GOT` lines].
