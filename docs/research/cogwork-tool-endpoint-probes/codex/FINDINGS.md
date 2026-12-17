# Codex: findings for the Cogwork Tool endpoint

The Codex part of
[Prototype the Cogwork Tool endpoint on each Harness](https://github.com/audio-dog/cogwork/issues/1730).
PROTOTYPE: this folder is on a research branch and it is never merged.

## Terms

- **Harness**: an external coding-agent CLI that Cogwork drives. Here it is Codex.
- **Cogwork Tool** (also "Tool"): a function in the daemon that an agent calls.
- **Tool host**: the one module of the daemon that runs each call of a Cogwork Tool.
- **Endpoint**: the MCP server of the daemon at `<origin>/mcp` (`../endpoint/`).
- **thread**: one conversation of Cogwork. Codex keeps its own copy with its own id. This note
  calls that copy the **Codex thread**.
- **turn**: one message of the person and the work of the agent until its reply.
- **Harness process**: one `codex app-server` process. It serves one thread.
- **token**: the secret that the daemon makes for one Harness process. It names the thread.
- **entry**: the MCP server entry `mcp_servers.cogwork` that the adapter writes.
- **record**: one line that the Tool host keeps for each call (`RECORD` in a log).
- **tap**: a small HTTP program of the driver between Codex and the daemon. It logs each MCP
  request (`TAP` in a log).

## How the cases ran

- Codex is `codex-cli 0.178.0`. The model is `gpt-6-luna` with low effort.
- The driver `real-codex.mjs` speaks JSON-RPC with `codex app-server` on stdio. No session of
  `@tanstack/ai-harness` ran.
- A case that runs alone starts its own daemon on port 47732 and stops it at the end.
- The endpoint changed one time in this work. It now sends no `structuredContent` in a result and
  no `outputSchema` in the Tool list. Each log is from a run after that change, but the two logs
  that "The logs" names.
- `out/<case>.log` is the full output of the last run of a case. A `WIRE` line is one JSON-RPC
  message of the app-server.
- The driver has the name `c11` for the image result (PH-24). It is not case 11 of the ticket.

## Labels

- **[R]** ran. The log file follows.
- **[S]** read in source. Codex source: `.repos/codex` at commit `30c23de` (2026-12-01); a path that
  starts with `codex-rs/` is in that repository. This commit is not the tag of 0.178.0.
- **[D]** read in docs. No claim of this note has this label: the Codex docs in `.repos/codex` do not
  describe the keys of the entry.
- **[I]** inference.

## Index

| File                                               | Content                             |
| -------------------------------------------------- | ----------------------------------- |
| [`FINDINGS-reach.md`](FINDINGS-reach.md)           | Cases 1 to 4: reach and identity.   |
| [`FINDINGS-call.md`](FINDINGS-call.md)             | Cases 5 to 8, and the image result. |
| [`FINDINGS-time-edges.md`](FINDINGS-time-edges.md) | Cases 9 to 11: time and the edges.  |

## The table

| Case                         | Result                                                                                                                                                                                                                          | What is missing                                                                                                                                                                                           |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. One entry `cogwork`       | **Works.** One entry in the `config` of `thread/start` and of `thread/resume` gives the agent the Tools.                                                                                                                        | The run with the three Harnesses at the same time. The case `concurrent` ran with Codex only.                                                                                                             |
| 2. The token                 | **Works.** The Tool gets the thread of the token. A revoked token runs no Tool. An entry with no token gives the agent no Tool.                                                                                                 | A revoke during a call that waits did not run.                                                                                                                                                            |
| 3. The Tool list of a thread | **Works.** One thread lists `result` and one does not. Each Codex thread lists `ask-person`.                                                                                                                                    | By default the agent finds a Tool with its tool search, and a search can give no Tool. In the last run one agent found no Tool, and one found 5 of 8. `omit_tools_from: ["deferred"]` removes the search. |
| 4. The address               | **Works.** Two turns in one process use one address. A new process gets a new token and the same address.                                                                                                                       | Codex does not keep the entry with the Codex thread. `thread/resume` must have the entry.                                                                                                                 |
| 5. Wrong input               | **Works.** Codex uses protocol `2025-06-18`. The agent corrects the call in the same turn.                                                                                                                                      | The JSON-RPC error `-32602` did not run: the endpoint answers with a result.                                                                                                                              |
| 6. A Tool failure            | **Works.** The agent receives the reason and the retry time.                                                                                                                                                                    | Nothing.                                                                                                                                                                                                  |
| 7. Annotations               | **Works.** A read-only Tool does not ask. A Tool that is not destructive and not open-world does not ask. `outside-write` asks in each mode. In Full access Codex also asks.                                                    | A refusal of the reviewer agent in Auto did not run. An answer that Codex remembers (`persist`) did not run.                                                                                              |
| 8. The call id               | **Works.** `_meta.callId` is the call id. The Tool host runs a repeated id one time.                                                                                                                                            | Codex sent no repeated id. A scripted client sent the second call.                                                                                                                                        |
| 9. Time                      | **Works with `tool_timeout_sec`.** With no key, Codex ends the call after 300 seconds. With the key, a wait of 330 seconds completes.                                                                                           | A wait longer than 330 seconds did not run.                                                                                                                                                               |
| 10. The daemon stops         | The call fails, the turn continues, and the Harness process lives. After the daemon starts again, the old token does not work. A new Harness process is the way back.                                                           | A daemon that starts again and knows the old token did not run.                                                                                                                                           |
| 11. Exports of `effect/ai`   | Not a Codex case. The list is in [`FINDINGS-time-edges.md`](FINDINGS-time-edges.md), from source.                                                                                                                               | Nothing.                                                                                                                                                                                                  |
| The image result (PH-24)     | **Works, after a change to the endpoint.** The result has one text part and one image part, and the agent names the two colours. Before the change, the result had structured content, and Codex gave the model that JSON only. | Nothing.                                                                                                                                                                                                  |

## Patches

No case needs a patch. The driver changed no file in `node_modules` and no patch file. It uses the
installed `codex` program and the keys of its configuration only.

The adapter must do these things. They are settings, not patches.

1. Write the entry with `http_headers`, and not with `bearer_token_env_var` (case 1).
2. Write the entry in each `thread/start` and each `thread/resume` (case 4).
3. Set `tool_timeout_sec` to a large value (case 9).
4. Answer `mcpServer/elicitation/request`. In Full access the adapter accepts with no person, or the
   entry has `default_tools_approval_mode: "approve"` (case 7).
5. Set `omit_tools_from: ["deferred"]` in the entry, so that each Tool is in the first tool list
   of the model (case 3). **[I]** The cost is one tool definition for each Tool in each request of
   the model.

The driver sends `capabilities: { experimentalApi: true }` in `initialize`. It needs this for
`experimentalRawEvents`, which shows what the model receives. No run was made without it. **[I]**

## For the owner of the Harness process: the life of the token

The runs agree with PO-50: make the token when the process starts, and revoke it when the process ends.

- **The token must exist before `thread/start` and before `thread/resume`.** Codex connects to the
  endpoint when it loads the Codex thread, before a turn starts: after `thread/resume` in a new
  process, the server `cogwork` was `ready` in 7 milliseconds. **[R]** `out/c4.log`. The requests
  are `initialize`, then `tools/list`. **[R]** `out/c1-tap.log`
- **An entry with no valid token gives a thread with no Tool.** Codex tried `initialize` two
  times, got the HTTP status 401, and reported `"status":"failed"` with the error
  ``The cogwork MCP server is not logged in. Run `codex mcp login cogwork`.`` The agent replied
  `NO TOOL`. **[R]** `out/c2-no-token.log`
- **The token goes to Codex in memory only, if the entry uses `http_headers`.** It is in the
  `thread/start` line on the stdin of the app-server. No file under `~/.codex` that changed in the
  run had the token. **[R]** `out/c1.log`, `out/c4.log`
- **Do not use `bearer_token_env_var`.** The token is then in the environment of the process. A
  shell command of the agent read it, and Codex wrote it to a file in `~/.codex/shell_snapshots/`
  while the process lived. **[R]** `out/c1-env.log`
- **An adapter that logs the wire must remove the token** from the `thread/start` and
  `thread/resume` lines. **[R]** each log has `Bearer (token, not logged)`.
- **A revoke stops the Tools of that process at once, and the process cannot get them back.** Each
  later call gives the agent `Authentication required`. Codex still reports the server as
  `connected`, with its old Tool list. No run tried to give a live Codex thread a new token.
  **[R]** `out/c2.log`
- **Revoke after the process ends.** At its end, Codex sends `DELETE /mcp`. With a revoked token it
  gets 401 and writes one error line on stderr. The process still ends with code 0. **[R]** `out/c2.log`
- **A new process gets a new token and the same address.** The token of the old process then gives
  the HTTP status 401. **[R]** `out/c4.log`
- **After the daemon starts again, each old token is unknown.** The Harness process does not
  connect again. The owner must end the process and start a new one with a new token. **[R]**
  `out/c10b.log`
- **A revoke during a call that waits did not run.** The endpoint checks the token when a request
  starts (`../endpoint/mcp-endpoint.ts:40-50`). **[S]** Thus a call that waits is not stopped by a
  revoke. **[I]**

## Changes that the endpoint needs

1. **Made: a result has no `structuredContent`, and the Tool list has no `outputSchema`.** A
   result is one text part, which is the JSON of the value or of the Tool failure, and one image
   part for each image (`../endpoint/mcp-endpoint.ts:63-86`). **[S]**
   - Before the change, Codex gave the model the structured content only, and the image did not
     reach the agent. **[R]** `out/c11-structured-content.log`,
     `out/c11-tap-no-structured-content.log`. **[S]** `codex-rs/protocol/src/models.rs:2488-2523`
   - After the change, each case ran one time. The agent sees the image. **[R]** `out/c11.log`
   - What is different for Codex after the change: the `function_call_output` of each call is a
     list of `input_text` parts, and not one text. The content is the same JSON. The agent corrected
     wrong input and reported a Tool failure as before. **[R]** `out/c5.log`, `out/c6.log`
   - Codex showed no error for a Tool with no `outputSchema`. **[R]** `out/c1.log`
2. **Open: the probe Tool `ask-person` must remove its question when its call ends with no
   answer.** After Codex ended the call at its limit, the question stayed in the daemon, and a late
   answer got `{"answered":true}`. **[R]** `out/c9b.log`. This is a fact for the Tool that waits for
   a person (PO-60), more than for the endpoint.
3. No other change. Codex accepts the status 405 for `GET /mcp` and for `DELETE /mcp`. **[R]**
   `out/c1-tap.log`

## What I could not verify

- The three Harnesses against one daemon at the same time. In `out/concurrent.log`, the other
  callers of the daemon were two Codex processes (the cases `c9b` and `c9c`).
- A repeated call id that Codex sends itself. In each run, each call of Codex had a new id.
- The behaviour of Codex 0.178.0 against its exact source. Each **[S]** is from commit `30c23de`.
- A session of `@tanstack/ai-harness`. The driver is its own small adapter.
- A revoke during a call that waits, a wait longer than 330 seconds, and the JSON-RPC error
  `-32602` for wrong input. No case has them.
- A daemon that starts again and knows the old token. The probe daemon keeps tokens in memory.
- "Code Mode" of Codex. t3code gives a Tool that waits a second entry with
  `omit_tools_from: ["code_mode", "deferred"]`, because in Code Mode a call that waits is a nested
  call (`.repos/t3code/apps/server/src/orchestration-v2/Adapters/CodexAdapterV2.ts:1825-1835`).
  **[S]** In these runs each call was a plain tool call of the model. **[R]** `out/c9c.log`

## The logs

| Log                                         | Content                                                                                                           |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `c1`, `c1-tap`, `c1-direct`, `c1-env`       | The entry; the same through the tap; with `omit_tools_from`; with `bearer_token_env_var`.                         |
| `c2`, `c2-no-token`                         | The thread of the token, and a revoked token; an entry with no token.                                             |
| `c3`, `c3-direct`                           | The Tool list of two threads; the same with `omit_tools_from`.                                                    |
| `c4`                                        | Two turns, then `thread/resume` in a new process.                                                                 |
| `c5`, `c6`, `c8`                            | Wrong input; a Tool failure; the call id.                                                                         |
| `c7`, `c7-decline`, `c7-plan`, `c7-approve` | Each Permission mode; the person declines; plan mode; `default_tools_approval_mode`.                              |
| `c9a`, `c9a-default`, `c9b`, `c9c`, `c9d`   | 10 seconds with the key and with no key; 300 seconds with no key; 330 seconds with the key; a limit of 5 seconds. |
| `c10a`, `c10b`                              | The daemon stops during a call, and between two turns.                                                            |
| `c11`                                       | The image result.                                                                                                 |
| `concurrent`                                | One turn with three calls against a daemon that the driver did not start.                                         |
| `c11-structured-content`                    | **Before the endpoint change.** The image result with structured content: the agent got no image.                 |
| `c11-tap-no-structured-content`             | **Before the endpoint change.** The same, but the tap removed the structured content: the agent got the image.    |

- Each log but the last two is from one run of `run-all.mjs` after the endpoint change (2026-12-17,
  14:02 to 14:09). Each case passed, but `c3`.
- `c3` failed two checks in that run: no agent named a Tool, because each tool search gave no Tool.
  The checks on the names are now in `c3-direct` only. `out/c3.log` is from the run after that.
- `c9b` and `c9c` ran one more time. In the first run, their `RECORD` lines also had the records
  of the case `concurrent`, which used the same daemon and the same process name. The driver now
  selects the records by thread also.
- The last two logs are from a driver and an endpoint that are no more. No current case writes
  them.

Run a case with `../../../../node_modules/.bin/node real-codex.mjs <case>`, and each case with
`run-all.mjs`.
