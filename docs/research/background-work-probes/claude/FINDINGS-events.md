# Claude: the native events, the list, and the mark Tool

Part of [the findings for Claude](./FINDINGS.md).

Labels: **[R]** ran (the log file is in `out/`), **[S]** read in source, **[D]** read in docs,
**[I]** inference. "[R, no session]" is a run of `raw-wire.mjs`, which has no
`@tanstack/ai-harness` session.

## The native events, and the list

Each frame below is a `system` frame of the SDK. Each one arrives on the connection during a turn
and between turns [R].

| The native event                                                               | What it does to the list                                                                                                                       | Note                                                                                                                                                         |
| ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `task_started` with `is_backgrounded: true`                                    | It makes an item. The id is `task_id`.                                                                                                         | `task_type` is `local_bash` or `local_agent`. `tool_use_id` names the tool call. [R]                                                                         |
| `task_started` with `is_backgrounded: false`                                   | No item. The tool call waits for the task.                                                                                                     | The CLI writes it about 2 s after a foreground command starts. [R, `list-stop.log`]                                                                          |
| `task_updated` with `patch.is_backgrounded: true`                              | It makes an item from a foreground task.                                                                                                       | `backgroundTasks()` causes it. The tool result is "Command was manually backgrounded by user with ID: …". [R]                                                |
| `task_started` with `owned_by_subagent: true`                                  | No item. The task is work of a Subagent.                                                                                                       | It has `parent_task_id`. The level of the SDK has it. [R, no session, `raw-subagent.log`]                                                                    |
| `task_notification` with `status` (`completed`, `failed`, `stopped`)           | It ends the item.                                                                                                                              | `summary` is the text of the report. For a Subagent, `summary_is_report` is true. [R]                                                                        |
| `task_notification` with `reason: unfinished_at_resume`                        | No item is there. A new process tells that a task of the old process has no record of its end.                                                 | The CLI starts no turn for it. [R, the `NOTICE` lines of `process-ends-kill.log`]                                                                                      |
| `background_tasks_changed` (the level)                                         | The second source: the full set of tasks that run. The probe ends an item that is not in the level and that got no `task_notification` in 2 s. | It has the tasks of a Subagent also. The SDK docs say: a task can leave the level with no `task_notification`. [R, D]                                        |
| `task_progress`                                                                | Nothing. It has the usage and the last tool of a Subagent.                                                                                     | [R, no session]                                                                                                                                              |
| `system/init` when no input of the session caused it                           | **The CLI starts a turn by itself.** The adapter keeps its frames for a wake turn.                                                             | Each turn of the CLI starts with `init`. The `result` of this turn has `origin.kind: "task-notification"`. [R]                                               |
| A turn that starts while a Monitor runs, with no `task_notification` before it | `background.reported` for the Monitor. The item stays.                                                                                         | A report of a Monitor has no frame of its own. The `result` has `origin` with no `runId`. t3code uses the same sign (`ClaudeAdapterV2.ts` 7194–7196). [R, S] |

### What is missing

- **The kind.** A Monitor and a Bash command have the same `task_type: local_bash`. The adapter gets
  the kind from the name of the tool call (`Monitor`), through `tool_use_id` [R].
- **A frame for a report of a Monitor.** The adapter infers it from a turn that starts. If two
  Monitors run, the adapter cannot tell which one reported [I]. The text of the report is not in a
  frame: only the agent gets it.
- **The frames of a Subagent in the background arrive when no turn of the session runs.** The probe
  counts them and drops them. The build must give them a place in the timeline [R].
- **No frame says that a command is a dev server.** Thus only the mark of the agent can make a
  command hold the thread (HI-61).

## The mark Tool

The tool result of a background Bash call is: "Command running in background with ID: `<task_id>`"
[R]. The tool result of a Monitor call is: "Monitor started (task `<task_id>` …" [R]. The agent
gave that id to the `mark` Tool, and the id was an item of the list in each run [R, `mark.log`,
`no-patch-mark.log`].

The tool result of a background Subagent has `agentId: <task_id>` [R]. A Subagent holds the thread
with no mark, so the agent does not need that id for `mark`.

**The tool bridge.** The bridge of `@tanstack/ai-sandbox` closes at the end of a `chat()` call, and
the SDK gets the MCP servers when the process starts. The probe keeps the bridge of the first call
for the life of the process. A Tool call in a later turn passed [R]. This is not a design for the
build: the MCP endpoint of the daemon (ADR 0058) has an address that stays.
