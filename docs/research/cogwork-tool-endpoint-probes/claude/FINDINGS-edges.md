# Claude Code: the edges (cases 10 and 11)

This file is a part of [`FINDINGS.md`](FINDINGS.md). Read the terms and the state of the note there
first. Each **[R]** in this file is a host call or a control request. No agent call ran.

## Case 10: the daemon stops

**Result: passed for host calls. What the agent sees did not run.**

The driver stops the daemon with `SIGKILL` and starts a new one on the same port. The tokens of the
probe daemon are in memory only, so the new daemon does not know an old token.

### (a) The daemon stops during a call

- **[R]** `out/C10.log`. A host call of `wait-seconds` (60 seconds) was 5 seconds old when the
  daemon stopped. Claude Code answered at once (0.0 seconds after the `SIGKILL`) with this text:

  ```text
  ECONNRESET: The socket connection was closed unexpectedly. For more information, pass `verbose: true` in the second argument to fetch()
  ```

- **[R]** `out/C10.log`. With the daemon down, one more host call got
  `ECONNREFUSED: Unable to connect. Is the computer able to access the url?`. The status of the
  server stayed `connected` after these two errors. The debug lines count them:
  `Terminal connection error 1/3` and `2/3`.
- **[R]** `out/C10.log`. The new daemon started 0.3 seconds later. The next host call got HTTP 401,
  and Claude Code answered with the text of case 2 (`MCP server cogwork requires authentication …`).
  The status is then `needs-auth`. `reconnectMcpServer("cogwork")` failed with 401, and the status is
  then `failed`. No Tool ran in the new daemon.
- **[R]** `out/C10.log`. The way back with no new process: the driver asked the new daemon for a
  new token and called `setMcpServers` on the live process with the same entry and the new header.
  The answer is `{"added":["cogwork"],"removed":[],"errors":{}}`. The status is `connected` at
  once, and the next host call ran: `"calledBy":"c10-thread-a (claude)"`.

### (b) The daemon stops between two calls

- **[R]** `out/C10.log`. The first host call ran. The daemon stopped. Three seconds later the
  status was `connected`: Claude Code does not see that the daemon is down until it sends a request.
- **[R]** `out/C10.log`. The next two host calls got `ECONNREFUSED: Unable to connect. …`. The
  third host call got this text, and Claude Code closed the transport
  (`Terminal connection error 3/3`, `Closing transport (max consecutive terminal errors)`):

  ```text
  MCP connection closed before the call ran on cogwork — send mcp_reconnect and retry mcp_call: MCP server "cogwork" connection closed before the tool call ran
  ```

- **[R]** `out/C10.log`. Claude Code then tried to connect 5 times in 14 seconds, with a longer wait
  before each try (0, 1, 3, 7 and 14 seconds after the close). The status was `pending`. A host call
  in this time waited 12.8 seconds and got `MCP server not connected: cogwork`. After try 5 the
  debug line says `Reconnect attempts spent; retrying in the background`, and the status is
  `failed` with the error `ECONNREFUSED: Unable to connect. Is the computer able to access the url?`.
- **[R]** `out/C10.log`. The new daemon started 2 seconds after try 5. A host call at that time got
  `MCP server not connected: cogwork`. Claude Code sent no HTTP request to the new daemon before the
  driver ended the process 0.5 seconds later.

### What this means for the adapter

- **[I]** After a stop of the daemon, a Claude Code process cannot call a Cogwork Tool again by
  itself: its token is gone, and 401 is an error that Claude Code does not try again. The adapter
  must give the process a new entry (`setMcpServers`), or it must end the process. The decision
  PO-50 ends each process with the daemon, so the second way is the plan.
- **[I]** A call that the daemon cut gives an error to the caller in less than 1 second. The Tool
  can have run in part: the Tool host of the stopped daemon has no record to show.

**Missing.** The tool result that the agent receives for each of these errors. What the agent does
then: if it calls again, and if it tells the person. **[D]**
[MCP](https://code.claude.com/docs/en/mcp), "How Claude learns that a server failed": with tool
search, "Claude Code tells Claude which server failed and its connection error". This did not run.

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
