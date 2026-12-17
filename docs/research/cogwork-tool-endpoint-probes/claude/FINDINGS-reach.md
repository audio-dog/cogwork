# Claude Code: reach and identity (cases 1 to 4)

This file is a part of [`FINDINGS.md`](FINDINGS.md). Read the terms and the state of the note there
first. Each **[R]** names its log in `out/`. The logs are from runs with agent calls.

## Case 1: one entry with the name `cogwork`

**Result: passed with an agent call.**

- **[R]** `C1.log`. The adapter gives Claude Code this entry in `mcpServers` of the Claude Agent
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

- **[R]** `C1.log`, the line `SPAWN`. The token is not on the command line of the Claude Code
  process. The arguments have `--strict-mcp-config` and no `--mcp-config`. The SDK sends the entry
  on the standard input of the process.
- **[R]** `C1.log`, the lines `TAP`. One process sends these requests, in this sequence:

  | #   | Request                                                             | Answer of the endpoint           |
  | --- | ------------------------------------------------------------------- | -------------------------------- |
  | 1   | `POST` `server/discover`, header `mcp-protocol-version: 2026-07-28` | HTTP 400, JSON-RPC error -32022  |
  | 2   | `POST` `initialize`, `protocolVersion: "2025-11-25"`                | HTTP 200, a new `mcp-session-id` |
  | 3   | `POST` `notifications/initialized`                                  | HTTP 202                         |
  | 4   | `GET` with `accept: text/event-stream`                              | HTTP 405                         |
  | 5   | `POST` `tools/list`                                                 | HTTP 200, `application/json`     |
  | 6   | `POST` `tools/call` (one for each call)                             | HTTP 200, `application/json`     |

  The text of the error of request 1 is
  `Unsupported protocol version '2026-07-28'; supported versions: 2025-11-25, 2025-06-18, 2025-03-26, 2024-11-05`.
  Claude Code then uses `2025-11-25`. The endpoint needs no change for this.

- **[R]** `C2.log`. The debug line of Claude Code says
  `"protocolEra":"legacy","negotiatedProtocolVersion":"2025-11-25"`.
- **[R]** `C1.log`. One process with two agent calls makes 7 requests: one MCP session, one
  `tools/list`, two `tools/call`. Each request has the token. The process sends no `DELETE` when it
  ends. The `ToolSearch` step of the agent sends no request to the endpoint.
- **[R]** `C1.log`. The agent call, as the frames of the SDK show it:

  ```text
  assistant  tool_use ToolSearch {"query":"select:mcp__cogwork__thread-read"}
  user       tool_result [{"type":"tool_reference","tool_name":"mcp__cogwork__thread-read"}]
  assistant  tool_use mcp__cogwork__thread-read {"thread":"t-1"}
  user       tool_result [{"type":"text","text":"{\"thread\":\"t-1\",\"title\":\"The title of t-1\",\"calledBy\":\"c1-thread (claude)\"}"}]
  assistant  The title of t-1
  ```

- **[R]** `C1.log`. The Tool host recorded `"handling":"ran"`, `"protocolVersion":"2025-11-25"`,
  `"client":"claude-code 2.1.351"`, and the id of the `tool_use` part as the call id.
- **[R]** `C1.log`. No approval request came: the rule `mcp__cogwork` is in `allowedTools`.

- **[R]** `concurrent.log`. The case `concurrent` passed with one agent turn, 4 of 4, against a
  daemon that the driver did not start (`ORIGIN`). The agent called `thread-read`, `wait-seconds`
  with `{"seconds":10}` (`"millis":10002`) and `thread-mark`, after one `ToolSearch` call for the
  three Tools.

**Missing.** The three Harnesses against one endpoint at the same time.

## Case 2: a token for each process

**Result: passed with agent calls.**

- **[R]** `C2.log`. Two processes ran at the same time, each with its own token. Each agent called
  `thread-read` with the same input. The agent of thread a replied `c2-thread-a (claude)`, and the
  agent of thread b replied `c2-thread-b (claude)`.
- **[S]** `../endpoint/mcp-endpoint.ts:40-50` and `../endpoint/tool-host.ts:152`. The endpoint finds
  the grant of the token, and the Tool host gives the thread to the handler as the service
  `CallingThread`.
- **[R]** `C2.log`. The driver revoked the token of process a while the process lived. The next
  agent call got the HTTP status 401, with the body
  `{"error":"invalid_cogwork_token","message":"This request has no token of a live Harness process."}`.
  The Tool did not run. The agent received this tool result:

  ```json
  {
    "type": "tool_result",
    "content": "MCP server \"cogwork\" rejected the Authorization header in its config (update it, then run /mcp to reconnect)",
    "is_error": true
  }
  ```

- **[R]** `C2.log`. The agent did not call again in that turn. It told the person the error text,
  and it said: "The `wait` mark has not been set."
- **[R]** `C2.log`. After the 401, the status of the server is `needs-auth`. The init frame of the
  next turn names the Tools of `cogwork` as before. The agent called `thread-mark` again, Claude
  Code sent the request again, and the endpoint answered 401 again.
- **[R]** `C2.log`. `reconnectMcpServer("cogwork")` failed with two more 401 answers. The status is
  then `failed`: "Server rejected the configured Authorization header (HTTP 401). … OAuth fallback
  is disabled when headers.Authorization is set."
- **[R]** `../client/out/scripted-checks.log`. A request with no token and a request with an unknown
  token get the HTTP status 401 from the scripted client.

**Missing.** A revoke while a call runs.

## Case 3: the Tool list of a thread

**Result: passed with agent calls. `alwaysLoad: true` is not necessary.**

- **[R]** `C3.log`. Two processes ran at the same time. The grant of the first thread has `result`.
  - `mcpServerStatus()` and the init frame of the first process have `result`. Those of the second
    process do not. No list has `ask-person`.
  - Each agent wrote the names of its Tools. The first agent named 8 Tools, and
    `mcp__cogwork__result` is one of them. The second agent named the 7 Tools of its grant.
- **[S]** `claude-process.mjs:23-31`. The driver asks for no `ask-person` in the grant of a Claude
  thread. The endpoint gives each token only the Tools of its grant (`../endpoint/tool-host.ts:214`).
- **[R]** `C3.log`. The second agent, asked to call `mcp__cogwork__result`, called `ToolSearch`.
  The result is `No matching deferred tools found`, and the agent replied `NO SUCH TOOL`. No request
  for `result` got to the endpoint.

### Tool search

- **[R]** `C3.log`. With the entry of case 1, the agent has the names of the Cogwork Tools, and
  Claude Code holds their definitions back (`"total_deferred_tools":20`). The agent calls
  `ToolSearch` with `select:<name>` first, gets a `tool_reference`, and then calls the Tool. This
  is one more step of the model, about 1 second.
- **[R]** `C3.log`. With `"alwaysLoad": true` in the entry, the agent calls the Tool with no
  `ToolSearch` call.
- **[R]** `C4.log`, `C8.log`. A Tool that the agent found stays loaded: the next turn, and a new
  process that resumes the session, call it with no `ToolSearch` call.
- **[R]** (a run of the case C10 before, its log is overwritten) Two times an agent called a
  deferred Tool with no `ToolSearch` call, and the call ran. Claude Code does not refuse such a
  call.
- **[D]** [MCP](https://code.claude.com/docs/en/mcp), "Scale with MCP tool search": "Only tool names
  and server instructions load at session start". "Exempt a server from deferral": with
  `alwaysLoad: true`, "The server's tools then load into context".

**Missing.** Nothing for one Harness.

## Case 4: the address stays

**Result: passed with two real turns, and with a resume in a new process.**

- **[R]** `C4.log`. Process 1 ran two turns. In turn 1 the agent called `thread-mark` and replied
  `ONE`. In turn 2 it called `thread-read` and replied `TWO`. The process got its entry one time, at
  its start, and the two calls used it.
- **[R]** `C4.log`. The driver ended process 1 and revoked its token. A scripted client then sent
  `initialize` with the old token: HTTP 401.
- **[R]** `C4.log`. Process 2 started with `--resume=<the session id of process 1>`, a new token
  and the same address. Its agent called `thread-read`, and the result has
  `"calledBy":"c4-thread (claude)"`. Its init frame has the session id of process 1.
- **[R]** `C4.log`. The agent of process 2 knows turn 1: asked for the mark that it set in its first
  turn, it replied `wait THREE`.
- **[R]** `C4.log`. The Tool host recorded three calls of the thread `c4-thread`: two from
  `c4-process-1` and one from `c4-process-2`. Each has its own call id.
- **[I]** The Claude session keeps no part of the entry. Process 2 got its entry from the adapter:
  the token of process 1 was revoked before process 2 started.

**Missing.** Nothing for one Harness.
