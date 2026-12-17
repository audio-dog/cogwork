# The cases of the Cogwork Tool endpoint, for the Harness test set

Part of [The Cogwork Tool endpoint on each Harness](./cogwork-tool-endpoint.md). This part is for
[Grill: the test set that each Harness must pass](https://github.com/audio-dog/cogwork/issues/1531).

Each row is one case that ran in a probe, or that a probe shows as necessary. The terms are in the
note. The marks say what ran against the final endpoint:

- **R** ran with agent calls, and passed. For Cursor, the mark is for a custom tool in the Cursor
  program (TE-02). **R\*** ran with the `mcpServers` entry only.
- **S** ran with a scripted MCP client, with no Harness.
- **N** did not run. **—** does not apply to the Harness.

The driver case that has the output is in the findings of each Harness.

## Reach and identity

| ID    | The case                                                                                                                                | Claude | Codex | Cursor | Scripted |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------- | ------ | ----- | ------ | -------- |
| CT-01 | The agent calls a Tool that only reads. The result names the thread of the caller.                                                      | R      | R     | R      | S        |
| CT-02 | Three Harness processes of three threads call at the same time. Each call gets its own thread.                                          | R      | R     | R      | S        |
| CT-03 | A request with no token, or with an unknown token, gets the HTTP status 401. No Tool runs.                                              | N      | R     | —      | S        |
| CT-04 | The owner revokes the token while the process lives. The next call does not run the Tool, and the process lives.                        | R      | R     | R      | S        |
| CT-05 | The Tool list of a thread: `result` is only in a thread that owes a result; `ask-person` is only in a Codex thread and a Cursor thread. | R      | R     | R      | S        |
| CT-06 | The agent can call each Tool of its list. Codex needs `omit_tools_from: ["deferred"]`; Claude Code finds a Tool with `ToolSearch`.      | R      | R     | R      | —        |
| CT-07 | A call of a Tool that the thread does not list gets a Tool failure, and the Tool does not run.                                          | N      | N     | N      | S        |
| CT-08 | Two turns in one Harness process use one address and one token.                                                                         | R      | R     | R      | —        |
| CT-09 | A new Harness process resumes the thread with a new token and the same address. The agent knows its first turn.                         | R      | R     | R      | —        |
| CT-10 | A resume with no entry, or with no custom tools, gives a thread with no Cogwork Tool: the Harness does not keep them.                   | N      | R     | R      | —        |
| CT-11 | The token is in no file, no environment variable and no command line of the Harness process.                                            | R      | R     | R      | —        |

- CT-03 on Codex: an entry with no token gives the status `failed`, and the agent has no Tool.
- CT-04 on Cursor: the token of the adapter. The agent gets the text that the adapter gives.
- CT-11 on Claude Code: the command line only. A session file was not checked.

## The call

| ID    | The case                                                                                                                         | Claude | Codex | Cursor | Scripted |
| ----- | -------------------------------------------------------------------------------------------------------------------------------- | ------ | ----- | ------ | -------- |
| CT-20 | Wrong input: a value that is not in the enum, and an excess property. The result has `isError: true` and the path of each issue. | R      | R     | R      | S        |
| CT-21 | After CT-20, the agent corrects the call in the same turn.                                                                       | R      | R     | R      | —        |
| CT-22 | A Tool failure with a reason and a retry time. The agent reports the two.                                                        | R      | R     | R      | S        |
| CT-23 | A result with an image. The agent says what the image shows.                                                                     | R      | R     | R      | S        |
| CT-24 | A result has text parts and image parts only, and the Tool list has no `outputSchema`.                                           | —      | —     | —      | S        |
| CT-25 | Wrong input gives the same result on each protocol version from `2024-11-05`.                                                    | —      | —     | —      | S        |
| CT-26 | The protocol version that the Harness uses: Claude Code `2025-11-25`, Codex `2025-06-18`, `@cursor/sdk` `2025-11-25`.            | R      | R     | R\*    | —        |
| CT-27 | A number input arrives as a JSON number, and no number in the Tool list has a string form (TE-03).                               | R      | R     | R      | S        |

- CT-21 on Claude Code: 3 of 3 runs. With a prompt that gave no sign of the correct value, the
  agent asked the person in 1 of 2 runs.

## The Permission mode

| ID    | The case                                                                                                                                       | Claude | Codex | Cursor |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ------ | ----- | ------ |
| CT-30 | Below Full access, a Tool that only reads causes no approval request.                                                                          | R      | R     | R      |
| CT-31 | Below Full access, a Tool that sets a state, and is not destructive and not open-world, causes no approval request.                            | R      | R     | R      |
| CT-32 | A destructive, open-world Tool on Codex: a request in Supervised and in Auto-accept edits; the reviewer agent answers in Auto.                 | —      | R     | —      |
| CT-33 | Codex in Full access sends the request also. The adapter accepts it with no person, or the entry has `default_tools_approval_mode: "approve"`. | —      | R     | —      |
| CT-34 | The person declines a request. The Tool does not run, and the agent gets the refusal.                                                          | R      | R     | —      |
| CT-35 | Claude Code with the rule `mcp__cogwork`: no request in the four Permission modes, for each kind of Tool.                                      | R      | —     | —      |
| CT-36 | Plan mode. Claude Code sends an approval request for a Tool with `readOnlyHint: false`, with the rule also. Codex stops no Cogwork Tool.       | R      | R     | N      |
| CT-37 | Cursor: a custom tool runs with the sandbox of the SDK on, with Auto-review off and on, and the SDK asks for no approval.                      | —      | —     | R      |
| CT-38 | Cursor: a custom tool runs with the sandbox of the SDK off, and the SDK asks for no approval.                                                  | —      | —     | R      |

- CT-34 on Claude Code: with no allow rule. With the rule, no request comes.

## The call id

| ID    | The case                                                                                                              | Claude | Codex | Cursor | Scripted |
| ----- | --------------------------------------------------------------------------------------------------------------------- | ------ | ----- | ------ | -------- |
| CT-40 | The call id reaches the Tool host, and it is the id of the tool call in the events of the Harness.                    | R      | R     | R      | —        |
| CT-41 | A second call with the same id gets the first result, and the Tool runs one time. A scripted client sends the second. | R      | R     | R      | S        |
| CT-42 | Two calls with the same id at the same time run the Tool one time.                                                    | —      | —     | —      | S        |
| CT-43 | After a time limit, the next call of the agent has a new id.                                                          | R      | R     | N      | —        |

## Time

| ID    | The case                                                                                                             | Claude | Codex | Cursor |
| ----- | -------------------------------------------------------------------------------------------------------------------- | ------ | ----- | ------ |
| CT-50 | A Tool that runs 10 seconds completes.                                                                               | R      | R     | R      |
| CT-51 | With no time key, the Harness ends the call: Claude Code at 60 seconds, Codex at 300 seconds.                        | R      | R     | —      |
| CT-52 | With the time key, a Tool that waits 330 seconds completes in the turn, and the answer reaches the agent.            | R      | R     | R      |
| CT-53 | When the Harness ends a call, the handler stops, and a question that waits for a person goes.                        | R      | R     | R\*    |
| CT-54 | Cursor with an `mcpServers` entry ends a call after 120 seconds with no progress notice. It is the reason for TE-02. | —      | —     | R\*    |

- CT-52 on Cursor: a custom tool has no key. `ask-person` waited 330 seconds.
- CT-53: the handler stopped on each Harness. The question of the probe Tool stayed, so the second
  half of the case fails with the probe Tool: the Tool of the build must pass it.

## The daemon stops

| ID    | The case                                                                                                                                             | Claude | Codex | Cursor |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | ----- | ------ |
| CT-60 | The daemon stops during a call. The call fails in less than 1 second, the agent tells the person, and the Harness process lives.                     | R      | R     | R      |
| CT-61 | The daemon stops between two turns and starts again. The old token is unknown, and the agent gets an error and tells the person.                     | R      | R     | R      |
| CT-62 | The way back: Claude Code gets a new token with `setMcpServers`; Codex gets a new process with `thread/resume`; the Cursor adapter gets a new token. | R      | R     | R      |

- CT-62 on Cursor: when the adapter stops with the daemon, the Cursor program ends, and a new
  program resumes the agent [R].
