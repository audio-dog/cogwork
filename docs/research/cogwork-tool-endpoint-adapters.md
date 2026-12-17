# The Cogwork Tool endpoint: the endpoint and each adapter

Part of [The Cogwork Tool endpoint on each Harness](./cogwork-tool-endpoint.md). The terms and the
labels are in that note.

## The files of the endpoint

The code is in
[`cogwork-tool-endpoint-probes/endpoint/`](./cogwork-tool-endpoint-probes/README.md). It is
PROTOTYPE code. The type check passes, and 19 checks with a scripted MCP client pass
(`client/out/scripted-checks.log`).

| File              | Content                                                                                      | Names `effect/ai` |
| ----------------- | -------------------------------------------------------------------------------------------- | ----------------- |
| `cogwork-tool.ts` | A Cogwork Tool as an Effect value, the Tool failure, and the service `CallingThread`         | No                |
| `tool-host.ts`    | The Tool host: the tokens, the Tool list of a thread, a call, and the drop of a repeated id  | No                |
| `mcp-endpoint.ts` | **The adapter file.** It serves the Tool host as an MCP server at `/mcp`                     | Yes               |
| `probe-tools.ts`  | The Tools of the probe: one only reads, one sets a state, one starts a thing, and six more   | No                |
| `daemon.ts`       | The process: one HTTP server on `127.0.0.1` with `/mcp`, and `/control` for the drivers only | No                |

How one call runs:

1. A middleware of the HTTP router reads the `Authorization` header. It asks the Tool host for the
   thread of the token. With no known token, the answer is the HTTP status 401, and MCP does not
   see the request.
2. A middleware of the MCP server reads the `_meta` of the `tools/call` request. The Tool source of
   `effect/ai` gives a handler the arguments only, and the call id of a Harness is in `_meta`.
3. The Tool host finds the Tool in the list of the thread, checks the input with the Effect Schema
   of the Tool, and runs the handler with the service `CallingThread`.
4. For a Tool that is not safe to repeat, the Tool host keeps the first result for each key of
   thread, Tool name and call id. A second call with the same key waits for that result and gets
   it. An interrupt of the first call removes the key.
5. The adapter file makes the result: one text part with JSON, and one image part for each image
   (TE-01).

The Tool list of a thread comes from the same Tool host, so the list and the call cannot differ.

## The exports of `effect/ai` (case 11)

[S] `endpoint/mcp-endpoint.ts`, 121 lines. One import line and ten other lines name an export.
Each module has the mark `@stability unstable` in Effect 4.2.1.

| Module        | Export                                                     | Use                                                                      | Since |
| ------------- | ---------------------------------------------------------- | ------------------------------------------------------------------------ | ----- |
| `McpServer`   | `layerHttp`                                                | The MCP server on the HTTP router, at one path, with a list of protocols | 4.0.0 |
| `McpServer`   | `toolSource`                                               | A Tool list and a call function that read the thread of each request     | 4.2.0 |
| `McpServer`   | `middleware`                                               | Reads the `_meta` of a `tools/call` request                              | 4.0.0 |
| `McpSchema`   | `Tool`                                                     | One entry of the Tool list, with the annotations                         | 4.0.0 |
| `McpSchema`   | `CallToolResult`                                           | The result of a call                                                     | 4.0.0 |
| `McpSchema`   | `McpRequestContext`                                        | The protocol version and the client name of the request, for the record  | 4.0.0 |
| `McpProtocol` | `v2025_11_25`, `v2025_06_18`, `v2025_03_26`, `v2024_11_05` | The protocol versions that the endpoint offers                           | 4.0.0 |

- The endpoint uses no export of `Tool.ts` and `Toolkit.ts`. A Cogwork Tool is a value of Cogwork,
  and `toolSource` takes a plain list and a call function. Thus the known fact of the ticket,
  "`Schema.Struct({})` as the input of a Tool stops the registration", does not apply. A Tool with
  no input uses `Schema.Record(Schema.String, Schema.Never)` [R, scripted].
- `toolSource` is the export that makes one list for each thread possible. It is new in 4.2.0.
- A number input uses `Schema.Finite`, so that the Tool list has `{"type":"number"}` with no
  string form (TE-03) [R].
- Codex needs `v2025_06_18` only, and the two other Harnesses need `v2025_11_25` only [R].
- Claude Code first sends `server/discover` with the protocol version `2026-07-28`. The endpoint
  answers with the HTTP status 400, and Claude Code then uses `initialize` with `2025-11-25` [R,
  `claude/out/C1.log`]. A later Effect can add that version; the endpoint needs no change for it.
- The file also uses `HttpRouter`, `HttpServerRequest` and `HttpServerResponse` of `effect/http`
  for the token check. They are not exports of `effect/ai`.

## What each adapter writes

Each adapter gives no other Tool of Cogwork, and it opens no tool bridge of `@tanstack/ai-sandbox`.
Each [R] below is an agent call.

### Claude Code

```js
mcpServers: {
  cogwork: {
    type: "http",
    url: "<origin>/mcp",
    headers: { Authorization: "Bearer <token>" },
    timeout: 3_900_000,
  },
},
allowedTools: ["mcp__cogwork"],
```

- [R] The entry, the header and `allowedTools` (`claude/out/C1.log`, `C7.log`). The token is not
  on the command line of the process.
- [R] `timeout` is in milliseconds. With no key, Claude Code ended a call after 60 seconds, and
  the agent got `The operation timed out.` With `600000`, a call of 330 seconds ran in the turn
  (`claude/out/C9.log`). The value above is the one of t3code, 65 minutes [S]; it did not run.
- [R] The Tools are behind the tool search of Claude Code. The agent calls `ToolSearch` one time
  before its first call of a Tool, and the Tool then stays loaded for the next turns and after a
  resume. `alwaysLoad: true` in the entry removes that step; it is not necessary
  (`claude/out/C3.log`, `C4.log`).
- [R] In plan mode, the adapter gets an approval request for each Tool with `readOnlyHint: false`,
  with the rule also, and it must answer it (`claude/out/C7.log`).
- [R] `setMcpServers` with the same entry and a new header gives a live process a new token
  (`claude/out/C10.log`).

### Codex

In the `config` of each `thread/start` and each `thread/resume`:

```js
"mcp_servers.cogwork": {
  url: "<origin>/mcp",
  http_headers: { Authorization: "Bearer <token>" },
  tool_timeout_sec: 3900,
  omit_tools_from: ["deferred"],
},
```

- [R] Each key ran (`codex/out/c1.log`, `c1-direct.log`, `c9c.log`).
- [R] **Not `bearer_token_env_var`.** With it, a shell command of the agent read the token, and
  Codex wrote it to a file in `~/.codex/shell_snapshots/` while the process lived
  (`codex/out/c1-env.log`).
- [R] Codex does not keep the entry with its thread. `thread/resume` with no entry gives a thread
  with no Cogwork Tool (`codex/out/c4.log`).
- [R] In Full access, Codex sends `mcpServer/elicitation/request` for a destructive, open-world
  Tool. The adapter accepts it with no person (BG-18), or the entry has
  `default_tools_approval_mode: "approve"` (`codex/out/c7.log`, `c7-approve.log`).
- [S] t3code gives a Tool that waits a second entry with
  `omit_tools_from: ["code_mode", "deferred"]`, for the Code Mode of Codex. No run used Code Mode.

### Cursor

No `mcpServers` entry (TE-02). The Cursor program gets one custom tool for each Cogwork Tool of
the thread, in its `open` request: the name, the description, the input schema and the
annotations. The callback of a custom tool sends the call to the adapter on the connection of the
program, with the `toolCallId` of the SDK. The adapter calls the Tool host.

- [R] The custom tools ran with the sandbox of the SDK on and off, and with Auto-review off and
  on. The SDK asked for no approval in any of them (`cursor/out/c7-t-full-access.log`,
  `c7-t-auto-review.log`). The agent got `ask-person`, `thread-read` and an image (PH-92: yes).
- [R] The connection names the thread. The program has no token and no address of the endpoint.
- [R] The program must get the custom tools again at each `Agent.resume`. A resumed program with
  no custom tools has no Cogwork Tool (`cursor/out/c4-t.log`).
- [R] `toolCallId` has a newline character. It is the same value as the `callId` of the
  `tool-call-started` update. `sessionId` differs for a subagent, so it is not a key of the thread.
- [R] When the callback fails, the agent gets the text that the adapter gives. The SDK update of
  that call does not always have the text, so the adapter must not read it from the update
  (`cursor/out/c10b-t.log`).
- [R] When the adapter stops, the program loses its input, cancels its turn and ends with no
  error. A new program that resumes the agent works, and the SDK does not send the open call again
  (`cursor/out/c10c-t.log`).
- [R] The program gets the environment of the adapter, and the agent read it with a shell command.
  Give the program a small environment.
- [I] In the probe, the adapter calls the endpoint over HTTP with the token of the thread, because
  the probe has no Tool host in its process. In the daemon, the adapter calls the Tool host in the
  same process, and this path needs no token (ADR 0061).

The `mcpServers` entry `{ cogwork: { url, headers } }` also ran [R]. Its limits are in
[the decisions part](./cogwork-tool-endpoint-decisions.md).

## The life of the token, for the owner of the Harness process

The runs agree with PO-50 of ADR 0061: the Harness interaction module makes the token when the
Harness process starts and revokes it when the process ends. The Cursor column is for the
`mcpServers` entry: with custom tools, the Cursor program has no token.

| Fact                                                                                              | Claude Code                                                  | Codex                                                        | Cursor (`mcpServers` entry)                                      |
| ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ | ------------------------------------------------------------ | ---------------------------------------------------------------- |
| **The token must exist before the process starts.** The Harness connects before the first turn.   | [R] first request 0.2 s after the start                      | [R] at `thread/start` and `thread/resume`                    | [R] the entry is an argument of `Agent.create`                   |
| **Each request has the token,** so it must be valid for the life of the process.                  | [R] 7 of 7 requests                                          | [R]                                                          | [R]                                                              |
| **The token is in memory only.**                                                                  | [R] not on the command line. A session file was not checked. | [R] with `http_headers`: in no file under `~/.codex`         | [R] not in the environment, the command line or the SDK store    |
| **An entry with no valid token gives a thread with no Tool,** and the Harness does not try again. | [I]                                                          | [R] status `failed`; the agent has no Tool                   | Not run                                                          |
| **A revoke while the process lives stops its Tools.** The Tool does not run.                      | [R] each later call gets 401, and the agent tells the person | [R] the agent gets `Authentication required`                 | [R] the agent called 3 to 8 times, and in one run searched files |
| **Revoke after the process ends.**                                                                | [R] Claude Code sends no request at its end                  | [R] `DELETE /mcp` then gets 401; one error line; exit code 0 | [R]                                                              |
| **A new process gets a new token and the same address.**                                          | [R]                                                          | [R]                                                          | [R]                                                              |
| **After the daemon starts again, each old token is unknown.**                                     | [R] `setMcpServers` with a new token, or the process ends    | [R] Codex does not connect again: end the process            | [R] a new token in `send({ mcpServers })`, or the program ends   |

- On Cursor with the entry, a revoke while the program lives made the agent call the Tool again and
  again. If the owner must revoke the token of a live process, it must cancel the turn first.
- A revoke during a call that waits did not run. The endpoint checks the token when a request
  starts [S], so that call can end with its result [I].
- No process lives longer than the daemon (ADR 0061), so the row of the daemon restart is a check
  of that rule, not a new path.

## Patches

**None.** Each driver changed no file in `node_modules` and no patch file.

| Cases                                    | What the case uses                                                                         |
| ---------------------------------------- | ------------------------------------------------------------------------------------------ |
| Claude Code, cases 1 to 10 and the image | The types of the Claude Agent SDK                                                          |
| Codex, cases 1 to 10 and the image       | The keys of the configuration of `codex app-server`. The driver sets `experimentalApi`.    |
| Cursor, the custom tools                 | `customTools` of `@cursor/sdk` 1.6.0                                                       |
| Cursor, the `mcpServers` entry           | `mcpServers`, and `onToolApproval` below Full access. The call id has no fix from outside. |

The patch of `@cursor/sdk` for background work (BG-01) is a different subject. This ticket adds no
patch and removes none.
