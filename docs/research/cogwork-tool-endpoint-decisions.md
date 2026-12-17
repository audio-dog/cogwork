# The Cogwork Tool endpoint: what changes in each decision

Part of [The Cogwork Tool endpoint on each Harness](./cogwork-tool-endpoint.md). The terms and the
labels are in that note.

The ticket asks for the smallest change to the decision when a case fails. Three cases failed with
the first design, and each has one change: TE-01, TE-02 and TE-03. An agent made the three
decisions, from the runs and from `docs/agents/technical-disposition.md`. The maintainer reviews
them. The names in bold in a reason are heuristics of that document.

## TE-01: a result is text and images only

**The decision.** A `tools/call` result has one text part, which is the JSON of the value or of the
Tool failure, and one image part for each image. It has no `structuredContent`. The Tool list has
no `outputSchema`. The result schema of a Cogwork Tool stays in the Tool value: the Tool host
encodes the value with it, and a test reads it.

**What failed.** The first endpoint sent the same JSON as text and as `structuredContent`, and each
Tool had an `outputSchema`.

| Harness                       | With `structuredContent`                                                                                                                                                                                           | With text only                                                                                                        |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| Cursor, an `mcpServers` entry | The SDK checks the structured content of a failure against the output schema, also with `isError: true`. The agent gets `MCP error -32602: Structured content does not match…` [R, `c5-m-structured-content.log`]. | The agent gets the JSON of the failure, and it corrects the call [R, `c5-m.log`]                                      |
| Codex                         | Codex gives the model the structured content only. The image part is lost, and the agent says `NO IMAGE` [R, `c11-structured-content.log`].                                                                        | The model gets the text and an `input_image`, and the agent names the colours [R, `c11.log`]                          |
| Claude Code                   | Did not run with an agent.                                                                                                                                                                                         | The agent gets the JSON as the content of a `tool_result` with `is_error`, and an image part [R, `C5.log`, `C11.log`] |

**The reason.** No agent of a Harness got more from the structured content than from the text, and
two Harnesses lost data with it. **Fix the class, not the instance:** one shape for each result and
each failure removes the two defects, and a rule for each Harness would keep the cause. The MCP
specification of 2025-11-25 agrees with this form [D,
[Tools](https://modelcontextprotocol.io/specification/2025-11-25/server/tools)]: "If an output
schema is provided: Servers MUST provide structured results that conform to this schema", and a
Tool failure cannot conform to the schema of the value. The example of a tool execution error in
the specification has one text part and `isError: true`.

**What it costs.** A client that is not an agent cannot read a typed result from the endpoint. The
map has "Cogwork as an MCP server for agents outside Cogwork" as a later subject; that work can add
the two keys for such a client.

## TE-02: on Cursor, each Cogwork Tool is a custom tool in each Permission mode

**The decision.** The Cursor adapter writes no `mcpServers` entry for `cogwork`. The Cursor program
gets one custom tool for each Cogwork Tool of the thread. The callback sends the call to the
adapter, and the adapter calls the Tool host.

**What the decision was.** TO-21: each Harness adapter writes one MCP server entry with the name
`cogwork`. The resolution of the process owner ticket then made one exception: on Cursor below Full
access, a Tool is a custom tool in the Cursor program. Thus the Cursor adapter had two routes, and
the mode selected one.

**What the runs show.** Each row ran on `@cursor/sdk` 1.6.0, against the final endpoint.

| Fact                                             | An `mcpServers` entry                                                                            | A custom tool                                             |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------ | --------------------------------------------------------- |
| The call id reaches the Tool host                | **No.** `_meta` has `progressToken` only. Two equal calls of `thread-start` started two threads. | Yes: `toolCallId`. The Tool host dropped the repeat.      |
| A call that waits 330 seconds                    | **No.** The SDK ends a call after 120 seconds with no progress notice, and no key changes that.  | Yes                                                       |
| The sandbox of the SDK is on, Auto-review is off | **Refused.** It runs only with an `onToolApproval` handler.                                      | Runs                                                      |
| The sandbox of the SDK is off (Full access)      | Runs                                                                                             | Runs                                                      |
| An approval request of the SDK                   | With Auto-review on, each call ran, a destructive Tool also                                      | None, in each mode                                        |
| The token                                        | In the Cursor program                                                                            | Not in the Cursor program                                 |
| A revoke while the program lives                 | The agent calls again 3 to 8 times                                                               | The adapter decides what the agent gets                   |
| The daemon starts again                          | A new token in `send({ mcpServers })`                                                            | The adapter gets a new token; the program needs no change |
| `Agent.resume` in a new program                  | The entry again                                                                                  | The custom tools again                                    |
| `ask-person`, `thread-read`, an image            | Yes                                                                                              | Yes                                                       |

**The reason.** The custom tool is necessary below Full access. With it in each mode, the Cursor
adapter has one route in the place of two, and Cursor gets the call id that the `mcpServers` entry
cannot give. **Complexity is earned by depth:** a second route must give something, and here it
gives a time limit and no call id. `ask-person` has no timer (SP-12), so a limit of 120 seconds
that no key changes is a defect for that Tool.

**What does not change.** The Tool host stays the one place that runs a Tool, and the endpoint
stays the path for Claude Code and Codex. A test still calls a Tool through the Tool host.

**What follows for the Permission mode.** Cursor asks nobody about a custom tool, in each mode. So
on Cursor, a person approves a Cogwork Tool only if Cogwork asks: the Permission mode check of the
Tool host (TO-22, ADR 0054) is the one guard.

**The second choice, not taken.** The `mcpServers` entry for Full access only. Then the endpoint
must send a progress notice in each 120 seconds for a Tool that waits (it ran through a proxy, with
one notice in each 30 seconds), and Cursor in Full access has no call id (TO-A4).

## TE-03: a number input is a finite number in the schema

**The decision.** The input schema of a Cogwork Tool uses a finite number (`Schema.Finite`, or an
integer) for a number, never `Schema.Number`.

**What failed.** The JSON Schema of `Schema.Number` is
`{"anyOf":[{"type":"number"},{"type":"string","enum":["Infinity","-Infinity","NaN"]}]}`. With it,
the Claude Code agent sent `{"seconds":"10"}` in 10 of 10 calls with the model `haiku`, and the
Tool host answered `wrong-input`. One run by hand with `sonnet` gave the same. The text of that failure did not help: the agent sent the same string
again [R, `C5-number-as-string.log`]. With `{"type":"number","minimum":0,"maximum":900}`, 18 of 18
calls had a number [R]. Codex and Cursor sent a number with the two schemas [R].

**The reason.** **Enforce at the mechanism, not by instructing the agent:** a sentence in the
prompt ("send a JSON number") did not change the call, and the schema did. The build needs one
check of the Tool list: no number of an input schema has a string form (CT-27).

## Each earlier decision that changes

A dated comment on the ticket of each decision has these rows.

| Decision                                                            | What it said                                                                                                   | What it is now                                                                                                                                                                   |
| ------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| TO-21 (Tools grill)                                                 | Each Harness adapter writes one MCP server entry with the name `cogwork`.                                      | The Claude Code adapter and the Codex adapter write the entry. The Cursor adapter gives custom tools (TE-02).                                                                    |
| TO-31 (Tools grill)                                                 | Claude and Codex send a call id; Cursor sends none.                                                            | Each Harness gives a call id: Cursor gives `toolCallId` to a custom tool. The drop works. No Harness sent one id two times, and a retry after a time limit has a new id (TE-21). |
| TO-A4 (Tools grill)                                                 | On Cursor, a repeated `thread-start` can start a second thread.                                                | It goes, with TE-02.                                                                                                                                                             |
| TO-40 (Tools grill)                                                 | A Tool failure is data: a reason, the cause, the state, a retry time.                                          | No change to the data. It reaches the agent as JSON text, with `isError: true` (TE-01).                                                                                          |
| The exception of the process owner ticket (ADR 0061)                | On Cursor below Full access, a Tool is a custom tool, and the connection of the live Session names the thread. | The same in each mode (TE-02). The Cursor program needs no token.                                                                                                                |
| ADR 0058, "Not verified"                                            | The endpoint did not run against a real Harness.                                                               | It ran on each Harness with agent calls. The ADR needs a dated note with TE-01, TE-02 and TE-03.                                                                                 |
| A known fact of the ticket: Claude Code stops a call at 300 seconds | The `timeout` key of the entry removes the limit.                                                              | With this endpoint, the limit is 60 seconds: the endpoint starts its response when the Tool ends. The `timeout` key moves it, and 330 seconds ran (TE-22).                       |

## Facts for decisions that do not change

- **ADR 0054, Claude Code.** The allow rule `mcp__cogwork` stops each approval request in the four
  Permission modes [R]. **In plan mode, a Tool with `readOnlyHint: false` gives an approval
  request,** with the rule also, and no rule, policy or hook stops it [R]. `mark`, `tell-person`
  and `thread-start` are such Tools. So a Claude thread in plan mode asks the person before the
  agent sets a mark, or the adapter answers that request for a Cogwork Tool. The spec must decide
  which.
- **TO-23, the annotations.** They decide the request on Codex, and in plan mode on Claude Code.
  Cursor asks nobody about a custom tool. So the Permission mode check of the Tool host (TO-22) is
  the one check that is the same on each Harness.
- **TO-24, the Tool list is fixed when the process starts.** It held in each run. Claude Code has
  `setMcpServers` for a live process [R], so a later change is possible there; no decision needs it.
- **PO-60, a Tool that waits for a person.** When a Harness ends the call, the endpoint interrupts
  the handler (TE-23). The request of the live Session must end in that interrupt, or the person
  answers a question that no agent waits for.
- **BG-17, `tool_timeout_sec`.** The same key ran against the endpoint, with 3900 seconds and a
  wait of 330 seconds.
