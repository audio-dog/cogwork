# The Harness test set: the turn, the steer and the stop

A part of [the Harness test set](./harness-test-set.md). The index has the rules of the set, the sources, and how to read a row.

## 1. Turn and events

| ID      | Case                                                                                                                                            | System | Capability        | Features | Claude Code | Codex   | Cursor    | Endpoint calls | Only a live run proves | Sources                                                |
| ------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ------ | ----------------- | -------- | ----------- | ------- | --------- | -------------- | ---------------------- | ------------------------------------------------------ |
| HT-1-01 | Send a message with an output schema. The events `structured-output.start` and `structured-output.complete` come with the object.               | AFK    | Structured output | AU-17    | not run     | ran     | not run   | no             | —                      | Codex 16                                               |
| HT-1-02 | Send one message. The reply comes as a stream, and the turn ends one time.                                                                      | shared | —                 | TC-01    | not run     | not run | not run   | no             | —                      | t3code simple                                          |
| HT-1-03 | The agent runs a command in the foreground. The output of the command comes in parts while the command runs.                                    | shared | —                 | SH-04    | not run     | not run | not run ? | no             | —                      | t3code command_output_streaming                        |
| HT-1-04 | The agent keeps a list of steps with the tool of the Harness. The events give the list and each change of it.                                   | shared | —                 | PL-04    | not run ?   | not run | not run   | no             | —                      | t3code todo_list                                       |
| HT-1-05 | The events give the kind of each tool call: a web search of the Harness, and a tool of an MCP server of the person with the name of the server. | shared | —                 | TL-8 ?   | not run     | not run | not run ? | no             | —                      | t3code web_search, t3code claude_mcp_tool_presentation |

Notes:

- HT-1-01: structured output is the result of a thread (AU-17). The list of what the two systems share gives the result to the AFK system (row 27).
- HT-1-02 to HT-1-05 come from t3code scenarios only. No prototype of Cogwork ran them.
- HT-1-03, HT-1-04, HT-1-05: the cell with `?` is a Harness with no t3code recording. The sources do not say if that Harness gives these events.
- HT-1-05: the feature list has no row for a web search or for the display of an MCP tool. TL-8 ("Tool results by type") is the nearest.

## 2. Steer and queue

| ID      | Case                                                                                                                                                                                           | System    | Capability              | Features     | Claude Code | Codex   | Cursor      | Endpoint calls | Only a live run proves | Sources                          |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- | ----------------------- | ------------ | ----------- | ------- | ----------- | -------------- | ---------------------- | -------------------------------- |
| HT-2-01 | Send a steer during a tool call. The steer joins the same turn: one process, one turn. The Harness reports that it took the steer.                                                             | shared    | Steer                   | TC-03        | ran         | ran     | ran         | no             | —                      | Codex 1, t3code message_steering |
| HT-2-02 | Send a steer after the reply started. The Harness takes it. Codex opens the turn again. Claude Code runs it as a second turn in the same process.                                              | shared    | Steer                   | TC-03        | ran         | ran     | not run     | no             | —                      | Codex 2                          |
| HT-2-03 | Send a steer right after the turn starts. The steer joins the turn.                                                                                                                            | shared    | Steer                   | TC-03        | not run     | ran     | not run     | no             | —                      | Codex 3                          |
| HT-2-04 | The Harness process ends by `SIGKILL` before the Harness takes the steer. The turn fails. The steer is not in the failed turn. The steer runs as the next turn, on a new process that resumes. | shared    | Steer                   | TC-03        | ran         | ran     | not run     | no             | OS process facts       | Codex 10                         |
| HT-2-05 | The absent form of a steer (HI-01, HI-23). The Harness cannot take a steer now. The message is queued, and the send does not fail.                                                             | chat only | Steer                   | TC-03, TC-02 | absent form | n/a     | absent form | no             | —                      | —                                |
| HT-2-06 | A message waits in the queue while a turn runs. When the Harness reports the end of the turn, the queued message runs as the next turn.                                                        | chat only | —                       | TC-02        | not run     | not run | not run     | no             | —                      | t3code queued_turn               |
| HT-2-07 | Send a steer during compaction. The Harness takes the steer. Absent form: HT-2-05.                                                                                                             | shared    | Steer during compaction | TC-03, TC-12 | not run     | not run | absent form | no             | —                      | new: HI-23                       |
| HT-2-08 | Send a steer with a file. The steer joins the turn with the file. Absent form (HI-A5): the steer stops the turn and starts it again with the message.                                          | shared    | Steer with a file       | TC-03, CO-03 | not run     | not run | absent form | no             | —                      | new: HI-A5                       |

Notes:

- HT-2-01, HT-2-02, HT-2-04: the cells for Claude Code and Cursor come from the facts of the Harness interaction grill (issue 1526), not from one of the nine lists.
- HT-2-05: Claude Code has the absent form when the CLI has no `msg_lifecycle_v1`. Cursor has it during compaction. No prototype ran it.
- HT-2-06: the one queue case of the set. Each Harness reports the end of a turn in its own way, and the queue starts the next message from that report. The other tests of the queue are tests of `chat-queue` (Appendix A, and `queued_cancelled_while_active` in Appendix C).
- HT-2-07, HT-2-08: no source has a case. The rows come from the capability table. Issue 1526 says "Not verified" for a steer with a file on Claude Code and Codex.

## 3. Stop

| ID      | Case                                                                                                                                                                                                                 | System | Capability | Features     | Claude Code | Codex   | Cursor  | Endpoint calls | Only a live run proves | Sources                                                                              |
| ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | ---------- | ------------ | ----------- | ------- | ------- | -------------- | ---------------------- | ------------------------------------------------------------------------------------ |
| HT-3-01 | Stop during a turn with a command and a Subagent in the background. The turn ends as cancelled. The list of background work is empty. No OS process of them runs. The activity is _idle_. The Harness process stays. | shared | Stop       | TC-06, SA-04 | ran         | ran     | ran*    | no             | OS process facts       | BW-40, t3code claude_background_task_interrupt                                       |
| HT-3-02 | Stop with a steer in delivery. The steer settles `aborted`. It does not run, and the transcript does not have it. The next message runs in the same process.                                                         | shared | Stop       | TC-06, TC-03 | ran         | ran     | ran     | no             | —                      | BW-41, Codex 11                                                                      |
| HT-3-03 | Stop after the Harness took the steer. The steer is in the transcript, and it settles with the turn.                                                                                                                 | shared | Stop       | TC-06, TC-03 | ran         | not run | ran     | no             | —                      | BW-42                                                                                |
| HT-3-04 | Stop while a request waits. The request ends, and the turn ends.                                                                                                                                                     | shared | Stop       | TC-06, AQ-01 | ran         | ran     | not run | no             | —                      | Codex 9, HI-mod 10                                                                   |
| HT-3-05 | Stop during a foreground command, with no background work. The turn ends as cancelled, the command ends, and the next message works.                                                                                 | shared | Stop       | TC-06        | not run     | not run | not run | no             | OS process facts       | t3code turn_interrupt, t3code turn_interrupt_mid_tool, t3code turn_interrupt_restart |

Notes:

- HT-3-02: in `Codex 11` the session then ran the steer as a new turn. That is the defect that `BW-43` guards (Appendix A). The four steps of the Stop came later (HI-32).
- HT-3-04: Cursor has no approval request in the first build. Its form is a Stop while the question Tool waits. It did not run.
- HT-3-05: one case from three t3code scenarios: a Stop while the turn waits on `sleep 30`, a Stop during a command, and a Stop with a new message after it. HI-30 says that the stop of a turn stops no command on Codex, so the adapter must stop the command.
