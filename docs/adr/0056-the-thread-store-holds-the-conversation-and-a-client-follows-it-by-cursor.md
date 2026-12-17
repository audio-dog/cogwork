# 0056 — The Thread store holds the conversation, and a client follows it by cursor

- **Status:** accepted
- **Date:** 2026-12-14
- **Decided in:** [#1529](https://github.com/audio-dog/cogwork/issues/1529), with the maintainer. The
  resolution comment on that ticket has the table of decisions (SS-01 to SS-60) and each fact with
  its source.
- **Builds on:** ADRs
  [0051](./0051-a-thread-keeps-its-conversation-when-the-harness-changes.md),
  [0053](./0053-the-end-of-a-turn-is-not-the-end-of-the-work.md) and
  [0055](./0055-a-thread-is-the-conversation-and-a-run-is-a-record-of-unattended-work.md).
- **Amends:** ADR [0015](./0015-one-control-store-with-engine-owned-migrations.md) (a second
  database file for records, and the retention of the conversation of a Run), ADR
  [0020](./0020-telemetry-is-local-first-in-its-own-store.md) (the telemetry store is no longer the
  only second file), and ADR 0055 in one rule (a turn can have more than one operation of the
  package). Each one has a dated note.
- **Amended:** 2026-12-17 — a fork holds no copy of the conversation, and a removed thread keeps
  its log while a fork shows it, see
  [Amendment](#amendment-2026-12-17--a-fork-reads-the-log-of-its-parent).
- **Changes:** the glossary terms **Control store**, **Run ledger**, **Run activity** and **Run
  recorder**. Each entry has a dated note. The mechanism stays on `main` until the build ticket that
  replaces it closes.
- **Amended by:** ADR
  [0070](./0070-the-harness-layer-is-a-package-and-one-table-of-imports-holds-the-modules-of-the-engine.md)
  (2026-12-16). The Thread store is the module `thread-store` of the engine, with its own
  `SqlClient`. One module, `sqlite`, holds the schema convergence for the Control store, the Thread
  store and the telemetry store. The `harness` package gets the Thread store as a service. The fold
  of a thread and the three read calls are in `contracts`.

## Context

ADR 0055 made the session log of `@tanstack/ai-harness` the authority for the conversation and for
the facts of a turn. It left four questions: where the log is, how long Cogwork keeps it, if it is
in the Control store, and how it gets to the window live and after a restart.

The facts (ran or read in source on the date of this decision; the ticket has each source):

- On `main`, each Harness event is one row of `run_events` in the Control store. On the
  maintainer's machine that table has 943,773 rows, and 836,634 of them are `TOOL_CALL_ARGS`
  deltas: 184 MB of 268 MB. `@tanstack/ai-harness` merges adjacent deltas for 100 ms before it
  writes them.
- The Control store runs in `journal_mode=delete`. A rename-shaped schema change moves the full
  file to a backup (ADR 0015).
- The package can remove old log records after it saves a snapshot. The snapshot keeps the
  messages, the totals of the tokens, and only the last 100 ended runs. It keeps no event.
- The feed of the package (`host.observe(...).events({ from })`) gives each event with a cursor,
  from any earlier cursor, also after a restart of the host. The cursor is the position in the log.
- `RUN_STARTED`, `RUN_FINISHED`, `harness.operation.finished` and `harness.usage` are events on
  that feed. Together they have the id, the start, the end, the status, the model and the tokens
  of a turn. The package documents these names as its wire protocol.
- A user message is not a text event on the feed. It is in `harness.input.accepted`. The view
  store of the package (`createSessionView`) has no case for that event.
- `useChat` and `ChatClient` take no cursor in `subscribe()`, and they do not connect again.
- `StreamProcessor` is a public export of `@tanstack/ai`. It makes `UIMessage` values from events
  with no `ChatClient`.
- t3code keeps each conversation until a person deletes the thread. Its database is one local
  SQLite file. It removes its internal events after one day, because it copies each row of the
  timeline into its own tables in the same transaction.

## Decision

### The Thread store

The **Thread store** is a second database file for records: `threads.db`, at the root of the Data
folder. It holds all the data of a thread:

- the session log and the thread index of `@tanstack/ai-harness`, in a `LogStore` and a
  `SessionIndexStore` that Cogwork implements through the `SqlClient` of the engine;
- the tables that Cogwork changes in place: the queue of a chat thread, the Session records, the
  links, and the records of attachments;
- the tables that are derived from the log.

The Control store keeps the configuration, the coordination and the Run record. No transaction
includes the two files. A reference from one to the other is a thread id.

The Thread store uses the schema convergence of the Control store. The tables that hold records
have the shape that the package contract needs, and a Cogwork fact that can change is JSON that a
Schema decodes. Before the first release, a change that cannot keep a table of records moves
`threads.db` to a backup in `cache/backups/`, as for the Control store. A derived table is dropped
and made again from the log. The Thread store runs in WAL mode.

### How long

- **A chat thread.** Cogwork keeps the conversation until a person deletes the thread. There is no
  limit on age or size. An archived thread keeps its conversation.
- **The thread of a Run.** Cogwork removes the conversation a number of days after the Run ends.
  The number is a setting, and the default is 30. A thread in which a person sent a message, or
  that a person pinned, is a chat thread for this rule. The Run record, its result, and the time,
  the model and the tokens of each turn stay.
- **Delete a thread.** It removes the conversation, the queued messages, the attachments and the
  links immediately. The time, the model and the tokens of each turn stay, so the totals of the
  Usage page do not change. Cogwork does not delete the files that a Harness keeps itself.
- **No truncation.** Cogwork keeps each record of the log while the thread exists. An old thread
  shows the same detail as a new one.
- **A limit on each record.** A tool output keeps its last 256 KiB. The bytes of an attachment are
  a file, and the log holds a reference. The live output of a command that runs is not in the log.

### Derived facts

One projector writes the derived tables in the transaction of the append: one row for each turn
(its id, its first and last position in the log, its start, end, status, model and tokens), a
summary of each thread, and a search index. The projector is a pure function. It reads the facts
of a turn only from the events that the package documents as its wire protocol, and from the
events of Cogwork. It does not read the other records of the package.

A turn can have more than one operation of the package: after a host stop, the package runs the
turn again as a new operation that names the first one. A turn is that chain, and its id is the id
of the first operation.

When Cogwork removes a conversation, the rows of its turns stay. For such a thread, these rows are
then the only record of the time, the model and the tokens.

### The facts of Cogwork

- The thread record is the thread index entry of the package. `title`, `pinned` and `archived` are
  fields of the package. The Project, the Thread lineage, snoozed until, settled, last visited and
  the order of pinned threads are in the `metadata` of the entry.
- A fact of Cogwork that the timeline shows is an event in the log. A Harness adapter emits it in a
  turn. Between turns, one plugin of Cogwork emits it.
- A fact that the engine changes in place is a row in a table of the Thread store.

### The stream

- A client follows the log by cursor. The daemon gives the events of the feed with their cursors
  on the RPC contract of Cogwork. Three calls read a thread: one for the list of threads, one that
  follows one thread, and one that reads earlier turns.
- One fold makes the timeline from the events, for a thread that opens and for a thread that
  streams. It uses `StreamProcessor` for the AG-UI events, and a Cogwork reducer for the
  `harness.*` events and the events of Cogwork. The messages are `UIMessage` values. The window
  holds the result in an Effect Atom (ADR 0039).
- The live path gives only events that are in the log, so the text arrives in steps of about
  100 ms. What a person saw is what the store has.
- After a daemon restart, a client continues from its last cursor. After a window reload, it reads
  the last turns again. Thread events do not go through the daemon event bus.
- The state of a thread that is not an event (the activity, the open requests, the background
  work, the queue, the Session) comes as one value each time it changes.
- The thread of a Run uses the same store, the same stream and the same fold.

## Considered options

- **The log tables in the Control store.** Rejected. ADR 0015 puts each record in one file, and the
  thread log is a record. But the log is most of the data, its writes are frequent, and a schema
  change of the Control store would move each thread to a backup. A list of the writes that touch
  a thread and the Control store found none that needs one transaction.
- **Truncation after a snapshot.** Rejected. The snapshot loses the events and the facts of each
  turn before the last 100. To truncate with no loss, Cogwork must copy each row of the timeline
  into its own tables, as t3code does. That is a second copy of the conversation and a session
  layer that Cogwork owns.
- **A limit on the age or the size of a chat thread.** Rejected by the maintainer. A thread has no
  end, and t3code has no such limit.
- **The view store of the package.** Rejected. It is experimental, it gives its own message type
  and not `UIMessage`, and it shows a user message only when that view sent it. In Cogwork the
  queue is in the daemon, and a Trigger or a second agent can send a message.
- **`useChat` with a custom connection.** Rejected. It cannot continue from a cursor, its queue is
  in the window, and it needs a second form of the conversation for the first load. The layout
  prototype used it only to test the components.
- **The HTTP handler and the client of the package.** Rejected. The window reaches the daemon only
  through the RPC contract, and the handler does not carry the facts of Cogwork.
- **A projector that follows the log after the commit.** Rejected. It needs a cursor of its own,
  and a reader can see a log and a derived table that do not agree. t3code moved from this form to
  one transaction.

## Consequences

- **The Run ledger, the Run recorder and Run activity go with the build.** So do the tables
  `run_events` and `sessions`, and the calls `WatchActivity` and `GetRunEvents`.
  [#1532](https://github.com/audio-dog/cogwork/issues/1532) has the deletion list. **Run activity**
  gets no new name: a client reads **thread events**.
- **No code moves the Run events of `main`** into the Thread store. Nothing is released.
- **The Control store is small again.** The run-event retention of ADR 0015 goes with the Run
  ledger. The retention of the thread of a Run takes its place, with a setting.
- **The Thread store grows with the use of the chat.** The estimate is 0.4 to 0.5 MB for each long
  agent session. No page shows the size of the store; that is a feature decision.
- **Cogwork owns a fold, and it reads the public events of the package.** A test with the real
  host must prove each field of a turn, because a change of the package would otherwise give wrong
  numbers with no error.
- **Not measured:** a thread with a large log (the size of a snapshot, the time to open it), and
  eight threads that stream at the same time. A prototype measures them before the build depends
  on them. The snapshot of the package holds the full conversation, so its size grows with the
  thread.
- **The proof of the build:** the fold of a stream that a client cut and continued must equal the
  fold of the same thread read from the start; and a Scenario that stops the daemon during a turn
  must show the full reply with no lost and no repeated text.

## Amendment (2026-12-17) — a fork reads the log of its parent

Decided in [#1744](https://github.com/audio-dog/cogwork/issues/1744), with the maintainer. The dated comments have the changes by ID:
[SS-02, SS-03, SS-34, SS-40 and SS-51](https://github.com/audio-dog/cogwork/issues/1529#issuecomment-7820482445),
[PH-A3](https://github.com/audio-dog/cogwork/issues/1712#issuecomment-7820477040) and [PH-81](https://github.com/audio-dog/cogwork/issues/1712#issuecomment-7821025371). This
amendment also changes the Thread lineage of ADR 0055, which has a dated note.

A **fork** is a new thread that starts from a point of an earlier thread, its parent. A **side
chat** is a fork beside the main thread, for a question. The first plan was a copy: `host.fork` of
`@tanstack/ai-harness` makes the new thread. The prototype of #1744 ran that call with a scripted
adapter. It copies the messages as one record, and the feed of the new thread has no event of the
earlier part. The fold reads the feed, so such a fork shows no earlier turn, and a portable handoff
(ADR 0068) has no item of the timeline to select. The call also cannot make a fork on a different
Harness. The maintainer decided to copy t3code (read in source at `61ee644f`), which copies
nothing.

- **A fork holds no copy of the conversation.** Cogwork does not call `host.fork`. The new thread
  starts as each other thread.
- **The Thread lineage of a fork holds the fork point:** one position in the log of the parent.
  The log only grows, so this position fixes the part that the fork shows (inference).
- **A fork reads the log of its parent up to the fork point, and then its own log.** This applies
  to the timeline, the search, the selection of a portable handoff, and the Tool `thread-read`. A
  chain of forks reads each ancestor, and the read stops at a `/clear` of an ancestor. The call
  that reads earlier turns continues in the log of the parent. The fold does not change
  (inference).
- **Chat: the timeline of a side chat shows no row of its parent.** For a side chat, the read up
  to the fork point serves only the selection and `thread-read`.
- **A removed thread keeps its log while a fork shows it.** A removed thread is a thread that a
  person deleted, or the thread of a Run after its number of days. This changes "Delete a thread"
  and the rule for the thread of a Run in "How long". When a thread that is not deleted shows the
  conversation of a removed thread through a chain of forks, Cogwork keeps the log and the
  attachments of the removed thread, and a deleted thread stays hidden. Cogwork removes them when
  the last such fork is deleted.

**Not verified:** no decision of this amendment ran.

- [#1728](https://github.com/audio-dog/cogwork/issues/1728) can run the read of earlier turns for a fork. A cursor of a fork then needs
  the thread that it belongs to, because a position of the parent and a position of the fork can
  be the same number (inference).
- The prototype of [#1741](https://github.com/audio-dog/cogwork/issues/1741) ran a rewind: each record of a removed turn stays in the log
  at its position, and the rewind is records that the log gets after the turn. So a read up to a
  fork point before the rewind shows the turn (inference).
- The chat spec decides what a side chat does when a person deletes its parent. t3code deletes the
  side chat also.
