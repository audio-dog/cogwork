# What the prototype changes in the decisions

Part of [Background work, the wake turn and the mark Tool on each Harness](./background-work-and-wake-turn.md).

Each row is a decision of an earlier ticket, and what the prototype found for it. Labels: **[R]**
ran, **[S]** read in source, **[I]** inference. The date of each change is 2026-12-16. The system
of each row is **S** (shared): the chat and the AFK system get the same result.

## Decisions that the prototype confirms

| ID           | The decision                                                                         | The result                                                                                               |
| ------------ | ------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------- |
| HI-04, HI-11 | One activity, computed by a pure function from recorded facts                        | The function and its test are written. The three probes use it [R].                                      |
| HI-03, HI-62 | A Codex agent gets the mark Tool, after a prototype                                  | An id matches: the `session_id` of `exec_command`. A marked command holds the thread [R].                |
| HI-03, HI-48 | A Codex agent gets the Cogwork question Tool in a thread that is not in plan mode    | The call waited 330 s, with `tool_timeout_sec` set [R].                                                  |
| HI-13        | The events between turns come from the connection                                    | True on each Harness [R].                                                                                |
| HI-21, HI-32 | A steer that waits at a Stop is cancelled; the mechanism was not proven              | Proven on each Harness, with no change to the contract [R].                                              |
| HI-61        | A Subagent always holds; a command or a Monitor only with a mark                     | The function has the rule. No Harness says that a command is a dev server, so the mark is necessary [R]. |
| HI-63        | Claude Code starts the wake turn itself; Cogwork sends a message on Codex and Cursor | True [R]. Codex and the SDK of Cursor start no turn.                                                     |
| HI-64        | A message while only background work runs starts a turn immediately                  | True on each Harness; the item continues [R].                                                            |
| PO-05        | A request when no turn runs is a request like each other                             | It arrives and can be answered on Claude Code and Codex [R].                                             |
| PO-40        | The end of the process is one event; each loss is derived                            | The function derives the lost items and which ones held the thread [R].                                  |

## Decisions that change

| ID                  | The text of the decision                                                                               | What ran                                                                                                                                                                                                                                                                                          |
| ------------------- | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| HI-60               | Claude: `task_started` and `task_notification`. The ticket adds: "`backgroundTasks()` gives the list". | `backgroundTasks()` moves the tool call that runs to the background. The list is the `task_*` frames, with `background_tasks_changed` as the second source [R].                                                                                                                                   |
| HI-60               | Cursor: "the background shell events"                                                                  | **The published `@cursor/sdk` has no such event, no list and no stop, and it stops each background shell at the end of the run.** t3code has them from a patch of `@cursor/sdk` [R, S]. See the decision of the maintainer below.                                                                              |
| HI-30               | "Then the adapter stops the background work."                                                          | This step is necessary for more than background work. Claude: `interrupt` stops a Subagent, and it does not stop a command. Codex: `turn/interrupt` stops no command, also not the command that the turn waits for; the Stop needs `thread/backgroundTerminals/clean`, which is experimental [R]. |
| HI-63               | "The adapter gives it to the session as a wake turn."                                                  | The session way: `session.send` as a follow-up with an input id that the module makes. `note(text, { wake: true })` also works, with the text two times in the transcript and no id for the module [R].                                                                                           |
| HI-04               | A Run does not end while the activity is _working_                                                     | The thread was _idle_ for a moment between the end of an item and its wake turn. The facts `wake.queued` and `wake.ended` close that moment [R].                                                                                                                                                  |
| HI-65, PO-41        | "The module records the background work as lost."                                                      | After `SIGKILL` or a crash, the commands of the agent continue as OS processes on each Harness [R]. The owner must stop them, or the record is not true.                                                                                                                                          |
| PO-22               | Claude: plan mode with `setPermissionMode` [S, not run]                                                | `setPermissionMode` changes each mode in the live process [R]. So a change of the Permission mode on Claude Code needs no new process, when the process started with the permission to skip.                                                                                                      |
| AM-04               | "The same Tool in Full access: no approval request is expected."                                       | Codex sends the request in Full access, and the adapter must accept it. No person sees it [R].                                                                                                                                                                                                    |
| The table of HI     | Background work on Cursor: "Command, Subagent"                                                         | A Subagent of the Cursor SDK runs in the turn of its parent. It is not background work, and the turn holds the thread [R]. No background Subagent occurred in a run.                                                                                                                              |
| The Cursor decision | "A steer stops the command that runs, and the SDK reports that command as a success."                  | A steer moves the command to the background. The published SDK then stops it at the end of the run [R].                                                                                                                                                                                           |
| TO-21               | Each adapter writes one MCP server entry `cogwork`                                                     | The Tools need MCP annotations, and the Codex entry needs `tool_timeout_sec` [R]. See [the Tools part](./background-work-and-wake-turn-tools.md).                                                                                                                                                 |

## The decision of the maintainer: background work on Cursor

**Decided on 2026-12-16: choice 1. Cogwork patches `@cursor/sdk`, as t3code does.** The build pins
the version of the SDK, and one case of the Harness test set fails when the three edits do not
apply to a new version of the SDK.

The reason: it is the only choice in which a background shell of the agent is never lost with no
sign, and it keeps the feature of t3code. One rule of the map says "when t3code has a feature on a
Harness, Cogwork does not remove that feature for that Harness". A second rule says that the
maintainer prefers no patch: that rule is about the TanStack AI packages, and no TanStack AI patch
changes here.

The context: a Cursor agent has background work that continues after a turn only with a change to
`@cursor/sdk`. The published SDK stops each background shell at the end of the run, with no event
and no error, and the agent replies as if the shell runs [R].

| Choice                                       | What it gives                                                                                                                  | What it costs                                                                                                                                                              | What ran                                                 |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| 1. A patch of `@cursor/sdk`, as t3code has   | The feature of t3code: the events, the list, the stop of one shell, a shell that continues after the turn.                     | A third patched package. The patch is three edits in the minified text of one SDK version, so each update of the SDK needs the patch again. The vendor does not review it. | Each case, with the same three edits made in memory [R]. |
| 2. No background work after a turn on Cursor | No patch. The capability rule of HI-01 applies: the Harness does not have it.                                                  | A background shell ends with the turn, and the SDK does not tell the agent. The feature of t3code is not there.                                                            | The limit ran on the published SDK [R].                  |
| 3. A Cogwork Tool that starts the command    | No patch. Cogwork owns the process, so it has the id, the exit, the output and the stop. The same Tool can serve each Harness. | The agent decides if it uses the Tool. With a prompt that asks for a "background command", the agent used its own shell in 3 of 5 runs, and that command stopped with the turn with no error. It is a new Cogwork Tool, so it must pass the test of ADR 0057.                                      | The case `background-tool`, on the published SDK [R]. |

The evidence for each choice, and what is not known, is in
[the three choices](./background-work-probes/cursor/FINDINGS-choices.md).

## Passed to other tickets

- [Prototype the Harness interaction module: one process across turns, requests, a daemon stop and the continuation](https://github.com/audio-dog/cogwork/issues/1735):
  [what the owner of the process must give](./background-work-and-wake-turn-process.md), the OS
  processes that stay after `SIGKILL`, the facts `wake.queued` and `wake.ended`, and the wake turn
  through `session.send`.
- [Prototype the Cogwork Tool endpoint on each Harness](https://github.com/audio-dog/cogwork/issues/1730):
  the MCP annotations, `tool_timeout_sec`, the request of Codex in Full access, and the refusal of
  the Cursor SDK ([the Tools part](./background-work-and-wake-turn-tools.md)).
- [Grill: the test set that each Harness must pass](https://github.com/audio-dog/cogwork/issues/1531):
  [the cases](./background-work-and-wake-turn-test-set.md).
- [Open the pull request for the live turn against TanStack AI](https://github.com/audio-dog/cogwork/issues/1696):
  the Stop with a steer in delivery needs no change to the contract. The patches do not change.
