# The cases of the Cogwork Tool endpoint, for the Harness test set

Part of [The Cogwork Tool endpoint on each Harness](./cogwork-tool-endpoint.md). This part is for
[Grill: the test set that each Harness must pass](https://github.com/audio-dog/cogwork/issues/1531).

Each row is one case that ran in a probe, or that a probe shows as necessary. The terms are in the
note. The marks say what ran:

- **R** ran with agent calls against the final endpoint, and passed.
- **H** ran with host calls only: the MCP client of Claude Code made the call, and no model ran.
- **B** ran with agent calls and passed, before change TE-01 of the endpoint. For Cursor, the mark
  is for a custom tool in the Cursor program. **B\*** ran with the `mcpServers` entry only.
- **S** ran with a scripted MCP client, with no Harness.
- **N** did not run. **—** does not apply to the Harness.

The driver case that has the output is in the findings of each Harness.

## Reach and identity

| ID    | The case                                                                                                                                | Claude | Codex | Cursor | Scripted |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------- | ------ | ----- | ------ | -------- |
| CT-01 | The agent calls a Tool that only reads. The result names the thread of the caller.                                                      | H      | R     | B      | S        |
| CT-02 | Two Harness processes of two threads call at the same time. Each call gets its own thread.                                              | H      | R     | N      | S        |
| CT-03 | A request with no token, or with an unknown token, gets the HTTP status 401. No Tool runs.                                              | N      | R     | —      | S        |
| CT-04 | The owner revokes the token while the process lives. The next call does not run the Tool, and the process lives.                        | H      | R     | B\*    | S        |
| CT-05 | The Tool list of a thread: `result` is only in a thread that owes a result; `ask-person` is only in a Codex thread and a Cursor thread. | H      | R     | B      | S        |
| CT-06 | The agent has each Tool of its list with no search (Codex: `omit_tools_from: ["deferred"]`).                                            | N      | R     | B      | —        |
| CT-07 | A call of a Tool that the thread does not list gets a Tool failure, and the Tool does not run.                                          | N      | N     | N      | S        |
| CT-08 | Two turns in one Harness process use one address and one token.                                                                         | H      | R     | B\*    | —        |
| CT-09 | A new Harness process resumes the thread with a new token and the same address. The old token gets 401.                                 | H      | R     | B\*    | —        |
| CT-10 | A resume with no entry gives a thread with no Cogwork Tool: the Harness does not keep the entry.                                        | N      | R     | N      | —        |
| CT-11 | The token is in no file, no environment variable and no command line of the Harness process.                                            | H      | R     | B      | —        |

- CT-02: a Claude Code process (H) and a Codex process (R) ran together. Cursor did not run.
- CT-03 on Codex: an entry with no token gives the status `failed`, and the agent has no Tool.
- CT-11 on Claude Code: the command line only. A session file was not checked.

## The call

| ID    | The case                                                                                                                         | Claude | Codex | Cursor | Scripted |
| ----- | -------------------------------------------------------------------------------------------------------------------------------- | ------ | ----- | ------ | -------- |
| CT-20 | Wrong input: a value that is not in the enum, and an excess property. The result has `isError: true` and the path of each issue. | H      | R     | B      | S        |
| CT-21 | After CT-20, the agent corrects the call in the same turn.                                                                       | N      | R     | B      | —        |
| CT-22 | A Tool failure with a reason and a retry time. The agent reports the two.                                                        | H      | R     | B      | S        |
| CT-23 | A result with an image. The agent says what the image shows.                                                                     | H      | R     | B      | S        |
| CT-24 | A result has text parts and image parts only, and the Tool list has no `outputSchema`.                                           | —      | —     | —      | S        |
| CT-25 | Wrong input gives the same result on each protocol version from `2024-11-05`.                                                    | —      | —     | —      | S        |
| CT-26 | The protocol version that the Harness uses: Claude Code `2025-11-25`, Codex `2025-06-18`, `@cursor/sdk` `2025-11-25`.            | H      | R     | B\*    | —        |

- CT-22 and CT-23 on Claude Code: the MCP client got the result. What the agent says did not run.

## The Permission mode

| ID    | The case                                                                                                                                       | Claude | Codex | Cursor |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ------ | ----- | ------ |
| CT-30 | Below Full access, a Tool that only reads causes no approval request.                                                                          | H      | R     | B      |
| CT-31 | Below Full access, a Tool that sets a state, and is not destructive and not open-world, causes no approval request.                            | H      | R     | B      |
| CT-32 | A destructive, open-world Tool on Codex: a request in Supervised and in Auto-accept edits; the reviewer agent answers in Auto.                 | —      | R     | —      |
| CT-33 | Codex in Full access sends the request also. The adapter accepts it with no person, or the entry has `default_tools_approval_mode: "approve"`. | —      | R     | —      |
| CT-34 | The person declines a request. The Tool does not run, and the agent gets the refusal.                                                          | H      | R     | —      |
| CT-35 | Claude Code with the rule `mcp__cogwork`: no request in the four Permission modes, for each kind of Tool.                                      | H      | —     | —      |
| CT-36 | Plan mode. Claude Code refuses a Tool with `readOnlyHint: false`. Codex stops no Cogwork Tool.                                                 | H      | R     | N      |
| CT-37 | Cursor: a custom tool runs with the sandbox of the SDK on, with Auto-review off and on.                                                        | —      | —     | B      |
| CT-38 | Cursor: a custom tool runs with the sandbox of the SDK off.                                                                                    | —      | —     | N      |

- CT-34 on Claude Code: with no allow rule. With the rule, no request comes.

## The call id

| ID    | The case                                                                                                              | Claude | Codex | Cursor | Scripted |
| ----- | --------------------------------------------------------------------------------------------------------------------- | ------ | ----- | ------ | -------- |
| CT-40 | The call id reaches the Tool host, and it is the id of the tool call in the events of the Harness.                    | N      | R     | B      | —        |
| CT-41 | A second call with the same id gets the first result, and the Tool runs one time. A scripted client sends the second. | H      | R     | B      | S        |
| CT-42 | Two calls with the same id at the same time run the Tool one time.                                                    | —      | —     | —      | S        |
| CT-43 | After a time limit, the next call of the agent has a new id.                                                          | N      | R     | N      | —        |

- CT-40 on Claude Code: a host call had `_meta["claudecode/toolUseId"]` with an id that the SDK
  made. The id of an agent call did not run.

## Time

| ID    | The case                                                                                                             | Claude | Codex | Cursor |
| ----- | -------------------------------------------------------------------------------------------------------------------- | ------ | ----- | ------ |
| CT-50 | A Tool that runs 10 seconds completes.                                                                               | H      | R     | B      |
| CT-51 | With no time key, the Harness ends the call: Claude Code at 60 seconds, Codex at 300 seconds.                        | H      | R     | —      |
| CT-52 | With the time key, a Tool that waits 330 seconds completes, and the answer reaches the agent.                        | H      | R     | B      |
| CT-53 | When the Harness ends a call, the handler stops, and a question that waits for a person goes.                        | H      | R     | N      |
| CT-54 | Cursor with an `mcpServers` entry ends a call after 120 seconds with no progress notice. It is the reason for TE-02. | —      | —     | B\*    |

- CT-52 on Cursor: a custom tool has no key. `ask-person` waited 330 seconds.
- CT-53: the handler stopped on Codex and on Claude Code. The question of the probe Tool stayed,
  so the second half of the case fails with the probe Tool: the Tool of the build must pass it.

## The daemon stops

| ID    | The case                                                                                                                          | Claude | Codex | Cursor |
| ----- | --------------------------------------------------------------------------------------------------------------------------------- | ------ | ----- | ------ |
| CT-60 | The daemon stops during a call. The call fails in less than 1 second, the turn goes on to its end, and the Harness process lives. | H      | R     | B\*    |
| CT-61 | The daemon stops between two turns and starts again. The old token gets 401, and the agent gets an error that names the sign-in.  | H      | R     | N      |
| CT-62 | The way back: Claude Code gets a new token with `setMcpServers`; Codex gets a new process with `thread/resume`.                   | H      | R     | N      |
