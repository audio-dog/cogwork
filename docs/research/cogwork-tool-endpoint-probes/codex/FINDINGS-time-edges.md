# Codex findings: time and the edges (cases 9 to 11)

A part of [`FINDINGS.md`](FINDINGS.md). The terms and the labels are there. A path that starts with
`codex-rs/` is in `.repos/codex` at commit `30c23de`.

## Case 9. Time

**Result: works with `tool_timeout_sec`.** The key is in the entry. It is the time limit of Codex for
one call of a Tool of that entry.

| Wait                        | `tool_timeout_sec` | Result                                                | Log                   |
| --------------------------- | ------------------ | ----------------------------------------------------- | --------------------- |
| 10 seconds (`wait-seconds`) | 3900               | completed after 10,004 milliseconds                   | `out/c9a.log`         |
| 10 seconds (`wait-seconds`) | no key             | completed after 10,005 milliseconds                   | `out/c9a-default.log` |
| no answer (`ask-person`)    | no key             | **Codex ended the call after 300,002 milliseconds**   | `out/c9b.log`         |
| 330 seconds (`ask-person`)  | 3900               | completed after 330,084 milliseconds, with the answer | `out/c9c.log`         |
| 12 seconds (`wait-seconds`) | 5                  | Codex ended the call after 5,002 milliseconds         | `out/c9d.log`         |

Each row is **[R]**. The value 3900 is the value of t3code, `65 * 60`
(`.repos/t3code/apps/server/src/orchestration-v2/Adapters/CodexAdapterV2.ts:1745`). **[S]**

**The default limit.**

- **[S]** `codex-rs/codex-mcp/src/rmcp_client.rs:126`: `DEFAULT_TOOL_TIMEOUT` is 300 seconds.
  `codex-rs/codex-mcp/src/connection_manager.rs:609-613` uses it when the entry has no
  `tool_timeout_sec`.
- **[R]** `out/c9b.log`. The entry had no `tool_timeout_sec`. The agent called `ask-person`, and the
  person did not answer. After 300 seconds the item of the app-server had `"status":"failed"`,
  `"durationMs":300002`, `"result":null`, and this error:

  ```text
  tool call error: tool call failed for `cogwork/ask-person`

  Caused by:
      timed out awaiting tools/call after 300s
  ```

- **[R]** `out/c9b.log`. The model received
  `[{"type":"input_text","text":"Wall time: 300.0024 seconds\nOutput:"},{"type":"input_text","text":"<the error text above>"}]`.

**What Codex does at the limit.**

- **[R]** `out/c9b.log`. Codex closed the HTTP request of the call (the tap:
  `the client closed the request tools/call id=2 before its response ended`). It then sent
  `notifications/cancelled` with `{"requestId":2,"reason":"MCP request cancelled by caller"}`.
- **[S]** The reason text: `codex-rs/rmcp-client/src/request_cancellation.rs:128`. The error text:
  `codex-rs/rmcp-client/src/rmcp_client.rs:368`.
- **[R]** `out/c9b.log`. The turn did not fail. It completed 4 seconds later. The Harness process
  lived.

**What the daemon does at the limit.**

- **[R]** `out/c9d.log`. The daemon stops the handler of the Tool when Codex closes the request. The
  first call was a wait of 12 seconds, and Codex ended it after 5 seconds. 16 seconds after the
  start of that call, the Tool host had one record only: the record of the second call. A handler
  that runs to its end writes a record.
- **[R]** `out/c9b.log`. The same: the driver answered the old question after the limit, and no
  record came.
- **[R]** `out/c9b.log`. The question of `ask-person` stayed in the list of the daemon after the
  handler stopped: the late answer got `{"answered":true}`, and no caller waited for it.
  **[S]** The handler of the probe has no cleanup (`../endpoint/probe-tools.ts:139-148`). **[I]** The
  Tool that waits for a person must withdraw its request when the call ends with no answer.

**What the agent does after the limit.**

- **[R]** `out/c9b.log`. The prompt did not say what to do after a failure. The agent made no second
  call. It replied `No answer returned.`
- **[R]** `out/c9d.log`. The prompt said to call again after a failure. The agent called
  `wait-seconds` again, with 1 second, and that call completed.
- **[R]** `out/c9d.log`. **The next call has a new call id.** The first call:
  `call_e4lH3UZ0fcKzUpIidhJS3M99`. The second call: `call_EiKRNgMmvON5WIhu9EXBj70Y`.
- **[I]** Thus the Tool host cannot use the call id to join a call after a limit to the first
  call. A Tool that starts a thing runs again.

**The wait of 330 seconds.**

- **[R]** `out/c9c.log`. The entry had `"tool_timeout_sec":3900`. The agent called `ask-person`.
  After 330 seconds the turn was open and the app-server lived. The person answered `blue`.
- **[R]** `out/c9c.log`. The item completed with `"durationMs":330084` and the text
  `{"answer":"blue"}`. The model received
  `[{"type":"input_text","text":"Wall time: 330.0848 seconds\nOutput:"},{"type":"input_text","text":"{\"answer\":\"blue\"}"}]`.
  The agent replied `blue`.
- **[R]** `out/c9c.log`. The Tool host has one record: `"handling":"ran","ok":true,"millis":330082`.
- **[R]** `out/c9b.log`. The tap logged no request of Codex between the start of the call and the
  limit: Codex sends nothing while a call waits.
- The cases `c9b` and `c9c` ran at the same time against one daemon, each one in its own Harness
  process.

**Not run.** A wait longer than 330 seconds. The call of a person has no time limit (SP-12), so
the value of the key must be very large. **[I]**

## Case 10. The daemon stops

**Result: the call fails, the turn continues, and the Harness process lives. The old token does
not work after the daemon starts again.** The driver stops the daemon with `SIGKILL` and starts it
again on the same port. The tokens of the daemon are in memory only.

**(a) During a call.**

- **[R]** `out/c10a.log`. The agent called `wait-seconds` with 60 seconds. The driver stopped the
  daemon 10 seconds after the call started. The call failed in the same 0.1 second as the stop:
  `"status":"failed"`, `"durationMs":10010`, `"result":null`.
- **[R]** `out/c10a.log`. The error that the model received. `<transport>` is in the place of the
  Rust type name of the transport, which has 392 characters:

  ```text
  tool call error: tool call failed for `cogwork/wait-seconds`

  Caused by:
      0: Transport send error: Transport [<transport>] error: Client error: HTTP request failed: http/request failed: error sending request for url (http://127.0.0.1:47732/mcp)
      1: Transport [<transport>] error: Client error: HTTP request failed: http/request failed: error sending request for url (http://127.0.0.1:47732/mcp)
      2: Client error: HTTP request failed: http/request failed: error sending request for url (http://127.0.0.1:47732/mcp)
  ```

- **[R]** `out/c10a.log`. The turn completed with `"status":"completed","error":null`. The agent
  replied with the error text. It made no second call, as the person said.

**The daemon is down.**

- **[R]** `out/c10a.log`, `out/c10b.log`. `mcpServerStatus/list` still gave
  `"runtimeStatus":"connected"` and the 8 Tools. Codex keeps the Tool list in memory.
- **[R]** `out/c10a.log`. In the next turn the agent called `thread-read`. The call failed in 0
  milliseconds with the same error text. The turn completed.

**The daemon runs again.**

- **[R]** `out/c10a.log`. The next call of the agent got the HTTP status 401 (`{"POST /mcp 401":1}`).
  The item: `"status":"failed"`, the text `Authentication required`, and
  `"_meta":{"mcp/www_authenticate":["Bearer error=\"invalid_token\""]}`. The agent replied
  `Authentication required`.
- **[R]** `out/c10a.log`. Codex did not start the server `cogwork` again. The notifications
  `mcpServer/startupStatus/updated` of the process are the three of the start only.
- **[R]** `out/c10a.log`. The new daemon has no record: it ran no call.

**(b) Between two turns.**

- **[R]** `out/c10b.log`. The first turn completed a call. The driver stopped the daemon. In the
  second turn the call failed in 0 milliseconds with the transport error, and the turn completed.
- **[R]** `out/c10b.log`. After the daemon started again, the call got `Authentication required`.
- **[R]** `out/c10b.log`. **The way back is a new Harness process.** The driver ended the process,
  started a new one with a new token, and sent `thread/resume` with the entry. The call completed:
  `"calledBy":"thread-c10b (codex)"`. The response of `thread/resume` has the same Codex thread id.

**What this means.**

- **[I]** PO-50 says that no Harness process lives longer than the daemon. The runs agree: a
  process that lives longer has no Tools, and Codex does not report this until the agent makes a
  call.
- **[I]** The agent receives a long transport error with the address of the endpoint. The address
  is not a secret. The token is not in the text. **[R]** `out/c10a.log`

**Not run.** A daemon that starts again and knows the old token. The probe daemon keeps tokens in
memory, so this needs a change to the endpoint. Then the MCP session id of Codex is unknown to the
new daemon, and the answer of Codex to that is not known.

## Case 11. The exports of `effect/ai`

**Not a Codex case.** The list is from the adapter file of the endpoint. **[S]**
`../endpoint/mcp-endpoint.ts` has 121 lines. One line imports `effect/ai` (line 4), and 10 other
lines name an export.

| Export                        | Line | Use                                               | Used in a Codex run                    |
| ----------------------------- | ---- | ------------------------------------------------- | -------------------------------------- |
| `McpServer.layerHttp`         | 115  | The HTTP layer of the MCP server at `/mcp`.       | yes, each case                         |
| `McpServer.toolSource`        | 91   | The Tool list and the call, for each request.     | yes, each case                         |
| `McpServer.middleware`        | 59   | Gives the `_meta` of `tools/call` to the call.    | yes, `out/c8.log`                      |
| `McpSchema.Tool`              | 64   | One Tool with its input schema and annotations.   | yes, `out/c1.log`                      |
| `McpSchema.CallToolResult`    | 80   | The result of a call.                             | yes, each case                         |
| `McpSchema.McpRequestContext` | 95   | The protocol version and the client of a request. | yes, each record                       |
| `McpProtocol.v2025_11_25`     | 109  | A protocol that the endpoint offers.              | the scripted client only, `out/c8.log` |
| `McpProtocol.v2025_06_18`     | 110  | A protocol that the endpoint offers.              | yes: the version of Codex              |
| `McpProtocol.v2025_03_26`     | 111  | A protocol that the endpoint offers.              | no                                     |
| `McpProtocol.v2024_11_05`     | 112  | A protocol that the endpoint offers.              | no                                     |

- **[R]** `out/c1-tap.log`. Codex 0.178.0 needs `v2025_06_18` only.
- **[R]** `out/c1-tap.log`. Codex also sends `GET /mcp` (a stream for messages of the server) and
  `DELETE /mcp` (the end of the MCP session). `McpServer.layerHttp` answers 405 to the two, and Codex
  continues.
