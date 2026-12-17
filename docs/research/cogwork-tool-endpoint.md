# The Cogwork Tool endpoint on each Harness

The result note of
[Prototype the Cogwork Tool endpoint on each Harness](https://github.com/audio-dog/cogwork/issues/1730)
and of
[Run the cases of the Cogwork Tool endpoint that the account limits stopped](https://github.com/audio-dog/cogwork/issues/1759).
The runs are from 2026-12-17. The code is PROTOTYPE code in
[`cogwork-tool-endpoint-probes/`](./cogwork-tool-endpoint-probes/README.md), on the branch
`research/cogwork-tool-endpoint`. It is never merged.

Versions: Effect 4.2.1, Claude Code 2.1.351 with the Claude Agent SDK 0.3.347, `codex-cli` 0.178.0,
`@cursor/sdk` 1.6.0, Node.js 26.13.

## Terms

- A **Harness** is an external coding-agent CLI that Cogwork drives: Claude Code, Codex, or Cursor.
- A **Cogwork Tool** is a function in the daemon that an agent calls.
- The **Tool host** is the one module that runs each call of a Cogwork Tool (ADR 0058).
- The **endpoint** is the MCP server of the daemon. MCP is the protocol that each Harness uses to
  call a tool of a different program.
- A **Harness process** is one process of a Harness. It serves one thread, and it lives longer than
  one turn (ADR 0061).
- The **entry** is the MCP server entry with the name `cogwork` that a Harness adapter writes for
  its Harness process.
- The **token** is a secret that the daemon makes for one Harness process. It names the thread.
- An **agent call** is a Tool call that the model makes in a turn.
- The **Cursor program** is the small program that the Cursor adapter starts. It loads
  `@cursor/sdk`. A **custom tool** is a callback that the program gives to the SDK (`customTools`).

Labels: **[R]** ran, **[S]** read in source, **[D]** read in docs, **[I]** inference. Each [R] is
an agent call against the final endpoint, but where the row says a different thing. Each row is for
the shared layer (**S**): the chat and the AFK system get the same result.

## The answer

**Yes, on each Harness, with agent calls and with no patch.** One MCP endpoint on `effect/ai`, in
one process, gave each Harness process the Cogwork Tools of its thread. The token of a request told
the Tool host which thread calls. The Tool host dropped a second call with the same call id. A
Claude Code process, a Codex process and a Cursor program used the one endpoint at the same time.

Three things changed in the design while the cases ran:

1. **A result is text and images only** (TE-01). With `structuredContent`, `@cursor/sdk` hid each
   Tool failure and Codex gave the agent no image.
2. **On Cursor, a Cogwork Tool is a custom tool in each Permission mode** (TE-02). The `mcpServers`
   entry of `@cursor/sdk` has no call id and a limit of 120 seconds that no key changes.
3. **A number input is a finite number in the schema** (TE-03). With the string form of
   `Schema.Number`, the Claude Code agent sent each number as a string.

## What ran

| Harness     | What ran                                                                                                                                                                                                                                            |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Codex       | Each case: 25 driver cases passed.                                                                                                                                                                                                                  |
| Claude Code | Each case: 12 driver cases passed. The sign-in of the machine was at its spend limit, so the driver reached the model through the gateway of the settings file of the person, with the permission of the person. The driver gives no other setting. |
| Cursor      | Each case, with an `mcpServers` entry and with custom tools: 36 driver cases passed. The account was at a usage limit for a part of the day; each log is from a run after it.                                                                       |
| The three   | One daemon, three Harness processes, one turn each with three calls. The three calls of 10 seconds were open together for 7.2 seconds (`all/out/together.log`, Cursor with custom tools; `together-cursor-mcp-entry.log`, Cursor with the entry).   |
| No Harness  | 19 checks with a scripted MCP client: the token, the Tool list, each protocol version, the call id, the image, a number input.                                                                                                                      |

The first runs of Claude Code were host calls: calls that a driver makes through the MCP client of
Claude Code, with no model. The findings of the Claude driver say where an agent call was
different.

## Results

| ID    | Result                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| TE-01 | **A result has one text part and one image part for each image. It has no `structuredContent`, and the Tool list has no `outputSchema`.** The text is the JSON of the value or of the Tool failure. With structured content, the MCP client of `@cursor/sdk` replaced a Tool failure with its own schema error, and Codex gave the model the structured content only, so an image was lost [R, the logs before the change]. After the change, the two cases passed [R]. |
| TE-02 | **On Cursor, each Cogwork Tool is a custom tool in the Cursor program, in each Permission mode.** The callback sends the call to the adapter, and the adapter calls the Tool host. This path has a call id, it waited 330 seconds, and the program holds no token. It ran with the sandbox of the SDK on and off, with `Agent.resume`, and through a stop of the daemon [R].                                                                                            |
| TE-03 | **A number input of a Cogwork Tool is a finite number in its schema.** The JSON Schema of `Schema.Number` has a string form for `Infinity` and `NaN`. With it, the Claude Code agent sent `{"seconds":"10"}` in 10 of 10 calls, and the Tool host refused the input. With `Schema.Finite`, 18 of 18 calls had a number [R]. Codex and Cursor sent a number with the two schemas [R].                                                                                    |
| TE-10 | **One endpoint served the three Harnesses at the same time.** Each call got the thread of its own token [R, `all/out/together.log`].                                                                                                                                                                                                                                                                                                                                    |
| TE-11 | **Each handler gets the thread of the caller as an Effect service** (`CallingThread`). A request with no token, an unknown token or a revoked token gets the HTTP status 401 before MCP sees it, and the Tool does not run [R, scripted, and on each Harness].                                                                                                                                                                                                          |
| TE-12 | **The Tool list differs for each thread.** One thread lists `result` and one does not; a Codex thread and a Cursor thread list `ask-person`, and a Claude thread does not [R]. A call of a Tool that the thread does not list gets a Tool failure and does not run [R, scripted].                                                                                                                                                                                       |
| TE-13 | **Tool search.** A Codex agent does not see the Tools by default: a search gave 0, 4 or 5 of 8 Tools. With `omit_tools_from: ["deferred"]` in the entry, each Tool is in the first tool list of the model [R]. A Claude Code agent finds each Tool: it calls `ToolSearch` one time before its first call of a Tool, in about 1 second. `alwaysLoad: true` removes that step and is not necessary [R].                                                                   |
| TE-14 | **The address stays, and no Harness keeps the entry.** Two turns in one process used one address. A new process got a new token and the same address, and the agent knew its first turn: Codex `thread/resume`, Claude Code `resume`, Cursor `Agent.resume` [R]. The adapter must write the entry, or give the custom tools, at each start and each resume.                                                                                                             |
| TE-15 | **Protocol versions:** Claude Code `2025-11-25`, Codex `2025-06-18`, `@cursor/sdk` `2025-11-25` [R]. Wrong input is a result with `isError: true` on each version from `2024-11-05`, because the Tool host checks the input, not `effect/ai` [R, scripted]. No Harness checks the input before it sends the call [R]. The JSON-RPC error `-32602` of the ticket does not apply.                                                                                         |
| TE-16 | **Each agent corrects wrong input in the same turn, and reads the reason and the retry time of a Tool failure** [R, each Harness]. When the prompt gave no sign of the correct value, the Claude Code agent asked the person in 1 of 2 runs [R].                                                                                                                                                                                                                        |
| TE-17 | **Codex asks by the annotations, as the ticket says.** A read-only Tool does not ask. A Tool that is not destructive and not open-world does not ask. A destructive, open-world Tool asks in Supervised, in Auto-accept edits and in Full access; in Auto the reviewer agent of Codex answers [R]. `default_tools_approval_mode: "approve"` in the entry also stops the request in Full access [R]. Plan mode of Codex stops no Cogwork Tool [R].                       |
| TE-18 | **On Claude Code, the allow rule `mcp__cogwork` stops the request in the four Permission modes** [R]. With no rule, Supervised and Auto-accept edits ask for each Tool, a read-only Tool also [R]. **In plan mode, a Tool with `readOnlyHint: false` gives an approval request,** and no rule, policy or hook stops it; a read-only Tool runs [R].                                                                                                                      |
| TE-19 | **Cursor asks nobody about a custom tool, in each mode.** A handler that rejects each request got no request, and a destructive Tool ran [R]. The Permission mode check of the Tool host is the only guard for a Cogwork Tool on Cursor.                                                                                                                                                                                                                                |
| TE-20 | **The call id:** Codex sends `_meta.callId`, and Claude Code sends `_meta["claudecode/toolUseId"]`. Each is the id of the tool call of the model [R]. A custom tool of Cursor gets `toolCallId` [R]; an `mcpServers` call of `@cursor/sdk` has `progressToken` only [R]. A second call with the same id got the first result, and the Tool ran one time [R, the second call was scripted].                                                                              |
| TE-21 | **No Harness sent one call id two times.** After a time limit, the next call of the Claude Code agent and of the Codex agent had a new id [R]. Thus the drop of a repeated id does not stop the usual duplicate. The time key of TE-22 does.                                                                                                                                                                                                                            |
| TE-22 | **Each Harness ends a long call, and each limit has its own key.** Claude Code: 60 seconds with no `timeout` key in the entry; 330 seconds ran in the turn with `timeout: 600000`, with no move to the background [R]. Codex: 300 seconds with no key; 330 seconds ran with `tool_timeout_sec` [R]. Cursor with an `mcpServers` entry: 120 seconds with no progress notice, and no key [R]; a custom tool waited 330 seconds [R].                                       |
| TE-23 | **When a Harness ends a call, the endpoint interrupts the handler** [R, each Harness]. The Tool host then forgets the call id. A Tool that must not stop in the middle needs its own guard, and a Tool that waits for a person must remove its question [R: the question of the probe stayed].                                                                                                                                                                          |
| TE-24 | **The daemon stops during a call:** the call fails in less than 1 second, the agent tells the person, and the Harness process lives [R, each Harness]. **After the daemon starts again, each old token is unknown.** Codex does not connect again: a new process with `thread/resume` is the way back [R]. A live Claude Code process works again after `setMcpServers` with a new token [R]. The Cursor program works again when its adapter has a new token [R].      |
| TE-25 | **An image reaches the agent** (PH-24): each agent named the two colours of the image [R, each Harness; Cursor with the entry and with a custom tool]. A custom tool gives `thread-read` below Full access (PH-92) [R].                                                                                                                                                                                                                                                 |
| TE-26 | **The adapter file names 10 exports of `effect/ai` in 11 lines,** from three modules. It uses no export of `Tool.ts` or `Toolkit.ts` [S].                                                                                                                                                                                                                                                                                                                               |
| TE-27 | **No case needs a patch,** and no run used `@tanstack/ai-sandbox` or a session of `@tanstack/ai-harness` [R].                                                                                                                                                                                                                                                                                                                                                           |

## The parts of this note

| Part                                                                      | Content                                                                                               |
| ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| [The endpoint and each adapter](./cogwork-tool-endpoint-adapters.md)      | The files of the endpoint, the exports of `effect/ai`, the entry of each Harness, the life of a token |
| [What changes in each decision](./cogwork-tool-endpoint-decisions.md)     | TE-01, TE-02 and TE-03 with their reasons, and each decision of an earlier ticket that changes        |
| [The cases for the Harness test set](./cogwork-tool-endpoint-test-set.md) | The cases CT-01 to CT-62, and what ran on each Harness                                                |

One table for each Harness, with the case, the result and what is missing, is in the findings of
its driver:

| Harness     | Findings                                                                  | Output of each case                        |
| ----------- | ------------------------------------------------------------------------- | ------------------------------------------ |
| Claude Code | [`claude/FINDINGS.md`](./cogwork-tool-endpoint-probes/claude/FINDINGS.md) | `cogwork-tool-endpoint-probes/claude/out/` |
| Codex       | [`codex/FINDINGS.md`](./cogwork-tool-endpoint-probes/codex/FINDINGS.md)   | `cogwork-tool-endpoint-probes/codex/out/`  |
| Cursor      | [`cursor/FINDINGS.md`](./cogwork-tool-endpoint-probes/cursor/FINDINGS.md) | `cogwork-tool-endpoint-probes/cursor/out/` |

## Not verified

- **The Tool host in the process of the Cursor adapter.** The probe has no Tool host in the driver,
  so each custom tool call went to the endpoint over HTTP with a token. In the daemon, the adapter
  calls the Tool host with no HTTP [I].
- **A Harness that sends one call id two times.** No run showed it. A scripted client sent each
  repeated id.
- **A wait longer than 330 seconds,** and a revoke of the token during a call that waits.
- **Claude Code in the mode Auto with no allow rule:** one run. The adapter writes the rule, so the
  build does not depend on it.
- **If Claude Code writes the header of the entry to a file of its session.**
- **Each [S] for Codex** is from the vendored source at commit `30c23de`, which is not the tag of
  0.178.0. Each [S] for Claude Code 2.1.351 is weak: the program is compiled.
- **The model.** Each Claude Code run used `haiku` through a gateway, each Codex run `gpt-6-luna`
  with low effort, and each Cursor run the model `default`. A different model can call a Tool in a
  different way; TE-03 is an example.
