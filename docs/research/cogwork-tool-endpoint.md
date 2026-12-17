# The Cogwork Tool endpoint on each Harness

The result note of
[Prototype the Cogwork Tool endpoint on each Harness](https://github.com/audio-dog/cogwork/issues/1730).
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
- An **agent call** is a Tool call that the model makes in a turn. A **host call** is a call that a
  driver makes through the MCP client of the Harness, with no model.
- The **Cursor program** is the small program that the Cursor adapter starts. It loads
  `@cursor/sdk`. A **custom tool** is a callback that the program gives to the SDK (`customTools`).

Labels: **[R]** ran, **[S]** read in source, **[D]** read in docs, **[I]** inference. Each row is
for the shared layer (**S**): the chat and the AFK system get the same result.

## The answer

**Yes for Codex, on the real Harness. For Claude Code, the connection is proven and the agent is
not. For Cursor, yes, but with a custom tool in the Cursor program and not with an MCP server
entry.**

One MCP endpoint on `effect/ai`, in one process, gave each Harness process the Cogwork Tools of its
thread. The token of a request told the Tool host which thread calls. The Tool host dropped a
second call with the same call id. No case needs a patch to a package.

Two things changed in the design while the cases ran:

1. **A result is text and images only** (TE-01). With `structuredContent`, `@cursor/sdk` hid each
   Tool failure and Codex gave the agent no image.
2. **On Cursor, a Cogwork Tool is a custom tool in each mode** (TE-02). The `mcpServers` entry of
   `@cursor/sdk` has no call id and a limit of 120 seconds that no setting changes.

## What ran, and what did not

Two account limits stopped a part of the work. Read each result with this table.

| Harness     | What ran                                                                                                                                  | What did not run, and why                                                                                                                                                                                         |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Codex       | Each case, with agent calls, against the final endpoint: 25 driver cases passed.                                                          | Nothing of the ticket. The list of small gaps is in the Codex findings.                                                                                                                                           |
| Claude Code | Each case with **host calls**, against the final endpoint: 12 driver cases passed. The MCP client of Claude Code made each call.          | **Each agent call.** The sign-in of this machine is at its spend limit and refuses each model turn. The driver loads no settings of the person, and a second way to the model needs the permission of the person. |
| Cursor      | Most cases, with agent calls, on the two routes, **against the endpoint before change TE-01**: 32 logs.                                   | Each run against the final endpoint, the daemon stop between two turns, and the run of the three Harnesses together: the account reached the monthly usage limit of its organization.                             |
| No Harness  | 18 checks with a scripted MCP client against the final endpoint: the token, the Tool list, each protocol version, the call id, the image. | —                                                                                                                                                                                                                 |

[Run the cases of the Cogwork Tool endpoint that the account limits stopped](https://github.com/audio-dog/cogwork/issues/1759)
is the ticket for those runs.

## Results

| ID    | Result                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| TE-01 | **A result has one text part and one image part for each image. It has no `structuredContent`, and the Tool list has no `outputSchema`.** The text is the JSON of the value or of the Tool failure. With structured content, the MCP client of `@cursor/sdk` checked a Tool failure against the output schema and replaced it with its own error [R], and Codex gave the model the structured content only, so an image was lost [R]. |
| TE-02 | **On Cursor, each Cogwork Tool is a custom tool in the Cursor program, in each Permission mode.** The callback sends the call to the adapter, and the adapter calls the Tool host. This path has a call id, it waited 330 seconds, the program holds no token, and it ran with the sandbox of the SDK on [R, before TE-01]. It did not run with the sandbox of the SDK off [I].                                                       |
| TE-10 | **One endpoint served a Claude Code process and a Codex process at the same time.** Each call got the thread of its own token, and the two calls of 10 seconds were open together for 5.9 seconds [R, `all/out/together.log`; Claude Code with host calls]. The Cursor part of this run did not run.                                                                                                                                  |
| TE-11 | **Each handler gets the thread of the caller as an Effect service** (`CallingThread`). A request with no token, an unknown token or a revoked token gets the HTTP status 401 before MCP sees it, and the Tool does not run [R, scripted, and on each Harness].                                                                                                                                                                        |
| TE-12 | **The Tool list differs for each thread.** One thread lists `result` and one does not; a Codex thread and a Cursor thread list `ask-person`, and a Claude thread does not [R]. A call of a Tool that the thread does not list gets a Tool failure and does not run [R, scripted].                                                                                                                                                     |
| TE-13 | **A Codex agent does not see the Tools by default.** Codex puts the tools of an MCP server behind its tool search, and a search gave 0, 4 or 5 of 8 Tools. With `omit_tools_from: ["deferred"]` in the entry, each Tool is in the first tool list of the model [R].                                                                                                                                                                   |
| TE-14 | **The address stays, and no Harness keeps the entry.** Two turns in one process used one address. A new process got a new token and the same address: Codex `thread/resume`, Claude Code `resume`, Cursor `Agent.resume` [R; Claude Code with host calls]. The adapter must write the entry at each start.                                                                                                                            |
| TE-15 | **Protocol versions:** Claude Code `2025-11-25`, Codex `2025-06-18`, `@cursor/sdk` `2025-11-25` [R]. Wrong input is a result with `isError: true` on each version from `2024-11-05`, because the Tool host checks the input, not `effect/ai` [R, scripted]. The JSON-RPC error `-32602` of the ticket does not apply.                                                                                                                 |
| TE-16 | **The agent corrects wrong input in the same turn, and it reads the reason and the retry time of a Tool failure** [R, Codex against the final endpoint; R, the custom tool of Cursor, before TE-01]. On Claude Code, the MCP client got the same result [R, host call]; what the agent does did not run.                                                                                                                              |
| TE-17 | **Codex asks by the annotations, as the ticket says.** A read-only Tool does not ask. A Tool that is not destructive and not open-world does not ask. A destructive, open-world Tool asks in Supervised, in Auto-accept edits and in Full access; in Auto the reviewer agent of Codex answers [R]. `default_tools_approval_mode: "approve"` in the entry also stops the request in Full access [R].                                   |
| TE-18 | **On Claude Code, the allow rule `mcp__cogwork` stops the request in the four Permission modes** [R, host calls with `check_permissions`]. With no rule, Claude Code asks for a read-only Tool also. **In plan mode, Claude Code refuses each Tool with `readOnlyHint: false`,** and no rule, policy or hook changes that [R, host calls].                                                                                            |
| TE-19 | **Cursor asks nobody about a custom tool.** The Permission mode check of the Tool host is the only guard for a Cogwork Tool on Cursor [S]. With an `mcpServers` entry and the sandbox of the SDK on, the SDK refused each call [R]; with Auto-review on, or with an `onToolApproval` handler, the calls ran [R].                                                                                                                      |
| TE-20 | **The call id:** Codex sends `_meta.callId`, and it is the id of the tool call of the model [R, agent call]. Claude Code sends `_meta["claudecode/toolUseId"]` [R, host call only]. `@cursor/sdk` sends only `progressToken` on an `mcpServers` call [R], and a custom tool gets `toolCallId` [R]. A second call with the same id got the first result, and the Tool ran one time [R, the second call was scripted].                  |
| TE-21 | **No Harness sent one call id two times.** After a time limit, the next call of the Codex agent had a new id [R]. Thus the drop of a repeated id does not stop the usual duplicate. The time key of TE-22 does.                                                                                                                                                                                                                       |
| TE-22 | **Each Harness ends a long call, and each limit has its own key.** Claude Code: 60 seconds with no `timeout` key in the entry, and 330 seconds ran with `timeout: 600000` [R, host calls]. Codex: 300 seconds with no key, and 330 seconds ran with `tool_timeout_sec` [R]. Cursor with an `mcpServers` entry: 120 seconds with no progress notice, and no key [R]; a custom tool waited 330 seconds [R].                             |
| TE-23 | **When a Harness ends a call, the endpoint interrupts the handler.** The Harness closes the request and sends `notifications/cancelled` [R, Codex and Claude Code]. The Tool host then forgets the call id. A Tool that must not stop in the middle needs its own guard, and a Tool that waits for a person must remove its question [R: the question of the probe stayed].                                                           |
| TE-24 | **The daemon stops during a call:** the call fails in less than 1 second, the turn continues, and the Harness process lives [R, Codex; R, Claude Code host call; R, Cursor]. **After the daemon starts again, each old token is unknown.** Codex does not connect again; a new process with `thread/resume` is the way back [R]. A live Claude Code process connects again with `setMcpServers` and a new token [R, host call].       |
| TE-25 | **An image reaches the agent** (PH-24): the Codex agent named the two colours [R, final endpoint], the Cursor agent named them on the two routes [R, before TE-01], and Claude Code made an image part for the model [R, host call].                                                                                                                                                                                                  |
| TE-26 | **The adapter file names 10 exports of `effect/ai` in 11 lines,** from three modules. It uses no export of `Tool.ts` or `Toolkit.ts` [S].                                                                                                                                                                                                                                                                                             |
| TE-27 | **No case needs a patch,** and no run used `@tanstack/ai-sandbox` or a session of `@tanstack/ai-harness` [R].                                                                                                                                                                                                                                                                                                                         |

## The parts of this note

| Part                                                                      | Content                                                                                               |
| ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| [The endpoint and each adapter](./cogwork-tool-endpoint-adapters.md)      | The files of the endpoint, the exports of `effect/ai`, the entry of each Harness, the life of a token |
| [What changes in each decision](./cogwork-tool-endpoint-decisions.md)     | TE-01 and TE-02 with their reasons, and each decision of an earlier ticket that changes               |
| [The cases for the Harness test set](./cogwork-tool-endpoint-test-set.md) | The cases CT-01 to CT-62, and what ran on each Harness                                                |

One table for each Harness, with the case, the result and what is missing, is in the findings of
its driver:

| Harness     | Findings                                                                  | Output of each case                        |
| ----------- | ------------------------------------------------------------------------- | ------------------------------------------ |
| Claude Code | [`claude/FINDINGS.md`](./cogwork-tool-endpoint-probes/claude/FINDINGS.md) | `cogwork-tool-endpoint-probes/claude/out/` |
| Codex       | [`codex/FINDINGS.md`](./cogwork-tool-endpoint-probes/codex/FINDINGS.md)   | `cogwork-tool-endpoint-probes/codex/out/`  |
| Cursor      | [`cursor/FINDINGS.md`](./cogwork-tool-endpoint-probes/cursor/FINDINGS.md) | `cogwork-tool-endpoint-probes/cursor/out/` |

## Not verified

- **Claude Code: each agent call.** What the agent receives for wrong input and for a Tool failure,
  the corrected call in the same turn, the `_meta` of an agent call, the approval request for an
  agent call in each mode and in plan mode, the time limit of an agent call, the move of a long call
  to the background, and what the agent does when the daemon stops. The driver code for these parts
  did not run one time.
- **Claude Code: if the agent sees each Tool.** The docs have a key `alwaysLoad` for the entry
  [D]. The Tool list of the MCP client was correct [R].
- **Cursor: each case against the final endpoint.** A Tool list with no `outputSchema` did not run
  on Cursor. The source of the SDK makes a check only when a Tool has an output schema [S].
- **Cursor: a custom tool with the sandbox of the SDK off** (Full access), `Agent.resume` with
  custom tools, and the daemon stop with custom tools.
- **Cursor: the daemon stops between two turns,** and the turns after the daemon starts again.
- **The three Harnesses at the same time.** Two ran together (TE-10).
- **A Harness that sends one call id two times.** No run showed it.
- **A wait longer than 330 seconds,** and a revoke of the token during a call that waits.
- **Each [S] for Codex** is from the vendored source at commit `30c23de`, which is not the tag of
  0.178.0. Each [S] for Claude Code 2.1.351 is weak: the program is compiled.
