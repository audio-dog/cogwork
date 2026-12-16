# The Harness events that the timeline needs: the Git features, the earlier records, and what is open

Part of [the Harness events that the timeline needs](./harness-events-for-timeline.md). That file has the labels and the terms.

## What the Git features get

[Grill: Git in the chat](https://github.com/audio-dog/cogwork/issues/1530) asked for three events.

- **A command event with the command text and its output (GC-71).**
  - Claude: the text is `input.command` of the `Bash` call. The output is `tool_use_result.stdout`
    and `stderr`. The same result has `gitOperation`, which names a commit, a push, a branch
    change, and a pull request with its number, its URL and its action (`created`, `merged`,
    `closed`, and five more) [S]. With it, Cogwork does not have to find the URL in the output
    text. It did not run, and the translator drops it.
  - Codex: `command` (with the shell before it), `commandActions[].command`, and
    `aggregatedOutput` at the end [S], [R log]. Not verified: if a long output is cut.
  - Cursor: `args.command`, and `stdout` and `stderr` of the result [R].
- **A file change event of a tool call (DI-11).** Claude: `structuredPatch` of `Edit` and `Write`.
  Codex: the `fileChange` item with a `diff` for each path. Cursor: `diffString` of `edit`. A file
  that a shell command changes gives no file event on any Harness [S for Cursor], [I for Claude and Codex].
- **The start and the end of a turn, also for a wake turn (GC-41).** `harness.operation.started` and
  `harness.operation.finished` [S]. For a turn that the Harness starts by itself, the events exist
  only when the Harness interaction module starts an operation for it (HE-05).

## Where this changes an earlier record

| Earlier record                                                                                                      | What this research found                                                                                                                                       |
| ------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| HI-60: "Cursor the background shell events [S]"                                                                     | The events come only from the patch of t3code to `@cursor/sdk`. The SDK with no patch has none, and it stops a background shell at the end of the run (HE-16). |
| The Cursor decision: the adapter needs no patch                                                                     | True for each row but SA-06.                                                                                                                                   |
| The Codex transport note: "The events: `translateThreadEvents` ... with no change"                                  | The translator serves 5 of the 22 rows. The adapter translates the app-server notifications itself (HE-04).                                                    |
| The ticket: "AQ-06 (the phase of a Codex message)"                                                                  | The question starts from `delivery: "async"` and `questions`. The phase is the mark of the final reply (HE-15, HE-18).                                         |
| The feature inventory, SH-04: "Live tool output: Codex and Cursor SDK declare `streamsToolOutput`; Claude does not" | Correct, and t3code still shows live output on Claude, from a private file of the CLI (HE-06).                                                                 |
| The feature inventory, US-08: "Claude, Codex"                                                                       | t3code also has the limit stop row for Cursor, with no reset time on it. On Claude a limit does not always stop the turn (HE-11).                              |
| The audit: "Native goals: not declared" for each Harness                                                            | t3code has goals on Claude and Codex. Codex has a native goal API (HE-13).                                                                                     |
| The map: "the events of a Harness that the chat shows and the translator of TanStack AI does not make"              | Also true: the session layer gives the turn and the steer, so these need no Harness event (HE-01).                                                             |

## What only a real run can prove

No log has these events. The shapes are from the types, the schema, or t3code.

- **Claude:** `compact_boundary`, `rate_limit_event`, `background_tasks_changed`, `task_progress`,
  `task_updated`; the `tool_use_result` of each tool and `gitOperation`; reasoning text with
  `display: "summarized"`; the child frames of a Subagent; a wake turn after background work; the
  goal texts; `ExitPlanMode` with `input.plan`; `get_task_output` for a command that runs.
- **Codex:** an `error` notification and a failed turn; a limit stop; each reasoning notification;
  the item `plan`; `turn/plan/updated`; a Subagent; a late `item/completed` of a background
  command; goals; a compaction; a `fileChange` item; `request_user_input_async`.
- **Cursor:** each of the 14 update types that the probe drops; a plan; a task list; a Subagent; a
  summary; a real usage limit error; the order of `complete_delivered` and `user-message-appended`.
- **The session layer:** a `SUBAGENT_*` chunk and an `ACTIVITY_SNAPSHOT` chunk of an adapter in the
  log and on the feed. The fold of them ran [R]; the path through a session is read in source.

Three open tickets of the map can run them:
[Prototype background work, the wake turn and the mark Tool on each Harness](https://github.com/audio-dog/cogwork/issues/1718),
[Prototype the thread stream: a real thread in the app window, read by cursor](https://github.com/audio-dog/cogwork/issues/1728),
and
[Build the command that records real CLI output for the fake CLIs](https://github.com/audio-dog/cogwork/issues/1693).

## Decisions that this research does not make

- **HE-16.** Does Cogwork carry the hook of the t3code patch in `@cursor/sdk`, or does a Cursor
  thread have no background command in the first build? The rule "when t3code has a feature on a
  Harness, Cogwork does not remove that feature" and the rule "the maintainer prefers no patch"
  give different answers.
- **HE-15.** AQ-06 is In for Codex. If the agent of a current Codex model does not get the tool
  `request_user_input_async`, the feature has no native source.
- **HE-06.** For live command output on Claude: the private file of the CLI (as t3code), the control
  request `get_task_output` (not run), or no live output on Claude.
- **The carrier of facts 3 and 7:** a `CUSTOM` chunk, JSON in the tool result, or `ACTIVITY_SNAPSHOT`.
  A technical decision of the build.
