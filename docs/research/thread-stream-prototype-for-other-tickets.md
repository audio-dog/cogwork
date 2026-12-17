# Thread stream prototype: for the other tickets

Part of [the result note](./thread-stream-prototype.md). Labels: **[R]** ran, **[S]** read in
source, **[D]** read in docs, **[I]** inference.

## Which patches each case needs

The prototype changed no patch and added none.

| Case                                                              | Patch that it needs                                                                 |
| ----------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| 1, 3, 4, 5, 6, 7, 8, 9, 10, 12, 13, and the fork                  | None                                                                                |
| 2: text, reasoning, a tool call, a user message, an error         | None                                                                                |
| 2: a steer that goes into the turn that runs                      | The live turn: `@tanstack/ai` and `@tanstack/ai-harness` (the 194 lines of the map) |
| 2: an approval request and an agent question of a Harness adapter | The same two patches                                                                |
| 11: a Subagent                                                    | None                                                                                |

The prototype ran the Claude Code adapter of TanStack AI, so it also ran the patches of
`@tanstack/ai-claude-code` and `@tanstack/ai-sandbox`. ADR 0071 removes these two packages, and
their patches go with them. No part of the thread stream reads a thing that only a patch gives:
the fold reads `harness.question`, `harness.wait.settled` and `harness.input.applied`, which the
package has with no patch [S].

## For "Research: the Harness events that the timeline needs" (#1713)

Each event that code of the prototype reads. An event that is not in this table changes nothing.

| Event                                                  | The fold | The projector | The stream service | What it gives                                                                                     |
| ------------------------------------------------------ | -------- | ------------- | ------------------ | ------------------------------------------------------------------------------------------------- |
| Each AG-UI chunk (text, reasoning, tool, …)            | yes      |               |                    | `StreamProcessor` makes the messages                                                              |
| `timestamp` of each chunk                              | yes      |               |                    | The time of a message. A chunk with no `timestamp` gives a message with the time of the fold      |
| `subagentRunId` and `messageId` of a child chunk       | yes      |               |                    | The time of each message of a Subagent                                                            |
| `RUN_STARTED`, `RUN_FINISHED` (`timestamp`)            |          | yes           |                    | The start and the end of a turn                                                                   |
| `RUN_ERROR` (`message`, `timestamp`)                   | yes      |               |                    | The line "The agent stopped"                                                                      |
| `harness.input.accepted` (`inputId`, `op`, `message`)  | yes      | yes           |                    | The text of a user message; a pending input; the position of the input                            |
| `harness.input.queued` (`delivery`)                    | yes      |               |                    | A steer that waits                                                                                |
| `harness.input.applied` (`operationId`)                | yes      | yes           |                    | The user message enters the timeline; the first position of a turn                                |
| `harness.input.rejected`, `harness.input.settled`      | yes      | yes           |                    | An input that failed; the end of a carried input                                                  |
| `harness.operation.started`                            | yes      |               | yes                | The operations that run                                                                           |
| `harness.operation.finished` (`status`)                | yes      | yes           | yes                | The status and the last position of a turn                                                        |
| `harness.operation.resumed` (`resumedFrom`)            | yes      | yes           | yes                | The fold removes the messages of the first operation; the row of the turn joins the two           |
| `harness.usage` (`model`, `usage`)                     |          | yes           |                    | The model and the tokens of a turn                                                                |
| `harness.question` (`questionId`, `message`, `schema`) | yes      |               |                    | An approval request or an agent question. Only the `schema` says which one it is                  |
| `harness.wait.opened`, `harness.wait.settled`          | settled  |               | yes                | The fold reads the end of a request (`outcome`). The stream service reads the two for a new state |
| `harness.plugin.event` (`plugin`, `name`, `value`)     | yes      |               |                    | A fact of the Cogwork plugin: the answer of a request, a change of the model                      |
| `harness.gap` (`reason`)                               |          |               | yes                | The `Gap` item                                                                                    |
| `CUSTOM` with a name `cogwork.*`                       | yes      |               |                    | A fact of a Harness adapter (HE-02). The prototype keeps it with its cursor and shows none        |

Three things for the list of facts that an adapter must add:

- **A request needs its kind as a field.** The fold tells an approval from a question by the form
  of the answer schema (`properties.approved` is a boolean). That is a guess from the form [R]. The
  request events of ADR 0061 (PO-60) must carry the kind.
- **The answer of a request is not on the feed.** `harness.question.answered` has only the id [R].
  The prototype writes the answer as an event of the Cogwork plugin before it gives the answer to
  the session. With the request events of ADR 0061, the end event must carry the answer.
- **HE-03 passed for the fold [R].** `SUBAGENT_STARTED`, the chunks of the child with
  `subagentRunId`, and `SUBAGENT_FINISHED`, from a scripted adapter through a real session and the
  SQL store, are in the log, have cursors, and give a `subagent` part that holds the messages of
  the child (`thread-stream-facts.test.ts`). `ACTIVITY_SNAPSHOT` is in the log and on the feed [R]; the fold gives it to
  `StreamProcessor`, which makes a message with the role `activity`.

## For "Grill: what the rework deletes, and the target code structure" (#1532)

Where each part is in the prototype, and where the build must put it.

| Part                                                | In the prototype                                                                                                                           | For the build                                                                                                                          |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| The wire shapes and the calls                       | `packages/contracts/src/thread-events.ts`, `thread-rpc.ts`                                                                                 | The same package. The calls join `DaemonQueries` and `DaemonCommands`                                                                  |
| The fold                                            | `packages/contracts/src/thread-fold.ts`, `thread-fold-events.ts`, `thread-timeline.ts`                                                     | The same package (CS-05). `contracts` then depends on `@tanstack/ai`, for `StreamProcessor` and `UIMessage`. This is a new dependency  |
| The follow of a client                              | `apps/desktop/src/renderer/src/components/layout-prototype-thread-follow.ts`                                                               | `packages/contracts`, next to the fold ([the interface](./thread-stream-prototype-interface.md))                                       |
| The Thread store: the log, the index, the ownership | `packages/engine/src/thread-store.ts`, `thread-log-store.ts`, `thread-index-store.ts`, `thread-log-ownership.ts`, `thread-store-schema.ts` | The `thread-store` module of CS-17, with its own `SqlClient` and `threads.db`. The prototype puts the tables in the Control store file |
| The projector                                       | `packages/engine/src/thread-turn-projector.ts`, called in the transaction of `append`                                                      | The engine, in the Thread store module. Its two tables are `thread_turns` and `thread_inputs`                                          |
| The stream service                                  | `packages/engine/src/thread-stream.ts`, `thread-list.ts`, `thread-host-boundary.ts`                                                        | The `harness` package of CS-01 owns the host and the sessions (ADR 0061). The three read calls are a module of their own on the store  |
| The Harness definition                              | `packages/claude-code/src/thread-harness.ts`                                                                                               | The adapter package of CS-02. The prototype has one Harness for each daemon; the build chooses it for each thread                      |
| The window                                          | `apps/desktop/src/renderer/src/store/layout-prototype-thread-*.ts`, `components/layout-prototype-thread-*.tsx`                             | An Atom family by thread id holds the result of the follow module                                                                      |

Two facts for the deletion list:

- **`thread_inputs` is a second derived table.** The window of the last _N_ turns needs it: a user
  message is in `harness.input.accepted`, and that event can be before the first event of the turn
  that takes it (a queued message, a steer). The table gives the position of each input, so the
  daemon can give the event as `Carried`.
- **The stream service has no bus.** `host.observe(...).events({ from })` is the only source. The
  daemon event bus carries no thread event [S].

## For "Open the pull request for the live turn against TanStack AI" (#1696)

Each point is a thing that Cogwork had to build around, or that a client of the package gets wrong
with no error.

1. **`StreamProcessor` gives a new message the time of the fold, and not the time of its chunk
   [R].** A thread that opens again then shows the time of the open on each message. The fold of
   Cogwork writes the time of the event on each message, also on each message of a Subagent. Ask:
   use `chunk.timestamp` for `createdAt`.
2. **After a host stop, the feed has the events of the first operation and then the same turn
   again [R].** `harness.operation.resumed { operationId, resumedFrom }` is the only mark. A client
   that gives each event to `StreamProcessor` shows the text of the first operation and then the
   full text: `w13 w14 w1 w2 …`. The model gets only the user message again, and not the text that
   it wrote [R]. Ask: document that a client must remove the messages of `resumedFrom`, or give the
   new operation new message ids and an event that ends the old messages.
3. **The answer of a wait is not on the feed [R].** `harness.question.answered` has the id and no
   value. A client that opens the thread later cannot show what the person answered.
4. **A request has no kind [R].** An approval and a question are both `harness.question`. Only the
   answer schema is different.
5. **The status of a thread stays `running` while a live request waits [R].** `snapshot().status`
   does not become `requires_action` for a request of a Harness adapter (the `request` of the live
   turn). A client must read `pendingWaits`.
6. **`events()` has no mark for "you have the history" [S].** A client cannot know when the old
   events end and the live events start. Cogwork reads the head of its own store first. Ask: a
   `head()` on the observed session, or a mark on the feed.
7. **`StreamProcessor` joins two messages that have one `messageId`, in different runs, with no
   error [R].** The text of the second message goes into the first one.
8. **`REASONING_START` with an id of its own leaves an assistant message with no part [R].** The
   fold of Cogwork drops a message with no part.
9. **A user message that goes into a turn that runs (a steer) shows after the assistant message of
   that turn, and the text that follows the steer is in the message before it [R].** The order on
   the screen is not the order of the events. `StreamProcessor` keeps one assistant message open
   for a run.
10. **The doc comment of `SessionEvent.threadId` says "or a child thread of its tree". The reader
    gives only the events of the thread that the caller named [S, `log.ts`, `isOwn`].** The events
    of a child thread are not on the feed of its root.
11. **After a process kill, the next host waits for the end of the ownership lease before it takes
    the log [R].** The default is too long for a desktop app with one daemon. Cogwork sets 6
    seconds and 2 seconds. Ask: a way to say "this host is the only one", so a new host takes each
    log at once.
12. **A media reference needs two more stores [S].** `session.putMedia` needs `artifacts` and
    `blobs` in the persistence. The package ships only the memory ones.

Points 3, 4 and 5 go away for Cogwork with the request events of ADR 0061. Points 1, 2, 7, 8 and 9
are about `StreamProcessor`, which SS-52 makes a part of the fold.
