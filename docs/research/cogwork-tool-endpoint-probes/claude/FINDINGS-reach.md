# Claude Code: reach and identity (cases 1 to 4)

This file is a part of [`FINDINGS.md`](FINDINGS.md). Read the terms and the state of the note there
first. Each **[R]** in this file is a host call or a control request. No agent call ran.

## Case 1: one entry with the name `cogwork`

**Result: passed for a host call. An agent call did not run.**

- **[R]** `out/C1.log`. The adapter gives Claude Code this entry in `mcpServers` of the Claude Agent
  SDK, and no other server:

  ```json
  {
    "cogwork": {
      "type": "http",
      "url": "http://127.0.0.1:47731/mcp",
      "headers": { "Authorization": "Bearer <token>" }
    }
  }
  ```

- **[R]** `out/C1.log`, the line `SPAWN`. The token is not on the command line of the Claude Code
  process. The arguments have `--strict-mcp-config` and no `--mcp-config`. The SDK sends the entry
  on the standard input of the process.
- **[R]** `out/C1.log`, the lines `TAP`. One process sends these requests, in this sequence:

  | #   | Request                                                             | Answer of the endpoint            |
  | --- | ------------------------------------------------------------------- | --------------------------------- |
  | 1   | `POST` `server/discover`, header `mcp-protocol-version: 2026-07-28` | HTTP 400, JSON-RPC error `-32022` |
  | 2   | `POST` `initialize`, `protocolVersion: "2025-11-25"`                | HTTP 200, a new `mcp-session-id`  |
  | 3   | `POST` `notifications/initialized`                                  | HTTP 202                          |
  | 4   | `GET` with `accept: text/event-stream`                              | HTTP 405                          |
  | 5   | `POST` `tools/list`                                                 | HTTP 200, `application/json`      |
  | 6   | `POST` `tools/call` (one for each call)                             | HTTP 200, `application/json`      |

  The text of the error of request 1 is
  `Unsupported protocol version '2026-07-28'; supported versions: 2025-11-25, 2025-06-18, 2025-03-26, 2024-11-05`.
  Claude Code then uses `2025-11-25`. The endpoint needs no change for this.

- **[R]** `out/C2.log`. The debug line of Claude Code says
  `"protocolEra":"legacy","negotiatedProtocolVersion":"2025-11-25"`.
- **[R]** `out/C1.log`. The `initialize` request has
  `"capabilities":{"roots":{"listChanged":true},"elicitation":{"form":{},"url":{}}}` and
  `"clientInfo":{"name":"claude-code","title":"Claude Code","version":"2.1.351",…}`. The header
  `user-agent` is `claude-code/2.1.351 (sdk-ts, agent-sdk/0.3.347)`.
- **[R]** `out/C1.log`. One process with two calls makes 7 requests: one MCP session, one
  `tools/list`, two `tools/call`. Each request has the token. The process sends no `DELETE` when it
  ends.
- **[R]** `out/C1.log`. `mcpServerStatus()` gives `"status":"connected"`,
  `"serverInfo":{"name":"cogwork","version":"0.0.0"}` and the seven Tools of the grant, 0.3 seconds
  after the start of the process.
- **[R]** `out/C1.log`. The host call of `thread-read` ran. The Tool host recorded
  `"handling":"ran"`, `"protocolVersion":"2025-11-25"` and `"client":"claude-code 2.1.351"`.
- **[R]** `out/C1.log`. The init frame of the turn has
  `mcp_servers=[{"name":"cogwork","status":"connected","source":"dynamic"}]`. It names each Tool as
  `mcp__cogwork__<name>`, for example `mcp__cogwork__thread-read`.
- **[R]** `out/concurrent.log`. The case `concurrent` ran against a daemon that the driver did not
  start (`ORIGIN`). Three host calls ran: `thread-read`, `wait-seconds` for 10 seconds
  (`"millis":10001`), and `thread-mark`.

**Missing.** A call of the agent in a turn. The run of the three Harnesses against one endpoint at
the same time.

## Case 2: a token for each process

**Result: passed for a host call. What the agent sees after a revoke did not run.**

- **[R]** `out/C2.log`. Two processes ran at the same time. Each got its own token from `/control`.
  The two called `thread-read` with the same input. The result of process a has
  `"calledBy":"c2-thread-a (claude)"`. The result of process b has `"calledBy":"c2-thread-b (claude)"`.
- **[S]** `../endpoint/mcp-endpoint.ts:40-50` and `../endpoint/tool-host.ts:152`. The endpoint finds
  the grant of the token, and the Tool host gives the thread to the handler as the service
  `CallingThread`.
- **[R]** `out/C2.log`. The driver revoked the token of process a while the process lived. The next
  host call got the HTTP status 401 from the endpoint, with this body:

  ```json
  { "error": "invalid_cogwork_token", "message": "This request has no token of a live Harness process." }
  ```

  The Tool did not run: the Tool host has no new record, and the mark of the thread did not change.

- **[R]** `out/C2.log`. Claude Code answered the host call with this text:

  ```text
  MCP server cogwork requires authentication — send mcp_authenticate and retry mcp_call: MCP server "cogwork" rejected the Authorization header in its config (update it, then run /mcp to reconnect)
  ```

- **[R]** `out/C2.log`. After the 401, the status of the server is `needs-auth`. A second host call
  got `MCP server not connected: cogwork`, and Claude Code sent no HTTP request for it.
- **[R]** `out/C2.log`. `reconnectMcpServer("cogwork")` failed. Claude Code sent two requests
  (`server/discover` and `initialize`), and each got 401. The status is then `failed`, with this
  error:

  ```text
  Server rejected the configured Authorization header (HTTP 401). Check that the token is valid for this MCP endpoint — OAuth fallback is disabled when headers.Authorization is set.
  ```

- **[D]** [MCP](https://code.claude.com/docs/en/mcp), "Authenticate with remote MCP servers": "If
  you configured `headers.Authorization` for the server and the server rejects that header, Claude
  Code reports the connection as failed instead of falling back to OAuth."
- **[I]** A process with a revoked token does not send its calls again and again: after the first
  401 it sends a request only when the host asks for a reconnect.
- **[R]** `../client/out/scripted-checks.log`. A request with no token and a request with an unknown
  token get the HTTP status 401 from the scripted client. This driver did not run them again.

**Missing.** What the agent receives and says when its token is revoked.

## Case 3: the Tool list of a thread

**Result: passed for the list that Claude Code holds. The agent did not name its Tools.**

- **[R]** `out/C3.log`. Two processes ran at the same time. The grant of the first thread has
  `result`. The grant of the second thread does not.
  - `mcpServerStatus()` of the first process lists 8 Tools, and `result` is one of them. The second
    process lists 7 Tools and no `result`.
  - The init frame of the first process has `mcp__cogwork__result`. The init frame of the second
    process does not.
  - No init frame has `mcp__cogwork__ask-person`.
- **[S]** `claude-process.mjs:15-23`. The driver asks for no `ask-person` in the grant of a Claude
  thread. The endpoint gives each token only the Tools of its grant (`../endpoint/tool-host.ts:214`).
- **[R]** `out/C3.log`. A host call of `mcp__cogwork__result` from the second process reached the
  endpoint: Claude Code does not stop a host call of a Tool that is not in its list. The Tool host
  refused it (`"handling":"not-listed"`), and `result` did not run. The text is:

  ```json
  {
    "reason": "not-found",
    "cause": "This thread has no Tool with the name result.",
    "reached": "The Tool did not run."
  }
  ```

- **[D]** [MCP](https://code.claude.com/docs/en/mcp), "Scale with MCP tool search": "Tool search
  keeps MCP context usage low by deferring tool definitions until Claude needs them. Only tool names
  and server instructions load at session start". Tool search is on by default.
- **[D]** The same page, "Exempt a server from deferral": with `alwaysLoad: true` in the entry,
  "The server's tools then load into context". **[S]**
  `node_modules/@anthropic-ai/claude-agent-sdk/sdk.d.ts:1360-1362` has the key for an HTTP entry.
  The driver does not set it.

**Missing.** The Tool names that the agent gives in a turn. If the agent needs `ToolSearch` to call
a Cogwork Tool, and if `alwaysLoad` is necessary.

## Case 4: the address stays

**Result: passed for host calls. Two real turns did not run.**

- **[R]** `out/C4.log`. Process 1 made a host call (`thread-mark`), then one turn that the account
  refused, then a second host call (`thread-read`). The two calls ran with the same entry. The
  daemon got one request for the second call, so Claude Code made no new MCP session for it.
- **[R]** `out/C4.log`. The driver ended process 1 and revoked its token. A scripted client then
  sent `initialize` with the old token: HTTP 401.
- **[R]** `out/C4.log`. Process 2 started with `--resume=<the session id of process 1>`, a new
  token and the same address. Its host call ran: `"calledBy":"c4-thread (claude)"`. Its init frame
  has the same session id as process 1.
- **[R]** `out/C4.log`. The Tool host recorded three calls of the thread `c4-thread`: two from
  `c4-process-1` and one from `c4-process-2`.
- **[I]** The Claude session keeps no part of the entry. Process 2 got its entry from the adapter,
  and process 1 could not give it one: the token of process 1 was revoked before process 2 started.

**Missing.** Two turns of the agent in one process, with a Tool call in each. Proof that the agent
of process 2 knows the first turn.
