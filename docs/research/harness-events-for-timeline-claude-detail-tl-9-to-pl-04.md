# The Harness events that the timeline needs: Claude, detail for TL-9 to PL-04

Part of [the Claude part](./harness-events-for-timeline-claude.md) of [the Harness events that the timeline needs](./harness-events-for-timeline.md). That part has the labels, the terms, the versions, and the short names of the sources that this file uses.

## Detail for each feature

### TL-9: the Harness took a message

- The frame: `{ "type": "command_lifecycle", "command_uuid": "<uuid>", "state": "<state>" }`. The
  readers use only these three fields (`T3:5525-5533`, `probe:557-559`) [S]. The logs record the
  uuid and the state, not the full frame [R, `out/raw-steer.log`]. Other fields: not found.
- States that ran: `queued`, `started`, `completed`, `cancelled` [R, N-wire]. t3code and the probe
  also read `discarded` and `refused` as "the CLI will not run the message" (`T3:10910-10914`,
  `probe:36`) [S].
- The uuid is the `uuid` that the client put on the `SDKUserMessage` [R, N-wire].
- "Completed alone is not proof of acceptance: Claude also completes prompts it never started."
  (`T3:10885-10886`) [S]. So the event is `started`.
- The second proof is a frame that returns the uuid: `user_message_uuid` and `user_message_uuids` on
  the first `stream_event` and `assistant` frame of a turn and on the `result` (`SDK:3756-3762`,
  `SDK:5847-5854`, `SDK:6140-6141`) [S]; and on the `status` frame [R, `out/raw-steer.log`]. For a
  steer in a turn that a typed prompt started, the `assistant` frames do not get a new stamp
  (`SDK:3757`: "stamps once per frame kind"); the `status` frame and the `result` listed the steer [R].
- The `init` frame lists the capability `msg_lifecycle_v1` on 2.1.337 [R, N-wire]. The name is not
  in `sdk.d.ts` of either version [S, `rg`]. Claude Code 2.1.83 sends no lifecycle frame [R, N-wire].
- The `--replay-user-messages` route of the patched adapter (`isReplay`, `T/sdk-types.ts:56-57`) is
  not necessary on the SDK route [I].
- The probe resolves the `deliver` call of the live turn at `started` (`probe:565`). The session of
  `@tanstack/ai-harness` then records the join [R, N-proof case 1]. That record is the `harness.*`
  layer.

### TL-10: a Cogwork Tool call (`send_to_user`)

- The name: the model sees `mcp__<server>__<tool>`. The translator removes the prefix only when the
  server is `tanstack` (`T/translate.ts:22-25`, `:61-65`). The wait of a bridged Tool showed
  `mcp__tanstack__secret_word` [R, N-proof case 13].
- The real run of one bridged Tool gave [R, `out/tool.log`]: `toolCalls: ["ToolSearch",
  "secret_word"]`, `TOOL_CALL_START` 2, `TOOL_CALL_ARGS` 8, `TOOL_CALL_END` 2, `TOOL_CALL_RESULT` 2,
  and the result `{"word":"PELICAN"}`. So the CLI first called its tool `ToolSearch`, and the
  arguments came in parts.
- When the client sees the arguments: while the model writes them (`TOOL_CALL_ARGS` deltas), and
  complete at `TOOL_CALL_END`. That is before the Tool runs [I, from the order of the frames]. The
  host ran a bridged Tool only after the `canUseTool` answer [R, N-proof case 13].
- The result: `TOOL_CALL_RESULT` with the text of the MCP result (`T/translate.ts:425-433`).
- The Cogwork Tool runs in the Cogwork host (the Tool bridge). So Cogwork also has the message at
  the bridge call, with no Harness event [I].
- `BUILTIN_TOOL_NAMES` has `SendUserMessage` and `SendUserFile` (`SDK:216`). `sdk-tools.d.ts` has no
  input type for them: not found.

### TL-11 and US-08: errors and limits

**Error kinds.**

- `result` with an error `subtype` and `errors: string[]` (`SDK:6028-6056`). `terminal_reason` gives
  the cause: `blocking_limit`, `rapid_refill_breaker`, `prompt_too_long`, `image_error`,
  `model_error`, `api_error`, `malformed_tool_use_exhausted`, `aborted_streaming`, `aborted_tools`,
  `stop_hook_prevented`, `hook_stopped`, `tool_deferred`, `max_turns`, `background_requested`,
  `completed`, `budget_exhausted`, `structured_output_retry_exhausted`, `tool_deferred_unavailable`,
  `turn_setup_failed` (`SDK:10293`) [S].
- `result` with `subtype: "success"`, `is_error: true`, `api_error_status` (`SDK:6174-6175`) and the
  error text in `result`. t3code: "The SDK can report API failures as subtype "success" with
  is_error set." (`T3:5458`) [S].
- `assistant.error`: `authentication_failed`, `oauth_org_not_allowed`, `account_on_hold`,
  `verification_required`, `billing_error`, `rate_limit`, `overloaded`, `invalid_request`,
  `model_not_found`, `server_error`, `unknown`, `max_output_tokens`, `cloud_credential_error`
  (`SDK:3832`) [S].
- A start failure: `startup_failure_reason` on the `result` (`SDK:6058-6061`). A `result` with
  `is_error: true` at the start (no login) makes the SDK throw `Claude Code returned an error result`
  [R, N-wire].
- Translator: `RUN_ERROR` with `message` (the `errors` joined with `; `, or `Claude Code run failed:
  <subtype>`), `code` (the subtype), and `usage` (`T/translate.ts:493-507`). The message can be the
  internal text `[ede_diagnostic] ...` [R, `out/raw-interrupt-queued.log`]. t3code removes that text
  (`T3:5392-5401`).
- Upstream candidate: a `success` result with `is_error: true` must give `RUN_ERROR`. Now it gives
  `RUN_FINISHED` (`T/translate.ts:473-482`) [S].

**The limit.**

- `rate_limit_event`: "Rate limit event emitted when rate limit info changes." (`SDK:5984-5995`).
  `rate_limit_info` (`SDK:6000-6026`): `status` (`allowed`, `allowed_warning`, `rejected`),
  `resetsAt`, `rateLimitType` (`five_hour`, `seven_day`, `seven_day_opus`, `seven_day_sonnet`,
  `seven_day_overage_included`, `overage`), `utilization`, `overageStatus`, `overageResetsAt`,
  `isUsingOverage`, `limitScope`, `errorCode` [S]. It is "for claude.ai subscription users"
  (`SDK:5990`).
- `resetsAt` is in seconds: t3code multiplies by 1000 (`T3:5600-5605`) [S].
- The window is `rateLimitType`. The reset time is `resetsAt`. A limit stop is `status: "rejected"`
  with no overage (`T3:12328-12333`) [S].
- The turn does not always stop: "Mid-turn limit hits display the window and reset time; Claude holds
  the turn until reset, or you can stop and resume later." [S, t3code `docs/user/providers-claude.md`].
- When the turn stops at a limit, t3code reads: a `success` result with `api_error_status: 429`
  (`T3:5678-5681`); `terminal_reason: "blocking_limit"` with rate-limit evidence (`T3:5423-5425`: this
  value "also means context exhaustion"); and an undeclared `api_error_params.rate_limit_info` on a
  blocked assistant frame (`T3:5583-5598`) [S].
- A session with an API key gets no `rate_limit_info`; a 429 then has its reset only as text
  (`T3:5707`) [S].
- No log of a real run has a `rate_limit_event` frame (`rg` in `out/`: no match).

### SH-04: the activity log, and the data for Git features

**Command start.** `tool_use` with the name `Bash` and the input `command`, `description`, `timeout`,
`run_in_background`, `dangerouslyDisableSandbox` (`TOOLS:805-838`). The input has no working folder.
The only working folder in the stream is `init.cwd` (`SDK:6355`), which the translator drops
(`T/translate.ts:673-678`) [S].

**Output while the command runs.** No frame carries it.

- `tool_progress` has `tool_use_id`, `tool_name`, `elapsed_time_seconds`, `task_id` and no output
  (`SDK:6589-6608`) [S].
- A command in the foreground gives a `task_started` frame with `task_type: "local_bash"`,
  `is_backgrounded: false`, `tool_use_id`, `task_id`, `description`, and at its end a
  `task_notification` with `status` and `duration_ms` [R, `out/raw-steer.log`].
- t3code: "The SDK withholds stdout until tool results; tail task_started files for live output. The
  private Claude layout can change; failures omit live output and retain the final result."
  (`ClaudeTaskOutputTail.ts:7-8`). It reads the file
  `<tmp>/claude-<uid>/<project>/<session_id>/tasks/<task_id>.output` each 250 ms and emits
  `command_output.delta` (`ClaudeTaskOutputTail.ts:10`, `:17-34`, `:44-52`; `T3:13159-13196`) [S].
- This is the explanation of the two facts of t3code. `streamsToolOutput: false` (`T3:745`) says that
  the Harness stream has no output deltas. `ClaudeTaskOutputTail.ts` gets the output from a private
  file of the CLI, outside the stream. `emitsToolOutput: true` (`T3:753`) is the last result [S].
- A second route is in the SDK types: the control request `get_task_output` with `task_id`. It
  returns `output` ("the last 8 KiB"), `total_bytes`, `truncated` (`SDK:4402-4426`). The comment says
  it is for "A shell or Monitor task of this session, running or ended". The type is not exported,
  and t3code does not use it [S]. Not run.

**Exit code.** Not found as a field. `BashOutput` has `interrupted`, `returnCodeInterpretation`,
`stdout`, `stderr` (`TOOLS:3277-3386`). The `tool_result` block has `is_error`. For a background
command, the `summary` text of `task_notification` has the code, for example
`Background command "git log -5" completed (exit code 0)` [S, `ClaudeAdapterV2.test.ts:16255`].
t3code reads no exit code for Claude (`rg exitCode` in `T3`: one match, for the CLI process).

**Full output.** The `tool_result` text (what the model reads) and `tool_use_result.stdout` and
`stderr`. A large output goes to a file: `persistedOutputPath`, `persistedOutputSize`
(`TOOLS:3338-3345`) [S]. The translator gives the `tool_result` text only.

**Git data.** `BashOutput.gitOperation`: "Structured classification of git/gh operations detected in
this command (commit/push/merge/rebase/PR). Client-facing" (`TOOLS:3354-3385`). It has
`commit { sha, kind, branch }`, `push { branch }`, `branch { ref, action }`, and
`pr { number, url, action }` with the actions `created`, `edited`, `merged`, `commented`, `closed`,
`reopened`, `ready`, `draft` [S]. Not run. It is in `tool_use_result`, which the translator drops.
The command text is in `TOOL_CALL_END.input.command` [S].

**File change.** `Edit` and `Write`: the path is `input.file_path`. The diff is
`tool_use_result.structuredPatch` (`oldStart`, `oldLines`, `newStart`, `newLines`, `lines`) and
`gitDiff.patch` (`TOOLS:3434-3460`, `TOOLS:3482-3504`) [S]. The translator gives the arguments
(`old_string`, `new_string`, or the full `content`) and the result text. A diff with line numbers
needs `tool_use_result` [S].

### SH-06: reasoning

- Deltas: `stream_event` with `content_block_start` (`thinking`), `content_block_delta` with
  `thinking_delta` (`API:1623-1626`), `content_block_stop`. The translator emits `REASONING_START`,
  `REASONING_MESSAGE_START`, `REASONING_MESSAGE_CONTENT` (`delta`), `REASONING_MESSAGE_END`,
  `REASONING_END` (`T/translate.ts:550-564`, `:608-619`, `:214-230`) [S].
- Whole blocks: a `thinking` block of an `assistant` frame that did not stream gives the same five
  chunks with the full text (`T/translate.ts:365-400`) [S].
- Signed blocks: a `thinking` block has `signature` (`API:1566-1570`), and the stream has
  `signature_delta` (`API:1436-1439`). The translator reads neither. Redacted blocks:
  `redacted_thinking` with `data` (`API:1319-1322`): no branch. `thinking_tokens` gives
  `estimated_tokens` "during the redacted-thinking phase" (`SDK:6573-6587`): dropped [S].
- In the one real run that had a reasoning block, the chunks were `REASONING_START` 1,
  `REASONING_MESSAGE_START` 1, `REASONING_MESSAGE_END` 1, `REASONING_END` 1, and no
  `REASONING_MESSAGE_CONTENT` [R, `out/tool.log`]. The probe set no `thinking` option. So with the
  default options the block had no text.
- The option: `thinking: { type: "adaptive", display: "summarized" }` (`SDK:1989`,
  `SDK:10298-10301`: `display?: 'summarized' | 'omitted'`). t3code sets it together with the setting
  `showThinkingSummaries: true` (`T3:2865-2875`) [S]. Not run in this work. The text is then a
  summary, not the full reasoning [I, from the name of the value].
- A Subagent gets no `stream_event` frames: "Stream events are emitted for the main session only;
  token-level deltas from subagents aren't forwarded" [D, `agent-sdk/streaming-output`].

### PL-02: the plan card

- The event is the `tool_use` block with the name `ExitPlanMode`. `ExitPlanModeInput` declares only
  `allowedPrompts` ("Deprecated") and an index signature (`TOOLS:839-854`). t3code reads the plan
  text from `input.plan` (`T3:6519-6526`) [S]. `ExitPlanModeOutput` has `plan`, `filePath`,
  `planWasEdited` (`TOOLS:3387-3413`) [S].
- t3code takes the plan in the `canUseTool` callback, shows it, and denies the tool with the message
  "The client captured your proposed plan. Stop here and wait for the user's feedback..."
  (`T3:14321-14339`) [S]. So the plan comes to the client two times: as a permission request, and as
  a tool call in the stream.
- Translator: a normal tool call. `TOOL_CALL_START` with `toolCallName: "ExitPlanMode"`, and the plan
  in the arguments.
- No other frame carries the plan text. `conversation_reset` with `trigger: "plan_mode_exit"` says
  only that the conversation was cleared (`SDK:5460-5462`) [S].
- Plan mode was not run on the real CLI [N-decision, "Not verified"].

### PL-04: the task list

- `TodoWrite`: the input is the full list: `todos: { content, status, activeForm }[]` with `status`
  `pending`, `in_progress`, `completed` (`TOOLS:1089-1098`). The result has `oldTodos` and `newTodos`
  (`TOOLS:3711-3728`) [S]. The arguments alone give the list and the done count.
- Task tools: each call is a change.
  - `TaskCreate`: `subject`, `description`, `activeForm` (`TOOLS:2793-2812`). The id is only in the
    result: `tool_use_result.task.id` (`TOOLS:4013-4022`) [S], [D, `agent-sdk/todo-tracking`]. The
    result text is `Task #3 created successfully: <subject>` (`T3:6420-6427`) [S].
  - `TaskUpdate`: `taskId`, `status` (`pending`, `in_progress`, `completed`, `deleted`), `subject`
    (`TOOLS:2819-2858`).
  - `TaskList`: the result has the full list: `tasks: { id, subject, status }[]`
    (`TOOLS:4043-4051`).
- Which tools the session has [D, `env-vars`, `agent-sdk/todo-tracking`]:
  - "By default, Claude Code provides the Task tools `TaskCreate`, `TaskUpdate`, `TaskGet`, and
    `TaskList`. Set to `0` to get the legacy `TodoWrite` tool instead." (`CLAUDE_CODE_ENABLE_TASKS`).
  - The tools are there by default only on some models. `CLAUDE_CODE_ENABLE_TODO_TOOLS`: "Set to `1`
    to get the task-tracking tools on every model." It needs Claude Code 2.1.233.
- The t3code adapter does not set `CLAUDE_CODE_ENABLE_TODO_TOOLS`. The t3code user document tells the
  person to add it (`docs/user/providers-claude.md:43`), and the adapter passes the environment on
  (`ClaudeAdapterV2.test.ts:1666`). The adapter sets `CLAUDE_CODE_TASK_LIST_ID` to the thread id:
  "Claude keys task lists by session, so /clear would start an empty one." (`T3:1905-1909`) [S].
- t3code reads `TodoWrite` from the call (`T3:13468-13475`) and the Task tools from the result
  (`T3:13560-13606`, `T3:6367-6418`). For a first list it also reads the task files of the CLI
  (`T3:6446-6457`) [S].
- The model can write a wrong key name in a `TaskUpdate` input, and "that repair is not reflected in
  the stream" [D, `agent-sdk/todo-tracking`].
- Simplest for Cogwork: `CLAUDE_CODE_ENABLE_TODO_TOOLS=1` and `CLAUDE_CODE_ENABLE_TASKS=0`. Then each
  `TodoWrite` call has the full list in arguments that the translator keeps [I]. The docs call
  `TodoWrite` "legacy" [D].
