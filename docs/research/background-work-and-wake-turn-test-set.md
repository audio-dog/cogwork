# The cases of background work, for the Harness test set

Part of [Background work, the wake turn and the mark Tool on each Harness](./background-work-and-wake-turn.md).
This part is for
[Grill: the test set that each Harness must pass](https://github.com/audio-dog/cogwork/issues/1531).

Each row is one case that ran on the real Harness in a probe, or that a probe shows as necessary.
The columns say what ran: **R** ran and passed, **R\*** ran with a change to `@cursor/sdk` (the
hook), **—** the Harness does not have the feature, **N** not run. Each check reads the activity
from the function of [the activity part](./background-work-and-wake-turn-activity.md).

## The list and the activity

| ID    | The case                                                                                                                                 | Claude | Codex | Cursor |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------- | ------ | ----- | ------ |
| BW-01 | The agent starts a command in the background and ends its turn. The list has one `command` item. The activity is _idle_ (no mark).       | R      | R     | R\*    |
| BW-02 | A Subagent in the background. After the turn of its parent, the activity is _working_ with no mark. The status of the session is `idle`. | R      | R     | —      |
| BW-03 | A Monitor reports two times while it runs. Each report starts a wake turn, and the item stays in the list.                               | R      | —     | —      |
| BW-04 | The second source of the Harness has the same ids as the list.                                                                           | R      | R     | R\*    |
| BW-05 | A foreground command that moves to the background becomes an item (Claude: `backgroundTasks()`; Cursor: a steer moves it).               | R      | N     | R\*    |
| BW-06 | The stop of one item ends its OS process. A second item continues. No wake turn starts for the stopped item.                             | R      | R     | R\*    |
| BW-07 | On the published `@cursor/sdk`, a background shell ends with the turn, and the adapter gets no event.                                    | —      | —     | R      |

## The mark Tool

| ID    | The case                                                                                                                                                                                                        | Claude | Codex | Cursor |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | ----- | ------ |
| BW-10 | The agent calls `mark` with the id from its tool result and the mark `wait`. The id is an item of the list. After the turn, the activity is _working_. When the command ends, it is _idle_ after the wake turn. | R      | R     | R\*    |
| BW-11 | The mark `needs-person` gives the activity _waiting for a person_.                                                                                                                                              | R      | N     | N      |
| BW-12 | The mark Tool finds the item below Full access (Codex: `item/started` has no `processId`).                                                                                                                      | —      | R     | —      |
| BW-13 | The mark Tool runs in a later turn of the same process.                                                                                                                                                         | R      | N     | N      |

## The wake turn

| ID    | The case                                                                                                                                                                    | Claude | Codex | Cursor |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | ----- | ------ |
| BW-20 | An item ends when no turn runs. One wake turn starts, the agent has the report, and one process ran the two turns.                                                          | R      | R     | R\*    |
| BW-21 | An item ends while a turn runs. No second turn runs at the same time: Claude Code gives the notice to the turn; on Codex and Cursor the wake waits and runs after the turn. | R      | R     | R      |
| BW-22 | No moment is _idle_ between the end of an item that held the thread and the start of its wake turn.                                                                         | R      | N     | N      |
| BW-23 | The end of a wake turn does not release a queue that is held.                                                                                                               | R      | R     | N      |
| BW-24 | No wake turn starts for an item that was stopped, and none starts after a Stop.                                                                                             | R      | R     | R\*    |
| BW-25 | A wake turn that Cogwork starts (the report of a thread) reaches the agent as a message.                                                                                    | R      | R     | R      |
| BW-26 | The record of a wake turn says that no person started it (the input id that the module made).                                                                               | R      | R     | R      |

## A message, and the Stop

| ID    | The case                                                                                                                                                                                    | Claude | Codex | Cursor |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | ----- | ------ |
| BW-30 | A message of the person while only background work runs starts a turn immediately (not queued). The item continues, and it ends later.                                                      | R      | R     | R\*    |
| BW-40 | A Stop during a turn with a command and a Subagent in the background: the turn ends as cancelled, the list is empty, no OS process of them runs, the activity is _idle_, the process stays. | R      | R     | R\*    |
| BW-41 | A Stop with a steer in delivery: the steer settles `aborted`, it does not run, the transcript does not have it, and the next message runs in the same process.                              | R      | R     | R      |
| BW-42 | A Stop after the Harness took the steer: the steer is in the transcript, and it settles with the turn.                                                                                      | R      | N     | R      |
| BW-43 | Only `session.cancel`, with no other step: the session runs the steer as a new turn. (The case fails when the defect returns.)                                                              | R      | R     | R      |

## Requests and Tools

| ID    | The case                                                                                                                                                                             | Claude | Codex | Cursor |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------ | ----- | ------ |
| BW-50 | A Subagent in the background asks for an approval when no turn runs. The activity is _waiting for a person_. The answer reaches the Subagent.                                        | R      | R     | —      |
| BW-51 | The question Tool waits 330 s for the person, and the answer reaches the agent.                                                                                                      | —      | R     | R      |
| BW-52 | Codex, a read-only Cogwork Tool in Supervised: no approval request.                                                                                                                  | —      | R     | —      |
| BW-53 | Codex, a Cogwork Tool that is not read-only: a request to the person in Supervised and in Auto-accept edits; the reviewer agent answers in Auto; the adapter accepts in Full access. | —      | R     | —      |

## The process

| ID    | The case                                                                                                                                                      | Claude | Codex | Cursor |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | ----- | ------ |
| BW-60 | The process ends by a signal while a command and a Subagent run. One `process.ended` fact. The items are lost, and the state says which ones held the thread. | R      | R     | R\*    |
| BW-61 | At the end of the input and at `SIGTERM`, no OS process of an item stays.                                                                                     | R      | R     | R\*    |
| BW-62 | After `SIGKILL` of the Harness process, no OS process of an item stays. **This case fails on each Harness now:** the command continues.                       | Fails  | Fails | Fails  |
| BW-63 | The next message starts a new process that resumes the Session.                                                                                               | R      | R     | R      |
| BW-70 | Claude: `setPermissionMode` changes the mode in the live process, and the next turn uses it.                                                                  | R      | —     | —      |

## Notes for the test set

- **A replayed CLI output must have the frames between turns.** A recording of one `chat()` call
  does not have the end of a command, the turn that Claude Code starts, or the request of a
  Subagent. The recording unit is the connection, with the time of each message.
- **Each case needs real time.** A command of 15 s to 30 s was sufficient. The question case needs
  330 s on the real CLI; a replay does not.
- **The model can change the result of a case.** Claude Code refused a foreground command of the
  form `sleep 41; echo X`, and in one run the agent waited for a command that the driver had moved
  to the background. A check must look at the facts of the Harness, not at the text of the agent.
- **A check of an OS process needs the right id.** On Cursor, the command line of the process does
  not have the command: the check uses the pid from the SDK.
- **BW-62 is a requirement for the owner of the process,** not a property of a Harness. See
  [the end of the process](./background-work-and-wake-turn-process.md).
