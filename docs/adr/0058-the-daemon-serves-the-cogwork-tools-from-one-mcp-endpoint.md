# 0058 — The daemon serves the Cogwork Tools from one MCP endpoint

- **Status:** accepted
- **Date:** 2026-12-14
- **Decided in:** [#1527](https://github.com/audio-dog/cogwork/issues/1527), with the maintainer. The
  resolution comment on that ticket has the table of decisions (TO-12, TO-20 to TO-70) and each
  fact with its source.
- **Builds on:** ADRs
  [0048](./0048-the-chat-is-the-main-interface-and-the-engine-gives-the-agent-tools.md),
  [0054](./0054-an-mcp-server-gives-all-its-tools-and-a-cogwork-tool-keeps-the-permission-mode.md)
  and [0057](./0057-an-agent-uses-a-general-tool-first-and-output-actions-go.md).
- **Amends:** ADR [0038](./0038-a-subagent-runs-as-a-tanstack-agent-that-an-engine-tool-starts.md):
  the MCP tool bridge of TanStack AI carries no Cogwork Tool.
- **Amended by:** ADR [0061](./0061-the-harness-interaction-module-owns-the-harness-process-of-a-thread.md)
  (2026-12-15). The Harness interaction module owns the Harness process: it makes the token when
  the process starts and revokes it when the process ends.
- **Verified:** 2026-12-17 — the endpoint ran against Claude Code, Codex and Cursor with agent
  calls, in [#1730](https://github.com/audio-dog/cogwork/issues/1730) and
  [#1759](https://github.com/audio-dog/cogwork/issues/1759).
- **Amended by:** ADR
  [0071](./0071-cogwork-gives-a-harness-four-things-and-reads-no-agent-file-of-the-person.md)
  (2026-12-16). The Tool gate goes, so the `cogwork` entry is the only Engine-owned MCP endpoint
  that a Harness gets. The provider runner goes now, and the converter from a Cogwork Tool to a
  TanStack tool comes with the owned runtime.
- **Amended:** 2026-12-17 — a result is text and images only, a Cogwork Tool on Cursor is a custom
  tool, and a number input is a finite number, see
  [Amendment](#amendment-2026-12-17--what-the-runs-on-each-harness-change).

## Context

Claude Code, Codex and Cursor are separate programs. A Cogwork Tool is a function in the daemon.
The agent needs a wire to call it, and each of the three programs speaks MCP.

On `main` the wire is the MCP tool bridge of `@tanstack/ai-sandbox`: a small MCP server that starts
for one `chat()` call and stops after it. Read in source at 1.7.2:

- It calls `tool.execute()` with the input as it arrives. It does no input check, it sends no
  annotations, and it does not read the call id.
- A Tool with `needsApproval` makes the run fail at the start.
- Its address changes for each `chat()` call. Codex sets its MCP servers when the process loads a
  thread, so a Codex process that lives longer than one turn cannot follow it.
- The Engine tools on `main` run an Effect in two different ways and report a failure in two
  different ways.

The facts about a second call:

- Claude Code sends `_meta["claudecode/toolUseId"]` (read in the binary of 2.1.337). Codex sends
  `_meta.callId` (read in source at `30c23de`). `@cursor/sdk` 1.5.5 sends no id (read in the
  bundle). The MCP specification of 2025-11-25 has no idempotency key and no retry rule (read in
  docs).
- A call id does not stop the usual duplicate. After the 300-second limit, the Claude agent ran the
  command again as a new call, with a new id (ran, in the Claude prototype).

The prior art is t3code (read in source at `61ee644f`). It has one MCP server in its server
process, built on `effect/ai`. Each thread gets a token, and each CLI gets the address and the
token in its MCP configuration. This is a **borrow**. MCP itself is a **standard**.

## Decision

### A Cogwork Tool is an Effect value

A Tool has a name, a description, an input schema and a result schema in Effect Schema, its
annotations, the Permission mode that it needs, and a handler. The handler is an Effect that asks
for the services of the Engine by type. TanStack AI stays the machinery for chat, the Harness
adapters, the session, persistence and the client.

### One module runs each call

The **Tool host** does the same steps for each call: it finds the thread from the token, applies the
Permission mode check of the Tool (ADR 0054), checks the input, runs the handler, and returns a
result or a **Tool failure**. A test calls a Tool through the Tool host, as a Harness does.

### One endpoint in the daemon

- The daemon serves each Cogwork Tool from one MCP endpoint on `effect/ai`, over HTTP on the
  loopback address. One file holds the code that names `effect/ai`.
- Each Harness process of a thread gets one token. The token is in memory only, and it tells the
  Tool host which thread calls.
- Each Harness adapter writes one MCP server entry with the name `cogwork`: the address and the
  token. **The engine assembles; the runner renders.**
- The Tool list of a thread is fixed when its Harness process starts. `result` is only in a thread
  that owes a result, and the question Tool is only on Codex and Cursor.
- Each Tool says truly if it only reads, if it can destroy, and if it reaches an outside system.
  Codex uses these annotations to decide if a call asks the person (ADR 0054).

### A second call

- A Tool that writes sets a state and reads the authority first (ADR 0057). A second call finds the
  state and changes nothing.
- The Tools that start a thread or send a message are not safe to repeat. The Tool host drops a
  second call with the same call id and returns the first result. On Cursor, which sends no id, a
  repeated start can make a second thread. The person sees it and can stop it.

### A Tool failure is data

A failure has a reason from a closed set, the cause, the state that the Tool reached, and a retry
time when the provider gives one. It goes to the agent as a result with `isError`, with the same
content as text and as structured content. Wrong input is such a failure, with the path of each
issue. **Report a normal failure as data.**

### No call stays open to wait for a thread

A Tool call that stays open meets the time limit of the Harness for a tool call (ADR 0053). A child
thread holds its parent, and its end starts a wake turn in the parent with the result. The question
of a child reaches its parent in the same way. Only a Tool that waits for a person stays open: the
question Tool, the secret request, and the push that asks about local Git hooks (ADR 0054).

## Considered options

- **`createMCPServer` of `@tanstack/ai-mcp`.** Not taken. It keeps one vendor, and one Tool
  definition also works in `chat({ tools })`. But its Tool list is fixed when the server starts,
  each handler is a promise that wraps an Effect, it never ran in Cogwork, and t3code gives no code
  to copy (read in source at 1.4.1). It is the first other path if #1730 fails.
- **Patch the tool bridge.** Rejected. It is a third patch, and the address still changes for each
  call.
- **The native path of each Harness:** the in-process server of the Claude Agent SDK, the dynamic
  tools of `codex app-server`, and `customTools` of `@cursor/sdk`. Rejected. It is three paths with
  three behaviours, the dynamic tools of Codex are experimental, and a custom tool of Cursor never
  asks the person.
- **A write record with a digest of the input, and a marker in each comment.** Rejected after ADR
  0057: no Cogwork Tool is left that creates a thing on an outside system.

## Consequences

- **`effect/ai` has the mark `unstable`.** An Effect update can change it. One file holds that
  risk, and #1730 lists each export that the file uses.
- **The owned runtime needs a converter later.** A Run through the provider runner gets its Tools
  as `chat({ tools })`, so one function must make a TanStack tool from a Cogwork Tool. Nothing
  builds it now.
- **Cogwork as an MCP server for outside agents** (feature AU-09, Later) has its base. A sign-in
  for an outside client is the part that is missing.
- **The owner of the Harness process makes and revokes the token.**
  [#1698](https://github.com/audio-dog/cogwork/issues/1698) decides the owner. One address for the
  life of the daemon answers its point about the bridge.
- **The Tool gate is a different thing.** It holds the vendor token of a Plugin MCP server, and
  [#1532](https://github.com/audio-dog/cogwork/issues/1532) decides if it stays.
- **No patch changes.** The two patches of the live turn do not touch the tool bridge.
- **Deletion is part of the build:** `projectedTools`, the bridge entry of each Harness package, and
  the two ways to run an Effect in a Tool.

## Amendment (2026-12-17) — what the runs on each Harness change

Decided in [#1730](https://github.com/audio-dog/cogwork/issues/1730) and
[#1759](https://github.com/audio-dog/cogwork/issues/1759). An agent made the three decisions from
runs on each real Harness, and the maintainer reviews them. The dated comments have the changes by
ID: [TO-21, TO-31, TO-A4 and TO-40](https://github.com/audio-dog/cogwork/issues/1527#issuecomment-7821443900),
and [the exception for Cursor of the process owner ticket](https://github.com/audio-dog/cogwork/issues/1698#issuecomment-7821444556).
The result note is
[The Cogwork Tool endpoint on each Harness](https://github.com/audio-dog/cogwork/blob/research/cogwork-tool-endpoint/docs/research/cogwork-tool-endpoint.md),
on a research branch.

The prototype built the endpoint, the Tool host and nine small Tools, and it ran each case with
agent calls: Claude Code 2.1.351, `codex-cli` 0.178.0 and `@cursor/sdk` 1.6.0, on Effect 4.2.1.
The decision holds: one endpoint in one process gave each Harness process the Cogwork Tools of its
thread, the token named the thread, and the Tool host dropped a second call with the same call id.
The three Harnesses used one endpoint at the same time. No case needs a patch. Three cases failed
with the first design, and each has one change. An **agent call** is a Tool call that the model
makes in a turn. A **custom tool** is a callback that the Cursor program gives to `@cursor/sdk`.

- **A result has one text part and one image part for each image (TE-01).** The text is the JSON
  of the value or of the Tool failure. The result has no structured content, and the Tool list has
  no output schema. This changes "A Tool failure is data". With structured content, the MCP client
  of `@cursor/sdk` replaced each Tool failure with its own schema error, and Codex gave the model
  the structured content only, so an image did not reach the agent (ran). The MCP specification
  says that a server with an output schema must give a structured result that conforms to it, and
  a Tool failure cannot (read in docs).
- **On Cursor, each Cogwork Tool is a custom tool in the Cursor program, in each Permission mode
  (TE-02).** The callback sends the call to the Cursor adapter, and the adapter calls the Tool
  host. The Cursor adapter writes no MCP server entry, and the Cursor program holds no token. This
  changes "Each Harness adapter writes one MCP server entry". An MCP call of `@cursor/sdk` has no
  call id, and the SDK ends it after 120 seconds with no key to change that; with its sandbox on
  and Auto-review off, the SDK refuses the call if no handler approves it (ran). A custom tool has
  a call id, it waited 330 seconds, and it ran in each mode, after a resume, and through a stop of
  the daemon (ran).
- **Each Harness gives a call id.** This changes "A second call": the sentence about a second
  thread on Cursor goes. No Harness sent one call id two times, and the next call of an agent after
  a time limit had a new id (ran). So the time key of the entry stops the usual duplicate, and the
  drop of a repeated id stays as the guard for a Harness that sends a call again.
- **A number input of a Cogwork Tool is a finite number in its schema (TE-03).** The JSON Schema of
  `Schema.Number` has a string form. With it, the Claude Code agent sent each number as a string,
  and the Tool host refused the input (ran, 10 of 10 calls). A sentence in the prompt did not
  change that. **Enforce at the mechanism, not by instructing the agent.**
- **The entry has keys that fail with no error when they are absent.** Claude Code ends a call
  after 60 seconds with no `timeout` key. Codex ends it after 300 seconds with no
  `tool_timeout_sec`, and a Codex agent does not see the Tools with no
  `omit_tools_from: ["deferred"]`. The Codex entry gives the token in `http_headers`: with
  `bearer_token_env_var`, a shell command of the agent read it. No Harness keeps the entry, so the
  adapter writes it at each start and each resume (ran).
- **On Cursor, the Permission mode check of the Tool host is the only guard.** The SDK asks nobody
  about a custom tool, in each mode (ran).
- **When a Harness ends a call, the endpoint interrupts the handler** (ran). A Tool that waits for
  a person must end its request in that interrupt.
- **The cost of an Effect update is known:** the one file names 10 exports of `effect/ai` in 11
  lines, from `McpServer`, `McpSchema` and `McpProtocol` (read in source).

**Not decided:** in plan mode, Claude Code sends an approval request for each Cogwork Tool that
does not only read, and no allow rule stops it (ran). The chat spec decides if the person answers
it or the adapter does.

**Not verified:**

- The Cursor adapter that calls the Tool host in its own process. The probe has no Tool host in
  its driver, so each custom tool call went to the endpoint over HTTP.
- A Harness that sends one call id two times. A scripted client sent each repeated id.
- A wait longer than 330 seconds, and a model other than the three of the runs.
