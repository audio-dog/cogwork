# The Harness events that the timeline needs: Codex, detail for SA-01 to AQ-06

Part of [the Codex part](./harness-events-for-timeline-codex.md) of [the Harness events that the timeline needs](./harness-events-for-timeline.md). That part has the labels, the terms, the versions, and the short names of the sources that this file uses.

## Detail for each feature

### SA-01: Subagents

- **The calls.** The item `collabAgentToolCall` has `tool`, `status`, `senderThreadId`,
  `receiverThreadIds`, `prompt`, `model`, `reasoningEffort` and `agentsStates`
  [S, `P/v2/item.rs:464-484`]. `tool` is one of `spawnAgent`, `sendInput`, `resumeAgent`, `wait`,
  `closeAgent`, `sendMessage`, `followupTask`, `interruptAgent`, `listAgents`
  [S, `P/v2/item.rs:1222-1232`], [R schema]. For `spawnAgent`, `receiverThreadIds` at
  `item/completed` has the id of the child thread [S, `P/event_mapping.rs:98-137`].
- **The result.** `agentsStates` is a map from a thread id to `status` and `message`. The status is
  `pendingInit`, `running`, `interrupted`, `completed`, `errored`, `shutdown` or `notFound`. The
  states `completed` and `errored` have a `message` [S, `P/v2/item.rs:1378-1415`].
- **The activity.** The item `subAgentActivity` has `kind` (`started`, `interacted`, `interrupted`,
  `completed`), `agentThreadId` and `agentPath` [S, `P/v2/item.rs:487-496`, `:1357-1362`]. It
  comes as `item/completed` only [S, `P/event_mapping.rs:187-200`].
- **The events of the child thread.** The server attaches each connection to each new thread
  [S, `AS/lib.rs:1365-1386`]. So the notifications of the child come on the same connection, with
  the `threadId` of the child: `thread/started` with `thread.parentThreadId`
  [S, `P/v2/thread_data.rs:224-225`], `turn/started`, the items, `turn/completed`. t3code keeps a
  map from a child thread id to a Subagent, and routes each notification by `threadId`
  [S, `T3:4215-4295`, `T3:3839-3859`, `T3:5946-5950`].
- **An approval of a Subagent.** The server request has the `threadId` and the `turnId` of the
  child. t3code goes from the child to the first parent and shows the approval there
  [S, `T3:1631-1644`, `T3:5385`]. Its capability object has `approvalsCanOriginateFromSubagents:
  true` [S, `T3:421`].
- **The probe** drops each notification of a different thread [S, `PR:721-727`]. The translator
  has no item for a Subagent.
- **Cogwork must add.** `CUSTOM` chunks for the card (the call, the child thread id, the state),
  and one stream for each child thread. A possible `upstream` change does not help: `codex exec`
  has `collab_tool_call` with four tools only, and not the events of the child
  [S, `CX/exec/src/exec_events.rs:223-228`]. No Subagent ran: see "Not answered".

### SA-06: background work

- **How a background command shows.** The agent calls `exec_command` with a short wait time. The
  item is a `commandExecution` with `processId` ("Identifier for the underlying PTY process") and
  `source: "unifiedExecStartup"`
  [S, `P/v2/item.rs:399-402`, `CORE/tools/runtimes/unified_exec/launch.rs:60`]. When the turn
  ends, the item has no `item/completed`. A log has 6 `item/started`, 5 `item/completed`, then
  `turn/completed` with `status: "completed"`, and the command ran after the turn
  [R log, `LOG/cogwork-session-background.log`], [R, the earlier note, case 19].
- **`write_stdin`** shows as `item/commandExecution/terminalInteraction` with the `itemId` of the
  command, `processId` and `stdin` [S, `CORE/unified_exec/process_manager.rs:1174-1183`].
- **The end after the turn.** A watcher waits for the process to end, and then sends the end event
  with the turn of the call [S, `CORE/unified_exec/async_watcher.rs:129-218`]. So `item/completed`
  for the command comes after `turn/completed`, with the old `turnId`. Output deltas come after
  the turn also: "Background commands emit deltas after settlement" [S, `T3:5590-5596`]. No run
  shows this: the command of the run did not end.
- **No notification says "work continues".** `thread/status/changed` is `active` only while a turn
  runs or waits for a person [S, `AS/thread_status.rs:441-456`]. The requests
  `thread/backgroundTerminals/list`, `terminate` and `clean` are experimental
  [S, `P/common.rs:800-813`]. An entry of the list has `itemId`, `processId`, `command`, `cwd`,
  `osPid` [S, `P/v2/thread.rs:1323-1331`].
- **What t3code does.** It does not declare a background wait, because Codex has no event for it.
  The adapter does the work itself [S]:
  - it keeps each command item that started and did not end (`T3:6258-6271`);
  - at the end of the turn it keeps the turn context when such an item is open, so that a late
    event has a place (`T3:2624-2625`, `T3:7953-7986`);
  - it calls `thread/backgroundTerminals/list`, and gives each command with no live process the
    state "cancelled", because "Codex can end a turn without item/completed for a command whose
    shell already exited" (`T3:3421-3490`);
  - at a late `item/completed` it starts a new turn with the text "Background command completed
    (exit N): ..." and the last part of the output (`T3:6426-6472`, `T3:581-604`);
  - `hasPendingBackgroundWork` is true while a command, a tool call, an image or a Subagent runs
    (`T3:8933-8959`). "Exec sessions, background terminals and subagents all live in the
    app-server process."
- **The translator** gives the open command the result `{"status":"interrupted"}` at
  `turn.completed`, and its stream ends there [S, `TR:201-213`, `TR:438`], [R log]. A late
  `item/completed` has no stream.
- **Cogwork must add.** A `CUSTOM` chunk "this item runs after the turn" at the end of the turn. A
  stream of the thread, not of the turn, for the late `item/completed`. `experimentalApi` for the
  list of the live processes.

### MO-10: the context window meter

- `thread/tokenUsage/updated` has `threadId`, `turnId`, `tokenUsage`. `tokenUsage` has `total`,
  `last` and `modelContextWindow` (it can be null) [S, `P/v2/thread.rs:2215-2261`]. A breakdown
  has `totalTokens`, `inputTokens`, `cachedInputTokens`, `cacheWriteInputTokens`, `outputTokens`,
  `reasoningOutputTokens` [S, `P/v2/thread.rs:2276-2290`], [R schema].
- `total` is the sum for the thread. `last` is the newest model request
  [S, `apps/server/src/provider/CodexTurnTokenUsage.ts:69` of t3code]. The notification came 178
  times in 85 logs [R log].
- **t3code** shows `last.totalTokens` as the tokens in the context, and `modelContextWindow` as
  the size [S, `T3:322-335`]. For the usage of one turn it adds the differences of `total` during
  the turn [S, `CodexTurnTokenUsage.ts:70-134`].
- `turn/completed` has no usage. The struct `Usage` is in the protocol file, and no notification
  uses it [S, `P/v2/turn.rs:615-627`].
- **The translator** puts a usage on `RUN_FINISHED` only. The probe gives it the total of the
  thread [S, `PR:765-775`], so the number is wrong for one turn [R, the earlier note].
- **Cogwork must add.** A `CUSTOM` chunk for each update, with `last`, `total` and
  `modelContextWindow`. The adapter gives the usage of the turn on `RUN_FINISHED` as the
  difference of `total`.

### TC-11: goals

- **The requests** are not experimental [S, `P/common.rs:660-674`], [R schema]:
  - `thread/goal/set` with `threadId`, `objective`, `status`, `tokenBudget`, `origin`. The response
    has `goal` [S, `P/v2/thread.rs:920-944`];
  - `thread/goal/get` with `threadId`. The response has `goal` or null [S, `:949-958`];
  - `thread/goal/clear` with `threadId`. The response has `cleared` [S, `:963-975`].
- **The notifications.** `thread/goal/updated` has `threadId`, `turnId` (optional) and `goal`.
  `thread/goal/cleared` has `threadId` [S, `P/v2/thread.rs:2429-2440`]. A goal has `objective`,
  `status`, `tokenBudget`, `tokensUsed`, `timeUsedSeconds`, `createdAt`, `updatedAt`
  [S, `P/v2/thread.rs:876-890`]. The status is `active`, `paused`, `blocked`, `usageLimited`,
  `budgetLimited` or `complete` [S, `P/v2/thread.rs:863-870`]. The feature `goals` is stable and
  on [S, `CX/features/src/lib.rs:2422-2427`].
- `thread/goal/cleared` came in 15 logs. Each of them has a `thread/resume` [R log]. That the
  resume is the cause is [I].
- **What t3code does** [S]. It reads `/goal` in the message text itself: `/goal` and `/goal edit`
  show the goal, `/goal clear`, `/goal pause`, `/goal resume`, and other text sets the objective
  (`packages/contracts/src/orchestrationV2.ts:778-799`). It then calls the three requests
  (`T3:8696-8750`). For "set" it writes the goal as `paused`, starts a turn with the settings of
  the run, and sets the goal to `active` (`T3:8643-8660`). Codex then starts the next goal turns
  itself: a `turn/started` comes with no request of the client, and t3code joins it to the run
  (`T3:5891-5916`). For a stop it sets the goal to `paused` and interrupts the turn
  (`T3:8408-8420`). The goal state for the banner comes from the two notifications
  (`T3:5954-5967`).
- The capability object of t3code for Codex has no goal field [S, `T3:369-464`]. The contract has
  an optional `supportsNativeGoals` [S, `orchestrationV2.ts:379`].
- **Cogwork must add.** The adapter sends the three requests for Resume, Clear and a new goal, and
  a `CUSTOM` chunk has the goal for the banner. A goal turn that Codex starts itself needs a
  stream of the thread, as in SA-06.

### TC-12: compact

- The request is `thread/compact/start` with `threadId`. The response is empty and comes at once
  [S, `P/v2/thread.rs:1249-1256`, `AS/request_processors/thread_processor.rs:2643-2657`]. It is not
  experimental [S, `P/common.rs:785`].
- Codex then runs a turn: `turn/started`, the item `contextCompaction` in `item/started` and
  `item/completed`, `turn/completed`. t3code waits for the `turn/started` of that thread and makes
  it the turn of the command [S, `T3:9118-9133`, `T3:5882-5889`]. It shows "Compacting context"
  and "Context compacted" from the two item events [S, `T3:6076-6121`, `T3:6182-6189`,
  `T3:6372-6379`].
- The same item comes when Codex compacts in a normal turn [S, `CORE/compact.rs:279-284`].
- A compact turn refuses a steer and a new turn: `activeTurnNotSteerable` with `turnKind:
  "compact"` [S, `P/v2/shared.rs:64-67`, `:123-129`].
- No token count is in the item. See TL-7.

### AQ-06: a question while the agent continues

- **The native fact.** Codex has the tool `request_user_input_async`. Its arguments are
  `questions[]`, each with `title` and optional `options[]`
  [S, `CORE/tools/handlers/request_user_input_async.rs:22-33`]. The tool does not wait. It writes
  an `agentMessage` item, `item/started` and then `item/completed`, and returns
  `{"accepted":true}` to the model [S, the same file, lines 109-145]. The item has:
  - `text`: each title, and each option as a `- ` line;
  - `phase: "final_answer"`;
  - `delivery: "async"`;
  - `questions`: the list with `title` and `options`.
- **The fields in the protocol.** `phase`, `delivery` and `questions` of the variant
  `AgentMessage` of `ThreadItem` [S, `P/v2/item.rs:338-351`]. On the wire: `item.phase`,
  `item.delivery`, `item.questions` in `item/started` and `item/completed`. `delivery` has one
  value, `async` [S, `CX/protocol/src/items.rs:149-155`]. A question has `title` and `options`
  [S, `CX/protocol/src/items.rs:156-162`]. The three fields are in the schema of 0.178.0, and a log
  has `"delivery":null,"questions":null` on a normal message [R schema], [R log].
- **What t3code does.** At `item/completed` of an `agentMessage` with `delivery === "async"` and a
  list of questions, it makes a question request with `responseMode: "message"`, and so
  `responseCapability: { type: "message" }` [S, `T3:6619-6659`, `T3:5546-5549`]. The answer is not
  the result of a server request: no server request exists. The answer is a normal user message.
  "any reply arrives asynchronously as a new user message"
  [S, `CORE/tools/handlers/send_message_to_user_async.rs:46`]. So the answer is a steer when the
  turn runs, and a new turn when it does not [I].
- **The connection with the phase.** Codex writes the async question with `phase: "final_answer"`,
  but the turn continues. An adapter that reads "`final_answer` is the reply of the turn" then
  shows the question as the final reply and folds the work before it. So the adapter must read
  `delivery` before `phase`. t3code removes the item from its set of final answers
  [S, `T3:6648-6657`]. The phase does not start the question: `delivery` and `questions` start it.
- **When the tool is there** [S, `CORE/tools/spec_plan.rs:1292-1318`]: the question tool is on
  (`tools.experimental_request_user_input`, on when not set, `CORE/config/mod.rs:2922-2928`), the
  root capabilities of the turn are not restricted, and the model catalog lists
  `request_user_input_async` or `send_user_message_async` for the model. t3code sets no option
  for it [S, no match in the server source of t3code]. The agent of the earlier runs did not have
  the tool [R, the earlier note: the agent listed its tools].
- **The other question** is the tool `request_user_input`. It waits, and comes as the server
  request `item/tool/requestUserInput` ("EXPERIMENTAL" in the comment)
  [S, `P/common.rs:1968-1972`]. That is the question wait of the `harness.*` layer, not this row.
- **The translator** makes assistant text from the item. `delivery` and `questions` have no place.
