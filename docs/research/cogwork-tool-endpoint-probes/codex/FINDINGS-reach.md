# Codex findings: reach and identity (cases 1 to 4)

A part of [`FINDINGS.md`](FINDINGS.md). The terms and the labels are there. A path that starts with
`codex-rs/` is in `.repos/codex` at commit `30c23de`.

## Case 1. One entry with the name `cogwork`

**Result: works.**

**The entry.**

- **[R]** `out/c1.log`. The adapter sends this `thread/start` request. `<token>` is in the place of
  the token, and `<work folder>` is an empty temporary folder.

  ```json
  {
    "approvalPolicy": {
      "granular": {
        "mcp_elicitations": true,
        "request_permissions": false,
        "rules": false,
        "sandbox_approval": false,
        "skill_approval": false
      }
    },
    "approvalsReviewer": "user",
    "sandbox": "danger-full-access",
    "model": "gpt-6-luna",
    "cwd": "<work folder>",
    "config": {
      "mcp_servers.cogwork": {
        "url": "http://127.0.0.1:47732/mcp",
        "http_headers": { "Authorization": "Bearer <token>" },
        "tool_timeout_sec": 3900
      }
    },
    "ephemeral": false,
    "experimentalRawEvents": true
  }
  ```

- **[R]** `out/c4.log`. `thread/resume` has the same entry:
  `{"threadId":"<Codex thread id>","excludeTurns":true, <the same permission values>, "model":"gpt-6-luna","cwd":"<work folder>","config":{"mcp_servers.cogwork":{"url":"http://127.0.0.1:47732/mcp","http_headers":{"Authorization":"Bearer <token>"},"tool_timeout_sec":3900}}}`
- **[S]** The `config` field: `ThreadStartParams` at
  `codex-rs/app-server-protocol/src/protocol/v2/thread.rs:104`, and `ThreadResumeParams` at line 438.
- **[S]** The keys of an entry are the fields of `RawMcpServerConfig` in
  `codex-rs/config/src/mcp_types.rs`: `http_headers`, `env_http_headers`, `url` and
  `bearer_token_env_var` at lines 408 to 416, `tool_timeout_sec` at line 438, `omit_tools_from` at
  line 455, and `default_tools_approval_mode` at line 457.
- **[S]** t3code writes the same three keys
  (`.repos/t3code/apps/server/src/orchestration-v2/Adapters/CodexAdapterV2.ts:1788-1792`).

**How the token reaches Codex.**

- **[R]** `out/c1.log`. The token is the value of `http_headers.Authorization`. It goes to Codex in
  the `thread/start` line on the stdin of the app-server. The adapter writes no file.
- **[R]** `out/c1.log`. The driver read each file under `~/.codex` that changed in the run, after two
  turns of a Codex thread that is not ephemeral (14 files). No file had the token. After the
  process ended: 12 files, and no file had the token.
- **[R]** `out/c1-env.log`. With `"bearer_token_env_var": "COGWORK_MCP_TOKEN"` in the place of
  `http_headers`, the Tools work also. But the token is then in the environment of the app-server:
  - The agent ran `printenv COGWORK_MCP_TOKEN | wc -c` and replied `44`. The token has 43
    characters.
  - Codex wrote the token to `~/.codex/shell_snapshots/<Codex thread id>.<number>.sh` while the
    process lived. The file was not there after the process ended.

**What Codex sends to the endpoint.**

- **[R]** `out/c1-tap.log`. For one process, one thread and two turns:
  `{"initialize 200":1,"notifications/initialized 202":1,"GET (no body) 405":1,"tools/list 200":1,"tools/call 200":2}`.
  At the end of the process: `{"DELETE (no body) 405":1}`. Codex opened one MCP session.
- **[R]** `out/c1-tap.log`. Each request had the token (`token=yes`).
- **[R]** `out/c1-tap.log`. The `initialize` request:
  `{"protocolVersion":"2025-06-18","capabilities":{"elicitation":{"form":{},"url":{}}},"clientInfo":{"name":"codex-mcp-client","title":"Codex","version":"0.178.0"}}`
- **[R]** `out/c1.log`. `mcpServerStatus/list` gives `"runtimeStatus":"connected"`,
  `"authStatus":"bearerToken"`, `"httpUrl":"http://127.0.0.1:47732/mcp"`, the 8 Tools of the thread,
  and the annotations of each Tool as the endpoint sent them.

**What the agent sees.**

- **[R]** `out/c1.log`. The model has the Tools in the namespace `mcp__cogwork`, and a `-` in a name
  is a `_`: `thread_read`, `thread_mark`. On the wire the name is `thread-read`.
- **[R]** `out/c1.log`. The two calls ran in the Tool host, for the thread of the token:
  `"thread":"thread-c1"`, `"handling":"ran"`, `"client":"codex-mcp-client 0.178.0"`.
- **[R]** `out/c1.log`. The Tools are not in the first tool list of the model. The model finds them
  with its tool search (each found Tool has `"defer_loading":true`). One search gave 4 of the 8
  Tools: `thread_mark`, `thread_read`, `thread_attachment`, `thread_start`. The agent then named 4
  Tools only.
- **[R]** `out/c1-direct.log`. With `"omit_tools_from": ["deferred"]` in the entry, the agent made no
  tool search, called the two Tools, and named 8 of 8 Tools.
- **[S]** `codex-rs/core/src/tools/spec_plan.rs:224-229` reads `omit_tools_from` of the server.

**One endpoint for three Harnesses.**

- **[R]** `out/concurrent.log`. Against a daemon that the driver did not start
  (`ORIGIN=http://127.0.0.1:47732`), one turn made three calls in order: `thread-read`,
  `wait-seconds` (10 seconds), `thread-mark`. The records name `thread-concurrent-codex` only.
- Not run: the same with Claude Code and Cursor at the same time.

## Case 2. The token

**Result: works.**

**The thread of the caller.**

- **[R]** `out/c2.log`. The result of `thread-read` names the thread of the token. Its text is
  `{"thread":"t-2","title":"The title of t-2","calledBy":"thread-c2 (codex)"}`. The agent sent the
  input `{"thread":"t-2"}` only.
- **[R]** `out/c3.log`. Two processes had two tokens, and each one got the Tool list of its thread.

**A revoked token.** The owner revoked the token while the process lived.

- **[R]** `out/c2.log`. The next call got the HTTP status 401: `{"POST /mcp 401":1}`.
- **[R]** `out/c2.log`. The item of the app-server: `"status":"failed"`, with the result
  `{"content":[{"type":"text","text":"Authentication required"}],"structuredContent":null,"_meta":{"mcp/www_authenticate":["Bearer error=\"invalid_token\""]}}`.
  Codex makes this result itself: the endpoint sent the HTTP status 401 only.
- **[R]** `out/c2.log`. The model received
  `[{"type":"input_text","text":"Wall time: 0.0014 seconds\nOutput:"},{"type":"input_text","text":"Authentication required"}]`.
  The agent replied `Authentication required`.
- **[R]** `out/c2.log`. The Tool host ran no call: `{"records":1,"started":0}` before and after.
- **[R]** `out/c2.log`. A second turn gave the same result. Codex did not start the server again:
  no new `mcpServer/startupStatus/updated` came. `mcpServerStatus/list` still gave
  `"runtimeStatus":"connected"` and the 8 Tools.
- **[S]** The text `Authentication required`: `codex-rs/rmcp-client/src/rmcp_client.rs:1307`.
- **[R]** `out/c2.log`. At the end of the process, Codex wrote on stderr:
  `fail to delete session: unexpected server response: DELETE returned HTTP 401`. The process ended
  with code 0.

**No token.** A Harness cannot send a call with no token: the entry gives the header to each
request. Thus the case has two parts.

- **[R]** `out/c2-no-token.log`. A scripted `initialize` with no token got the HTTP status 401, the
  header `www-authenticate: Bearer error="invalid_token"`, and the body
  `{"error":"invalid_cogwork_token","message":"This request has no token of a live Harness process."}`.
- **[R]** `out/c2-no-token.log`. An entry with no `http_headers`:
  `{"mcp_servers.cogwork":{"url":"<address>","tool_timeout_sec":3900}}`. Codex sent `initialize` two
  times, 1 second apart, and each one got 401. Codex reported
  `"status":"failed","error":"The cogwork MCP server is not logged in. Run `codex mcp login cogwork`."`
- **[R]** `out/c2-no-token.log`. `mcpServerStatus/list` gave
  `"runtimeStatus":"authenticationRequired"`, `"authStatus":"unsupported"` and `"tools":{}`. For
  this request Codex also sent 7 `GET` requests for OAuth metadata (`/.well-known/...`); each one
  got 404. Codex opened no browser.
- **[R]** `out/c2-no-token.log`. The tool search of the agent found no Tool of `mcp__cogwork`. The
  agent replied `NO TOOL`. The Tool host has no record.

## Case 3. The Tool list of a thread

**Result: works.**

- **[R]** `out/c3.log`. Two processes ran at the same time. The token of `thread-c3-owes-result`
  has `result` in its list. The token of `thread-c3-no-result` does not.
- **[R]** `out/c3.log`. `mcpServerStatus/list` of the first: 9 Tools, with `result`. Of the second:
  8 Tools, with no `result`. The two have `ask-person`.
- **[R]** `out/c3.log`. **What an agent names comes from its tool search, and a search can give no
  Tool.** The agent of the first thread made two searches, `mcp__cogwork tools` and
  `tools in mcp__cogwork namespace`. Each one gave no Tool of Cogwork, and the agent replied with
  an empty message. The agent of the second thread made one search, which gave 5 of its 8 Tools:
  `outside_write`, `thread_read`, `fail_with_retry`, `thread_attachment`, `thread_start`. It did not
  name `ask_person`.
- **[R]** Two earlier runs of this case, whose logs this log replaced. In the first, the searches
  gave 9 of 9 and 7 of 8 Tools. In the second, each search gave no Tool, and one agent replied
  `I don’t have any mcp__cogwork tool names in the available tool list.` That run failed two
  checks on the names. The case now checks the names in `c3-direct` only.
- **[R]** `out/c3-direct.log`. With `"omit_tools_from": ["deferred"]`, the two agents made no
  search. The first named 9 Tools with `result`. The second named 8 Tools with no `result`.
- **[I]** A Tool that the agent must find each time, such as `ask-person` or `result`, is safer
  with `omit_tools_from: ["deferred"]`. The cost is 8 or 9 tool definitions in each request of
  the model.
- Not a Codex fact: a Claude thread does not list `ask-person`. The driver of Claude Code has it.

## Case 4. The address

**Result: works.**

- **[R]** `out/c4.log`. One process, two turns: `thread-read` and `thread-mark` completed. The
  address in the entry is `http://127.0.0.1:47732/mcp` for the two turns.
- **[R]** `out/c1-tap.log`. Codex used one MCP session for two turns of one process.
- **[R]** `out/c4.log`. The driver ended that process (pid 90296) and revoked its token. It then
  started a new process (pid 91710) with a new token, and sent `thread/resume` with the same
  address. The response has the same Codex thread id (`"sameThread":true`).
- **[R]** `out/c4.log`. Before a turn started in the new process, the server `cogwork` was `ready`
  (7 milliseconds), and `mcpServerStatus/list` gave `connected` with the 8 Tools.
- **[R]** `out/c4.log`. The call after the resume completed, with `"calledBy":"thread-c4 (codex)"`
  in its text. The
  records give the process of each call from its token:
  `["thread-read process-1","thread-mark process-1","thread-read process-2"]`.
- **[R]** `out/c4.log`. A scripted `initialize` with the token of the first process got the HTTP
  status 401.
- **[R]** `out/c4.log`. **Codex does not keep the entry with the Codex thread.** A third process
  sent `thread/resume` with `"config":{}`. `mcpServerStatus/list` gave `{"data":[],"nextCursor":null}`:
  the thread had no server `cogwork`.
- **[R]** `out/c4.log`. No file under `~/.codex` had the token of the first process (9 files).
  The Codex thread of this case is not ephemeral, so Codex wrote its history file.
- **[R]** `out/c10b.log`. The same resume works after the daemon stopped and started again.
