# Claude Code: the edges (cases 10 and 11)

This file is a part of [`FINDINGS.md`](FINDINGS.md). Read the terms and the state of the note there
first. Each **[R]** of case 10 is from `out/C10.log`, a run with agent calls.

## Case 10: the daemon stops

**Result: passed with agent calls. The agent receives an error text at once, tells the person, and
does not call again by itself.**

The driver stops the daemon with `SIGKILL` and starts a new one on the same port. The tokens of the
probe daemon are in memory only, so the new daemon does not know an old token.

### (a) The daemon stops during a call

- **[R]** The agent call of `wait-seconds` (60 seconds) was 5 seconds old when the daemon stopped.
  The agent received this tool result in the same second:

  ```json
  {
    "type": "tool_result",
    "content": "ECONNRESET: The socket connection was closed unexpectedly. For more information, pass `verbose: true` in the second argument to fetch()",
    "is_error": true
  }
  ```

  The agent told the person the error text. It made no second call.

- **[R]** With the daemon down, the agent call of the next turn received
  `ECONNREFUSED: Unable to connect. Is the computer able to access the url?` as an error result.
  The status of the server stayed `connected` after these two errors.
- **[R]** The new daemon started 4 seconds after the stop. The agent call of the next turn got HTTP
  401, and the agent received
  `MCP server "cogwork" rejected the Authorization header in its config (update it, then run /mcp to reconnect)`.
  The agent told the person that the server needs authorization and that this session cannot do
  it. The status is then `needs-auth`. `reconnectMcpServer("cogwork")` failed with 401, and the
  status is then `failed`. No Tool ran in the new daemon.
- **[R]** The way back with no new process: the driver asked the new daemon for a new token and
  called `setMcpServers` on the live process with the same entry and the new header. The answer is
  `{"added":["cogwork"],"removed":[],"errors":{}}`. The status is `connected` at once, and the agent
  call of the next turn ran: `"calledBy":"c10-thread-a (claude)"`.

### (b) The daemon stops between two turns

- **[R]** The agent call of turn 1 ran. The daemon stopped. Three seconds later the status was
  `connected`: Claude Code does not see that the daemon is down until it sends a request.
- **[R]** The agent calls of the next two turns each received `ECONNREFUSED: Unable to connect. …`.
  The agent told the person and did not call again.
- **[R]** The third call with the daemon down closed the transport
  (`Terminal connection error 3/3`, `Closing transport (max consecutive terminal errors)`). The
  agent received `MCP server "cogwork" is not connected`. The status is then `pending`, and Claude
  Code tries to connect again with a longer wait before each try (0, 1, 3 and 8 seconds after the
  close).
- **[R]** While the status is `pending`, an agent call does not wait: it receives
  `MCP server "cogwork" is not connected` at once. Claude Code also tells the agent about it. The
  agent said: "A system note says the cogwork server is still connecting and suggests calling
  ToolSearch to wait for it."
- **[R]** The new daemon started 8 seconds after the close. Try 4 of the reconnect got to it: two
  requests, each with the answer 401, and the debug line `Reconnect attempt 4 did not connect
  (failed)`. The status stayed `pending`, and the agent call of that turn received
  `MCP server "cogwork" is not connected`.
- **A host call is different** (the run before, in no log now): the third call got
  `MCP connection closed before the call ran on cogwork — send mcp_reconnect and retry mcp_call: …`,
  and a host call in the reconnect time waited 12.8 seconds before its error.

### What this means for the adapter

- **[I]** After a stop of the daemon, a Claude Code process cannot call a Cogwork Tool again by
  itself: its token is gone, and each reconnect gets 401. The adapter must give the process a new
  entry (`setMcpServers`), or it must end the process. The decision PO-50 ends each process with
  the daemon, so the second way is the plan.
- **[I]** A call that the daemon cut gives an error to the agent in about 1 second. The Tool can
  have run in part, and the error text does not say that.
- **[R]** In each of these turns the agent ended the turn with a report to the person. The texts of
  Claude Code name `/mcp` and "an interactive Claude Code session", which a person of Cogwork does
  not have.

**Missing.** Try 5 of the reconnect and the retry in the background after it.

## Case 11: the exports of `effect/ai`

**Result: read in source.** The driver of Claude Code names no export of Effect. The adapter file of
the endpoint is `../endpoint/mcp-endpoint.ts`.

- **[S]** `../endpoint/mcp-endpoint.ts:4`. The file imports three modules from `effect/ai`:
  `McpProtocol`, `McpSchema` and `McpServer`. Eleven lines of the file name one of them (the import
  line, and the lines 59, 64, 80, 91, 95, 109, 110, 111, 112 and 115).

  | Export                                   | Line    | Use                                                |
  | ---------------------------------------- | ------- | -------------------------------------------------- |
  | `McpServer.layerHttp`                    | 115     | The MCP server at `/mcp`                           |
  | `McpServer.toolSource`                   | 91      | The Tool list and the call, for each request       |
  | `McpServer.middleware`                   | 59      | Reads the `_meta` of a `tools/call` request        |
  | `McpSchema.Tool`                         | 64      | A Tool with its JSON Schema and its annotations    |
  | `McpSchema.CallToolResult`               | 80      | The result: one text part, and the images          |
  | `McpSchema.McpRequestContext`            | 95      | The protocol version and the client of the session |
  | `McpProtocol.v2025_11_25` and three more | 109-112 | The protocol versions that the endpoint accepts    |

- **[R]** `out/C1.log`. Claude Code 2.1.351 uses the protocol `2025-11-25`. It asks for `2026-07-28`
  first, with the method `server/discover`. An Effect update that adds this protocol to
  `McpProtocol` can change what Claude Code negotiates. Run case 1 again after each Effect update.
