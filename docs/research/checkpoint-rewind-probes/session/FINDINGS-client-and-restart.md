# The log: the client, a later turn, and a daemon restart

A part of [Findings: `session.revert` and the `snapshots()` plugin of `@tanstack/ai-harness`](FINDINGS.md).

## 2. The client that follows the log by cursor

- **After the revert.** A client that read to cursor 61 (the end of turn 3) got one event: cursor 63,
  operation `session`, `CUSTOM harness.revert {"messageId":"msg-…-1"}`. Position 62 is the record
  `harness.revert {"revert":{"messageId":"msg-…-1"}}`. It is not a public event, so the client does
  not get it. [R] `15-main.log` section 3 and 4.
- **At the fourth turn.** The client got, in sequence: `harness.input.accepted` (cursor 66),
  `harness.revert {"messageId":null}` (69), `harness.input.applied` (72),
  `harness.operation.started` (73), `RUN_STARTED` (76), and the events of the turn. Positions 67 and
  68 are the records `harness.transcript {"keep":2,"add":[]}` and `harness.revert {"revert":null}`.
  [R] `15-main.log` section 7 and 8.
- **The fold.** The fold of the stream prototype has no case for `harness.revert`: it continues to
  show the 6 messages. With one new rule, the fold of the client is equal to the transcript after the
  revert, after turn 4 and after a restart. The rule: at `harness.revert { messageId }`, remove each
  message after the message with that id (`StreamProcessor.removeMessagesAfter`); at
  `harness.revert { messageId: null }`, do nothing. [R] `15-main.log`, `15-claude.log`.
- **The ids agree.** The id of a user message in the transcript is `user-<inputId>`, and the id of
  an assistant message is the `messageId` of its `TEXT_MESSAGE_START`. The fold has the same ids, so
  it finds the target. [R] `15-main.log`, `15-claude.log`.
- **The rule is correct only when Cogwork never calls `unrevert`.** After
  `revert` then `unrevert`, the transcript has 6 messages and the fold shows 2. The event
  `harness.revert { messageId: null }` is the same for an undo and for the next turn. [R]
  `15-edges.log` section 1.
- **A client from cursor 0.** It gets the events of turn 2 and turn 3, then the revert event. It does
  not get only the kept messages. Its fold is equal to the transcript. [R] `15-main.log` section 5
  and 8.
- **The cursor.** It is the position in the log, and it only increased in each run that has this
  check. A rewind adds records; it moves no cursor. [R] `15-main.log`, `15-claude.log`,
  `15-restart.log`, `15-own-cut.log`.
- **The real Claude adapter.** The fold also has one `activity` message for each turn, from the
  sandbox middleware that the probe adapter needs. The comparison leaves these out. [R]
  `15-claude.log`.

## 3. `keepLogRecords: 'all'`

- The rows of the removed turns stay. The probe compared each row of turn 1 to 3 before and after:
  no row changed. Counts: 60 rows after turn 3 (one more event was in the write buffer), 63 after the
  revert, 86 after turn 4, 107 after the restart and turn 5. The text of fact B is in 5 rows
  (`harness.input`, two `harness.event`, two `harness.transcript`). [R] `15-main.log`.
- With the real Claude adapter: 76 rows after turn 3, 78 after the revert, 106 after turn 4. [R]
  `15-claude.log`.
- The setting that deletes records is `lifecycle.retention.keepLogRecords: 'since-snapshot'`. The
  default is `'all'`. [S] `host.ts:369-375`, `1665`; `log.ts:2640-2647`, `2673-2691`.
- The control: with `'since-snapshot'` and a snapshot after each write, the store had 0 rows at the
  end. `session.transcript()` was correct. After a restart, a client from cursor 0 got only
  `harness.gap {"from":"0","resumeAt":"86","reason":"truncated"}`, and its fold had 0 messages. This
  agrees with SS-20. [R] `15-truncate.log`.
- Other calls that delete records: `session.eraseUser` (`session/state.ts:1117-1143`) and
  `deleteLog` of the store. A rewind uses none of them. [S]

## 4. A later turn

- **The conversation that the adapter gets.** For turn 4 the adapter got 3 messages: the user
  message and the reply of turn 1, and the new user message. No message of turn 2 or 3. [R]
  `15-main.log` section 7, `15-claude.log` section 3.
- **The new records** go to the end of the log, after the cut (position 64 and later). [R]
  `15-main.log`.
- **After the next turn, the hidden messages do not come back.** `session.transcript()`, a fork, and
  the fold from cursor 0 have no removed message. `host.fork` at a removed id throws
  `Thread "…" has no message "…"`. `session.revert` to a removed id gets `unknown_message`.
  `session.unrevert()` is accepted and changes nothing. [R] `15-main.log` section 9.
- **A replay of the log** gives the events of the removed turns, then the revert event. The package
  has no public call that gives the removed messages as a transcript. [R] `15-main.log`; [S]
  `session/state.ts:899-902`.
- **Before the next turn, a redo exists.** `session.unrevert()` brings the 6 messages back. A second
  revert to a later message is accepted while a revert stands, because the target is looked up in the
  full list: revert to turn 1, then revert to turn 2, gives the 4 messages of turn 1 and 2. The
  events are `{ messageId: A }`, `{ messageId: null }`, `{ messageId: B }`. [R] `15-edges.log`
  section 1 and 2; [S] `session/state.ts:1003-1008`.
- **To prevent a redo (GC-53),** Cogwork must not call `unrevert`, and it must refuse a rewind to a
  message that is not in `session.transcript()`. The RPC contract of Cogwork is the only caller
  (SS-50), so no client can reach `unrevert` by itself. [I]
- **A revert keeps its target.** A revert to a user message leaves that user message with no reply,
  and the next turn gives the adapter two user messages in sequence. A revert to the first message
  leaves one message: `session.revert` cannot remove the first message of a thread. [R]
  `15-edges.log` section 3 and 4.
- **A message can have no id.** With the real Claude adapter, the assistant message that holds a
  tool call had no id in the transcript (the log shows `null`). [R] `16-claude.log`. Such a message
  cannot be a revert target, because the target is an id. [I]

## 5. A daemon restart

- **After turn 4.** A new host on the same store file gives the rewound conversation with turn 4,
  from `session.transcript()` and from the fold from cursor 0. Turn 5 on the new host gets no removed
  message. [R] `15-main.log` section 10, `15-claude.log` section 4.
- **Between the revert and turn 4, kill after 300 ms.** The process got SIGKILL, with no close of the
  host. The new host has the revert: the transcript has only turn 1. The client continues from
  cursor 61 and gets `harness.revert { messageId }` at cursor 63. Turn 4 gets no removed message, and
  each fold is equal to the transcript. [R] `15-restart.log` part 1.
- **Between the revert and turn 4, kill in the tick in which `session.revert` resolved.** The store
  has the record `harness.revert` (position 62) and does **not** have the public event. The
  transcript is rewound, and turn 4 gets no removed message. But the client gets 0 events before turn
  4, and at turn 4 the only revert event that it gets is `harness.revert { messageId: null }`. Its
  fold shows 8 messages, the transcript has 4, and a fold from cursor 0 is wrong in the same way. [R]
  `15-restart.log` part 2. The store keeps each record, so the fold stays wrong. [I] The cause: the
  record and the public event are two `append` calls, and `session.revert` waits for the first only.
  `feed.publish` returns no promise, and the log writes the event in a later step. [S]
  `session/state.ts:1211-1224`, `log.ts:2290-2315`.
- **The ownership.** After a kill, the killed host can still own the log until its time limit (3 s
  in the probe, 30 s by default). [R] `15-own-cut.log` ("the ownership of the log that the killed
  host left": `released: false`); [S] `host.ts:201-213`. A `send` on the new host then gets the
  receipt `queued` and does not start. [I] No log has this receipt: the probe waits for the time
  limit before it sends. This is not special to a rewind.

## 6. The native conversation

- **No signal.** The adapter of the next turn gets the kept messages and the new message. It gets no
  field that says "a rewind occurred" or "to this point". The options of the adapter call have these
  keys: `model`, `messages`, `systemPrompts`, `tools`, `metadata`, `request`, `modelOptions`,
  `logger`, `threadId`, `promptCache`, `runId`, `parentRunId`, `capabilities`, `approvals`. [R]
  `15-main.log` section 7.
- **The proof with the real CLI.** After `session.revert` alone, the adapter of turn 4 got 3
  messages with no "BISON". The probe adapter sends only the new user message to the same Claude Code
  process (one start of the CLI for the four turns). The reply was "APRICOT BISON". The log rewind
  and the native rewind are two steps. [R] `15-claude.log` section 3.
- **Where the rewind point can live.** Cogwork starts the rewind, so it knows the point. It must
  store it until the native rewind is done, in a row that it changes in place (SS-43): the Session
  record, or a row of the Harness interaction module. [I]
- **Where the adapter can read it.** (1) From the module that holds the Harness process, with no
  help from the package. [I] (2) From `options.modelOptions`: `session.send(text, { overrides: {
  modelOptions } })` reached the adapter as `options.modelOptions`, and the log keeps it in a
  `harness.input.turn` record. [R] `15-main.log` section 7; [S] `types.ts:54-55`,
  `session/turn.ts:936`, `1325`.
- **The ids.** The message id in the log of a real Claude turn is the id of the API message
  (`msg_011…`). It is not the uuid of the Claude session file. The map from a log message to the
  point for `resumeSessionAt` is work of the adapter (the Claude case of this ticket). [R]
  `15-claude.log`.

## 7. A revert while the thread is not idle

- **A turn runs:** `{ status: 'rejected', reason: 'busy' }`. `unrevert` gets the same. [R]
  `15-busy.log` section 1.
- **A turn runs and an input is in the queue:** `busy`. [R] `15-busy.log` section 2.
- **A request of the turn is open** (`liveTurn.request`, the session has one pending wait): `busy`.
  [R] `15-busy.log` section 3.
- **The package returns a receipt.** It does not throw. Cogwork must read `status`. [R]
- **The check is not atomic with a `send`.** `session.send`, then `session.revert` with no wait
  between them: the revert was accepted. The adapter of the turn got all 9 messages, so the turn
  started before the revert was written. At the end, the revert hid the new turn too: the transcript
  had 2 messages. [R] `15-busy.log` section 4. The log does not show if the package wrote the revert
  record while the turn ran or after it. The cause: the idle check comes before an `await`, and the
  turn starts in that time. [S] `session/state.ts:1187-1190`; [I]
- **For GC-53:** the package refuses a revert while a turn runs, so Cogwork can use its receipt. But
  Cogwork must put a rewind and a send of one thread in one sequence itself. [I]
- **Not run:** a session with the status `requires_action` (a turn that stopped for an interrupt).
  The source refuses it, because the status is not `idle`. [S] `session/state.ts:1187-1188`.

## 8. The facts of turns for the derived tables

- The public event that tells a projector that messages were removed is
  `CUSTOM harness.revert { messageId }`, with a cursor. [R] `15-main.log`.
- It names a message, not a turn. The projector must find the turns after that message: a user
  message has the id `user-<inputId>`, and `harness.input.applied` gives the operation of that input;
  an assistant message id is on `TEXT_MESSAGE_START` of its operation. [R] `15-main.log`.
- `harness.revert { messageId: null }` follows at the next turn. It gives no new fact when Cogwork
  never calls `unrevert`. [R]
- The records `harness.revert` and `harness.transcript { keep, add: [] }` are bookkeeping records
  with no cursor for a client. SS-31 says that the projector reads public events only. [R]; [S]
  `log.ts:2996-3008`.
- The event can be lost at a crash (section 5). Then a projector that reads only public events
  never removes the turns. [R] `15-restart.log`.
- The totals of the tokens do not go down at a revert: the snapshot of the session had
  `usage.total.calls: 3` after the revert, and the store had 4 `harness.usage` rows after turn 4. [R]
  `15-main.log`.
