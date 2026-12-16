# The Harness events that the timeline needs: Claude, detail for SA-01 to AQ-06

Part of [the Claude part](./harness-events-for-timeline-claude.md) of [the Harness events that the timeline needs](./harness-events-for-timeline.md). That part has the labels, the terms, the versions, and the short names of the sources that this file uses.

## Detail for each feature

### SA-01: Subagents

- **Start.** A `tool_use` block with the name `Agent` [D, `agent-sdk/subagents`]. Input:
  `description`, `prompt`, `subagent_type`, `model`, `run_in_background`, `name`, `isolation`
  (`TOOLS:763-804`). "The tool appears as "Agent" in tool_use blocks but as "Task" in the system:init
  tools list." [D].
- **Id and type.** `task_started` with `task_id`, `tool_use_id`, `description`, `subagent_type`,
  `prompt`, `spawn_depth`, `parent_task_id`, `is_backgrounded`, `task_type` (`SDK:6505-6548`).
  t3code tests `task_type === "local_agent"` (`T3:4609`) [S].
- **Marks on the child frames.** `parent_tool_use_id` is "non-null when the message was produced
  inside a subagent started by that tool_use" (`SDK:3741`). Each child `assistant` and `user` frame
  also has `agent_id` (equal to `task_id`), `subagent_type`, `task_description` (`SDK:3780-3791`,
  `SDK:6780-6791`) [S].
- **What comes.** "By default, only tool_use/tool_result blocks from subagents are emitted (enough
  for a heartbeat counter)". With `forwardSubagentText: true` "the full subagent conversation is
  forwarded" (`SDK:1946-1952`) [S]. No deltas [D].
- **Progress.** `task_progress` with `usage { total_tokens, tool_uses, duration_ms }`,
  `last_tool_name`, and `summary` when `agentProgressSummaries` is on (`SDK:6475-6503`,
  `SDK:2156-2171`). `tool_progress` with `parent_tool_use_id` and `subagent_type` (`SDK:6589-6608`).
- **End and result.** `task_notification` with `status` (`completed`, `failed`, `stopped`),
  `summary`, `usage`, `output_file` (`SDK:6436-6473`). The `tool_result` of the `Agent` call has
  `tool_use_result` of the type `AgentOutput`: `status: "completed"` with `content`, `agentId`,
  `totalTokens`, `totalDurationMs`, `totalToolUseCount`; or `status: "async_launched"` with
  `agentId`, `outputFile` (`TOOLS:102-185`) [S].
- **The transcript later.** `getSubagentMessages(sessionId, agentId)` and `listSubagents(sessionId)`
  read the files of the CLI (`SDK:978`, `SDK:1211`) [S]. This can fill the read-only child thread.
- **Translator.** The `Agent` call and the text of its result pass. Each child frame is dropped
  (`T/translate.ts:687-693`). Each task frame is dropped [S].
- No Subagent ran on the real CLI in the earlier work [N-decision, "Not verified"].

### SA-06: background work and the wake turn

**The frames.**

| Frame                      | Meaning and fields                                                                                                                                                                                                                   | Source          |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------- |
| `background_tasks_changed` | "The full set of live background tasks, emitted whenever membership changes". Replace the set with `tasks[]`: `task_id`, `run_id`, `task_type`, `subagent_type`, `description`, `parent_task_id`, `ambient`. Nothing comes at start. | `SDK:3843-3876` |
| `task_started`             | A task starts. `is_backgrounded` says background or foreground.                                                                                                                                                                      | `SDK:6505-6548` |
| `task_updated`             | `patch`: `status` (`pending`, `running`, `completed`, `failed`, `killed`, `paused`), `is_backgrounded`, `end_time`, `error`.                                                                                                         | `SDK:6550-6571` |
| `task_progress`            | See SA-01.                                                                                                                                                                                                                           | `SDK:6475-6503` |
| `task_notification`        | A task ends. `status`, `summary`, `output_file`, `tool_use_id`.                                                                                                                                                                      | `SDK:6436-6473` |
| `session_state_changed`    | `state`: `idle`, `running`, `requires_action`. `idle` is the "authoritative turn-over signal": it comes after the loop of background agents ends.                                                                                    | `SDK:6268-6277` |

- Kinds: `task_type` is a string. Values in the sources: `local_bash` [R], `local_agent`,
  `local_workflow`, `mcp_task` [S, `T3:4609`, `claudeWorkflowProgress.ts:10`, `SDK:6496`]. A Monitor
  starts with the tool `Monitor` (`command` or `ws`, `timeout_ms`; the result has `taskId`)
  (`TOOLS:2968-2988`, `TOOLS:4118-4131`). `ScheduleWakeup` gives no task: "its tool result is the
  only sign that Claude will start a turn by itself" (`T3:7181-7184`) [S].
- Cancel: `stopTask(taskId)`: "A task_notification with status 'stopped' will be emitted."
  (`SDK:3346-3350`). To move work to the background: `backgroundTasks(toolUseId?)` (`SDK:3352-3365`)
  [S].
- The frames `task_started` and `task_notification` ran, for a command in the foreground [R,
  `out/raw-steer.log`]. No background task ran.

**The wake turn** (a turn that Claude Code starts with no message of the person).

- t3code: "Claude folds a notice into the running turn only between tool rounds; one that arrives
  after the last round reaches the model in a wake turn Claude starts after `result`."
  (`T3:7034-7036`) [S].
- Its start in the stream is a turn start with no prompt of the client: an `init` frame, or a root
  `user`, `assistant` or `stream_event` frame (`T3:4621-4631`, `T3:11757`) [S].
- Its `result` has `origin: { kind: "task-notification" }` (`SDK:5715-5730`, `T3:5553-5560`). A
  `result` with this origin, `num_turns: 0` and an empty `result` ends no turn (`T3:5571-5581`) [S].
- "A Monitor event wakes Claude with a bare turn and no task_notification frame" (`T3:7194-7195`) [S].
- The `init` frame of 2.1.337 lists `lifecycle_wakeup_source_v1` and `lifecycle_idle_v1` [R,
  `out/raw-steer.log`]. Their meaning is not in `sdk.d.ts`: not found.
- A second turn in one process started with a second `init` frame [R, `out/raw-late-steer.log`]. That
  turn came from a steer, not from a task. A wake turn from a task was not run.

**Two limits of the present design.**

- The translator emits `RUN_STARTED` one time (`T/translate.ts:173-175`). The chunks of a wake turn
  come after `RUN_FINISHED` of the turn before, in the same run [S].
- The probe ends the input after the last `result`, and the CLI then exits (`probe:530-545`). A
  background command of "a headless session that takes no further input and is not waiting for
  background commands" stops at the final response (`TOOLS:3315`) [S]. So background work needs a
  process that stays open after the turn. t3code keeps one process for a thread [S, N-decision].

### MO-10: the context meter

- **Tokens in the context now.** The `usage` of one model request: `message_start.message.usage` and
  `message_delta.usage` in `stream_event` frames. t3code adds `input_tokens`,
  `cache_creation_input_tokens`, `cache_read_input_tokens` and `output_tokens` of the last request
  (`T3:322-372`, `T3:12588-12601`) [S]. "message_delta usage is per-message cumulative"
  (`T3:375`). After a compaction it uses `compact_metadata.post_tokens` (`T3:12931-12937`).
- **The window.** `result.modelUsage[model].contextWindow` (`SDK:1525`), at the end of the turn. Or
  the control request `getContextUsage()`: `totalTokens`, `maxTokens`, `rawMaxTokens`, `percentage`,
  `categories` (`SDK:3156-3158`, `SDK:4105-4123`). t3code uses neither for the window: it takes the
  window from its model list (`T3:7635`) [S].
- **Translator.** `RUN_FINISHED.usage` has `promptTokens` (input plus cache read plus cache write),
  `completionTokens`, and `providerUsageDetails.modelUsage` with `contextWindow`
  (`T/translate.ts:90-124`, `:445-449`). This `usage` is `result.usage`: "MAIN AGENT LOOP ONLY ...
  and is per-turn" (`SDK:6187`). It is the sum for the turn, not the size of the context now [I].
  The translator does not read the usage of `message_start` or `message_delta`
  (`T/translate.ts:514-516`) [S].
- `modelUsage` is "Cumulative across turns in streaming-input sessions" (`SDK:6191`). So it does not
  give the size of the context.

### TC-11: goals

- t3code does goals on Claude with the native command. It sends the prompt `/goal <condition>` as one
  text block: "Claude runs `/goal` only when it opens the prompt" (`T3:3546-3547`) [S].
- t3code reads the goal state from text, because "In SDK mode, /goal appears only in transcripts:
  command output names it and Stop hooks report unmet checks." (`T3:3190`) [S]:
  - An `assistant` frame with `message.model === "<synthetic>"` and the text `Goal set: <objective>`,
    `Goal cleared: ...`, `No goal set`, or `Goal active: <objective> (<n> turns)` (`T3:3206-3224`).
  - A `user` frame with `isSynthetic: true` and the text `Stop hook feedback:\n[<objective>]:
    <reason>`: one more check that was not met (`T3:3225-3253`).
  - An `informational` frame whose `content` starts with `Goal cleared after an unrecoverable error (`
    (`T3:3198-3205`).
- The capability object of the Claude adapter does not set `supportsNativeGoals` (`T3:728-741`). The
  capability exists in the t3code contracts (`packages/contracts/src/orchestrationV2.ts:379`), and
  the ACP adapter and the OpenCode adapter set it at run time
  (`packages/provider-acp/src/server/adapter.ts:2760`,
  `packages/provider-opencode/src/server/v2/adapter.ts:946`) [S].
- The SDK has a typed frame: `active_goal` with `value: { condition, iterations, set_at,
  tokens_at_start, last_reason } | null`: "Emitted when the user's /goal Stop hook reports met
  (clears) or not-yet-met (bumps iterations + last_reason)." (`SDK:3702-3716`). It is not a member of
  `SDKMessage`. Does the CLI write it on the SDK route? Not verified. The t3code comment says no for
  the version that t3code tested.
- `/goal` "is a wrapper around a session-scoped prompt-based Stop hook", it works in non-interactive
  mode, and `/goal clear` removes the goal [D, `goal`]. So Clear is the prompt `/goal clear`.
  Resume: a goal "that was still active when the session ended comes back when you resume the
  session" [D].
- The model has a tool `ProposeGoal` with `condition` and `ask_user` (`TOOLS:3140-3149`) [S].
- Translator: the synthetic `assistant` text passes as a normal text message, so it shows as a
  reply. t3code hides it (`T3:3255-3266`, `T3:13660`). The other two frames are dropped [S].

### TC-12: compaction

- **Start.** `status` with `status: "compacting"` (`SDK:6324-6329`). t3code makes a "Compacting
  context" item from it (`T3:12865-12912`) [S].
- **End.** `status` with `compact_result: "success" | "failed"` and `compact_error`
  (`SDK:6331-6332`; `T3:12809-12853`). And `compact_boundary` with `compact_metadata`: `trigger`
  (`manual` or `auto`), `pre_tokens`, `post_tokens`, `duration_ms`, `preserved_segment`,
  `preserved_messages` (`SDK:3891-3926`) [S]. t3code shows `pre_tokens` and `post_tokens` as the
  before and after counts (`T3:12931-12951`).
- **`/compact`.** A prompt. Its `result` has `local_command: "compact"` (`SDK:6143`,
  `T3:13738-13744`). The `result` text reports the compaction, for example "Not enough messages to
  compact." (`T3:13738-13739`) [S].
- **Auto threshold.** The setting `autoCompactWindow`, and the variable
  `CLAUDE_CODE_AUTO_COMPACT_WINDOW`, which has precedence (`T3:2795-2835`) [S]; "to a token count of
  `100000` or more" [D, `env-vars`]. Claude compacts 33,000 tokens before the window (`T3:299-302`)
  [S].
- **Idle compaction.** Not a Harness event. t3code sends `/compact` itself when the prompt cache
  expires [S, t3code `docs/user/providers-claude.md:33-37`]. For Cogwork: a `Cogwork event` and a
  `/compact` prompt.
- **A steer during compaction.** "A "next" steer waits in Claude Code until the compaction ends, then
  joins the same turn." (`T3:736-737`) [S]. Not run. "The CLI reports a compaction it aborted for our
  interrupt as failed." (`T3:12815`) [S].
- Hooks `PreCompact` and `PostCompact` exist (`SDK:2802`, `SDK:2678`). Their frames come only with
  `includeHookEvents: true` (`SDK:1931-1940`) [S].
- No log of a real run has a compaction frame.

### AQ-06: a question that does not block

`AskUserQuestion` comes as a `can_use_tool` request, and the CLI waits for the answer [R, N-tests;
N-proof cases 5 and 6]. On a CLI with the capability `ask_user_question_unanswered_v1`, the answer
can say `skipped`, `replied_in_chat` or `dismissed` (`SDK:6414`) [S]. That is an answer to the same
request. A question that lets the turn continue: not found in `sdk.d.ts` or in `sdk-tools.d.ts`.
