# The Harness events that the timeline needs: the events that Cogwork must add, and the options

Part of [the Harness events that the timeline needs](./harness-events-for-timeline.md). That file has the labels and the terms.

## The events that Cogwork must add

This is the list for the Cogwork reducer (SS-52). It names the fact, not the event: the build gives
each one a name. "Carrier" says how the fact reaches the fold.

| #   | Fact                                                            | Carrier                                                            | Claude                                             | Codex                                                        | Cursor                                               |
| --- | --------------------------------------------------------------- | ------------------------------------------------------------------ | -------------------------------------------------- | ------------------------------------------------------------ | ---------------------------------------------------- |
| 1   | The messages and tool calls of a Subagent                       | AG-UI `SUBAGENT_*` chunks, and `subagentRunId` on the child chunks | Child frames, `task_started`, `task_notification`  | The notifications of the child thread, `collabAgentToolCall` | `tool-call-delta`, the `task` tool call              |
| 2   | Reasoning text                                                  | AG-UI `REASONING_*` chunks                                         | The translator makes them                          | The adapter, from the deltas                                 | The adapter, from `thinking-delta`                   |
| 3   | The structure of a tool result, for each tool kind              | A `CUSTOM` chunk beside the result, or JSON in the result          | `tool_use_result`, image blocks                    | The full item                                                | `toolCall.result.value`                              |
| 4   | The working folder, the exit code and the duration of a command | With fact 3                                                        | `init.cwd`; no exit code field                     | `cwd`, `exitCode`, `durationMs`                              | `exitCode`, `executionTime`; the folder of the agent |
| 5   | The diff of a file change of a tool call                        | With fact 3                                                        | `structuredPatch`, `gitDiff`                       | `fileChange.changes[].diff`                                  | `diffString`                                         |
| 6   | The plan that the agent proposes                                | The tool call (Claude, Cursor); a `CUSTOM` chunk (Codex)           | `ExitPlanMode` with `input.plan`                   | The item `plan`, `item/plan/delta`                           | `createPlan` with `args.plan`                        |
| 7   | The task list, as a full copy                                   | A `CUSTOM` chunk or `ACTIVITY_SNAPSHOT`                            | `TodoWrite`                                        | `turn/plan/updated`                                          | `updateTodos`                                        |
| 8   | The phase of an agent message                                   | A `CUSTOM` chunk or a field on the text message                    | None                                               | `agentMessage.phase`                                         | None                                                 |
| 9   | A question that does not stop the turn                          | A `CUSTOM` chunk                                                   | None                                               | `delivery: "async"` and `questions`                          | None                                                 |
| 10  | The tokens in the context, and the size of the window           | A `CUSTOM` chunk                                                   | The usage of each model request; `contextWindow`   | `thread/tokenUsage/updated`                                  | A separate call                                      |
| 11  | The usage limit: the window, the reset time, a stop             | A `CUSTOM` chunk                                                   | `rate_limit_event`                                 | `account/rateLimits/updated`, `usageLimitExceeded`           | An error class; a separate call                      |
| 12  | The kind of an error                                            | `code` on `RUN_ERROR`                                              | `terminal_reason`, `assistant.error`               | `codexErrorInfo`                                             | The class of `CursorSdkError`                        |
| 13  | A retry notice of the Harness                                   | A `CUSTOM` chunk                                                   | `api_retry`                                        | `error` with `willRetry: true`                               | `onConnectionStateChange` with `reconnecting`        |
| 14  | A compaction: start, end, cause, token counts                   | A `CUSTOM` chunk                                                   | `status`, `compact_boundary`                       | The item `contextCompaction`                                 | `summary-started`, `summary-completed`               |
| 15  | The goal state                                                  | A `CUSTOM` chunk                                                   | The text of synthetic messages                     | `thread/goal/updated`, `thread/goal/cleared`                 | None                                                 |
| 16  | The model in use, when it changes                               | A `CUSTOM` chunk                                                   | `init.model`                                       | `thread/settings/updated`, `model/rerouted`                  | `RunResult.model`                                    |
| 17  | The native ids of the Session                                   | A `CUSTOM` chunk, one time for each turn                           | `claude-code.session-id` (the translator makes it) | `codex.session-id`, and the turn id                          | The agent id                                         |

Three facts are not events of the log:

- **The output of a command that runs** has its own stream from memory (SS-21). Its sources are in
  HE-06.
- **The background work of a thread** is a value of the state of the thread (SS-56). The Harness
  interaction module calculates it from the events of HE-05.
- **A stop by the person, a handoff, a fork, a new thread, a moved thread and an idle compaction** are
  facts of Cogwork. Cogwork writes them, in a turn or between turns (SS-42).

## The options

Each adapter must set these options, or the Harness does not send the event.

| Harness | Option                                                                            | For                                                                     | Label                              |
| ------- | --------------------------------------------------------------------------------- | ----------------------------------------------------------------------- | ---------------------------------- |
| Claude  | `includePartialMessages: true`                                                    | Text deltas, reasoning deltas, the arguments of a tool call             | [S]; the probe sets it [R]         |
| Claude  | `thinking: { type: "adaptive", display: "summarized" }`                           | Reasoning text                                                          | [S] t3code; not run                |
| Claude  | `CLAUDE_CODE_ENABLE_TODO_TOOLS=1`; `CLAUDE_CODE_ENABLE_TASKS=0` for the full list | The task list on each model                                             | [D]                                |
| Claude  | `forwardSubagentText: true`                                                       | The text of a Subagent                                                  | [S]; not run                       |
| Claude  | `autoCompactWindow`, or `CLAUDE_CODE_AUTO_COMPACT_WINDOW`                         | The auto-compact threshold                                              | [S] t3code, [D]                    |
| Codex   | `capabilities.experimentalApi: true` in `initialize`                              | `thread/settings/updated`, Plan mode, `thread/backgroundTerminals/list` | [S]; [R log] for the first two     |
| Codex   | `collaborationMode` of `turn/start`                                               | Plan mode                                                               | [S]; [R, the Codex transport note] |
| Codex   | `summary` of `turn/start`                                                         | Possibly the reasoning summary                                          | [I]                                |
| Cursor  | `SendOptions.onDelta`, not `run.stream()`                                         | Each update type. `run.stream()` has fewer facts                        | [S]                                |
| Cursor  | `mode: "plan"`                                                                    | Plan mode                                                               | [S]                                |
