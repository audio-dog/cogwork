# Background work, the wake turn and the mark Tool on each Harness

The result of
[Prototype background work, the wake turn and the mark Tool on each Harness](https://github.com/audio-dog/cogwork/issues/1718)
(2026-12-16). The system of each result is **shared**: the chat and the AFK system get it in the
same way.

A **Harness** is an external coding-agent CLI that Cogwork drives: Claude Code, Codex, Cursor.
**Background work** is work that an agent starts in a turn and that continues after the turn: a
command, a Monitor, a Subagent. The **activity** of a thread is _working_, _waiting for a person_
or _idle_. A **wake turn** is a turn that no person started: the report of background work starts
it. The **mark Tool** lets the agent say "I wait for this" about one item.

Labels: **[R]** ran on the real Harness, **[S]** read in source, **[D]** read in docs, **[I]**
inference.

## The answer

**Does each Harness report its background work so that one module can compute the activity?**

- **Claude Code: yes** [R]. The Claude Agent SDK gives a frame for the start and the end of each
  task, during a turn and between turns.
- **Codex: yes** [R]. `codex app-server` gives the items of a command and the turns of a Subagent
  thread on the same connection. The list and the stop of one command are experimental calls.
- **Cursor: not with the published `@cursor/sdk`** [R]. The SDK has no event, no list and no stop
  for a background shell, and it stops each one at the end of the run. t3code has them from a patch
  of `@cursor/sdk`. With the same three edits, each case passed [R]. The maintainer decided:
  [Cogwork patches `@cursor/sdk`](./background-work-and-wake-turn-decisions.md).

**Do the wake turn, the mark Tool, the Cogwork question Tool on Codex, and a Stop with a steer in
delivery work through the live-turn contract with no change?**

- **Yes, each one** [R]. The contract (`LiveTurn`) and the two patches (`@tanstack/ai`,
  `@tanstack/ai-harness`) do not change, and no case needs a new patch of a TanStack AI package.
- The Stop with a steer in delivery is a sequence of four steps in the module that has the adapter
  and the session. It needs no `signal` on the steer.

Each case ran through one `@tanstack/ai-harness` session, with one Harness process for the life of
the thread, kept in the adapter object.

## Each Harness, in one table

|                                           | Claude Code 2.1.347                   | Codex 0.178.0                                                         | Cursor (`@cursor/sdk` 1.6.0)                                       |
| ----------------------------------------- | ------------------------------------- | --------------------------------------------------------------------- | ------------------------------------------------------------------ |
| The kinds of background work              | Command, Monitor, Subagent            | Command, Subagent                                                     | Command, with a change to the SDK. A Subagent runs in the turn.    |
| The start and the end of an item          | `task_started`, `task_notification`   | `item/started`, `item/completed`; the turns of a Subagent thread      | The hook of the shell manager (the patch of t3code)                |
| The second source of the list             | `background_tasks_changed`            | `thread/backgroundTerminals/list` (experimental)                      | The shells that the hook keeps                                     |
| The id for the mark Tool                  | `task_id`                             | `session_id` of `exec_command` (the `processId`)                      | The shell id                                                       |
| Who starts the wake turn                  | Claude Code, with `system/init`       | Cogwork, with a message                                               | Cogwork, with a message                                            |
| The stop of one item                      | `stopTask`                            | `thread/backgroundTerminals/terminate` (experimental)                 | `shell.abort()` of the hook                                        |
| What the stop of a turn leaves            | Each command                          | Each command, also the command that the turn waits for; each Subagent | Each kept shell                                                    |
| Step 1 of a Stop with a steer in delivery | `cancelAsyncMessage(uuid)`            | `turn/interrupt`, then the adapter rejects the delivery               | The adapter rejects the delivery; `run.cancel()` returns the steer |
| A request when no turn runs               | Arrives through `canUseTool` [R]      | Arrives with the thread id of the Subagent [R]                        | Not seen                                                           |
| The question Tool, 330 s                  | Its own tool (not run here)           | Passed, with `tool_timeout_sec`                                       | Passed                                                             |
| After `SIGKILL` of the process            | The commands continue as OS processes | The commands continue as OS processes                                 | The shell continues, and it completes                              |

## Which patches each case needs

| Cases                                                                                                      | Claude                                   | Codex                      | Cursor                                                                       |
| ---------------------------------------------------------------------------------------------------------- | ---------------------------------------- | -------------------------- | ---------------------------------------------------------------------------- |
| The list, the mark Tool, the wake turn, a message during background work, the Stop, the end of the process | **No patch** [R, the published packages] | **No patch** [R, the published packages] | **No patch** of a TanStack AI package [R, the published packages] |
| A steer (case 12), and a request in a turn                                                                 | The two patches that exist               | The two patches that exist | The two patches that exist                                                   |
| A change to a patch, or a new patch of a TanStack AI package                                               | None                                     | None                       | None                                                                         |
| A patch of a different package                                                                             | None                                     | None                       | `@cursor/sdk`, for a shell that continues after the turn (decided) |

## The parts

- [The function that computes the activity](./background-work-and-wake-turn-activity.md)
- [The wake turn and the Stop in the session](./background-work-and-wake-turn-session.md)
- [The mark Tool, the question Tool, and a Cogwork Tool below Full access](./background-work-and-wake-turn-tools.md)
- [The Harness process: what its owner must give, and what ends with it](./background-work-and-wake-turn-process.md)
- [The cases of background work, for the Harness test set](./background-work-and-wake-turn-test-set.md)
- [What the prototype changes in the decisions](./background-work-and-wake-turn-decisions.md)

The table "the native event, the entry of the list, and what is missing" of each Harness, and the
output of each case, are with the probes:

- Claude: [`FINDINGS.md`](./background-work-probes/claude/FINDINGS.md), and
  [the events](./background-work-probes/claude/FINDINGS-events.md)
- Codex: [`FINDINGS.md`](./background-work-probes/codex/FINDINGS.md), and
  [the events](./background-work-probes/codex/FINDINGS-events.md)
- Cursor: [`FINDINGS.md`](./background-work-probes/cursor/FINDINGS.md), and
  [the SDK and the events](./background-work-probes/cursor/FINDINGS-sdk-and-events.md)
- How to run a probe: [`background-work-probes/README.md`](./background-work-probes/README.md)

## What differs from the ticket

1. **`backgroundTasks()` of the Claude Agent SDK does not give the list.** It moves the tool call
   that runs to the background.
2. **The published `@cursor/sdk` has no background work after a turn.**
3. **The stop of a turn does not stop a command.** Claude: `stopTask` for each command. Codex:
   `thread/backgroundTerminals/clean`. Cursor: one call for each kept shell.
4. **In Full access, Codex asks for each Cogwork Tool that is not read-only,** and the adapter must
   accept.
5. **After `SIGKILL` of the Harness process, the commands of the agent continue** on each Harness.
6. **No public event of `@tanstack/ai-harness` says that a turn is a wake turn.** The module makes
   the input id of the wake turn itself.
7. **The thread was _idle_ for a moment before a wake turn.** Two facts close that moment.
8. **`setPermissionMode` of the Claude Agent SDK changes each mode in the live process.**
9. **A Subagent of the Cursor SDK is not background work:** it runs in the turn of its parent.

## Not verified

- A long time for background work (the longest command was 93 s), and a `tool_timeout_sec` larger
  than 330 s.
- A message of the person at the moment when Claude Code starts a turn by itself.
- Two Monitors at the same time, a Monitor with a mark, and a cron job of Claude Code.
- A Subagent of Codex with the feature `multi_agent_v2`, and a command that the agent starts with
  `nohup`.
- The mark `needs-person` on Codex and Cursor.
- The way to stop the OS processes of an item after `SIGKILL` of the Harness process.
- The MCP endpoint of the daemon: each probe used the tool bridge or a custom tool.
- The two long runs of the question Tool on Codex, and the one on Cursor, after the split of the
  probe files: their logs are from the code before the split.
- Linux and Windows: each run was on macOS.
