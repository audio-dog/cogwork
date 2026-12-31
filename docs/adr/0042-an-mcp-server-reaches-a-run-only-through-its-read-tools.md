# 0042 — An MCP server reaches a Run only through its read tools

- **Status:** accepted
- **Date:** 2026-12-01
- **Amended by:** ADR [0047](./0047-an-agent-reads-and-writes-work-item-relations-with-a-tool.md). A
  `read-only` Run also gets the write tools that its Operation names. The server's file still lists
  each write tool that a Run may use.
- **Amended by:** ADR [0048](./0048-the-chat-is-the-main-interface-and-the-engine-gives-the-agent-tools.md)
  (2026-12-09). The rule "the engine constrains the model" is removed: the Engine does not withhold
  work that the agent can complete. This ADR applies that rule to MCP servers, so its decision is
  open again. [#1524](https://github.com/audio-dog/cogwork/issues/1524) decides what an agent may do,
  and the Tool gate stays on `main` until then. The research note of
  [#1517](https://github.com/audio-dog/cogwork/issues/1517) found that this rule stopped no useful
  work and no harmful action.
- **Amended by:** ADR [0052](./0052-a-thread-has-one-permission-mode-and-each-harness-enforces-it.md)
  (2026-12-10). The Permission profile goes, so the Tool gate has no `read-only` or `full` to read.
  #1524 still decides what an MCP server may do, with the heuristic **A rule lives in the system
  that owns the thing** as an input.
- **Replaced in part by:** ADR
  [0054](./0054-an-mcp-server-gives-all-its-tools-and-a-cogwork-tool-keeps-the-permission-mode.md)
  (2026-12-10). The tool lists go: an MCP server that is on gives a Run all its tools, and Cogwork
  filters none. The part "the vendor token stays inside the engine" is not decided there;
  [#1532](https://github.com/audio-dog/cogwork/issues/1532) decides it. The Tool gate stays on `main`
  until the build ticket that deletes the lists closes.
- **Replaced in part by:** ADR
  [0071](./0071-cogwork-gives-a-harness-four-things-and-reads-no-agent-file-of-the-person.md)
  (2026-12-16). The Tool gate goes. A Harness calls the MCP server of a vendor directly, and the
  Engine gives the adapter the address and a current token when the Harness process starts. So the
  part "the vendor token stays inside the engine" is replaced: the Credential store is a file that
  an agent in a thread can read, and the gate protected no token from it.

## Context

The Triage Workflow must read Notion pages and Magic Patterns designs. Their first-party Plugins ship
read access only, for every permission profile: the work needs reads, and the write tools can delete
Notion pages, spend Magic Patterns credits, and send traffic that the Magic Patterns terms forbid
from bots.

Neither server limits itself well enough. Notion has no read-only endpoint and one OAuth scope, so
its token can call every tool. Magic Patterns has a read-only endpoint, `/mcp/readonly`, but it
reads only legacy editor designs. The Harnesses also differ: Claude Code can allow or deny a tool by name, Codex can filter tools
for each server, and Cursor over ACP has no per-tool filter. A limit that each Harness enforces would
therefore differ by Harness, and on Cursor it would not exist. Engine ADR 0005 already prefers a limit
that the transport enforces over one that a prompt or a tool allowlist asks for.

## Decision

- **A server's file lists the tools a Run may call.** It names its read tools, and any write tools a
  `full` Run may use. A tool that is not on the list is refused, so a tool that the vendor adds later
  stays closed until a person adds it. The Notion and Magic Patterns files list read tools only.
- **The engine owns the limit.** A Run reaches a server through a **Tool gate**: an engine-owned MCP
  endpoint that lists and passes only the tools the file allows for that Run. A `read-only` Run gets
  only read tools. The same gate works on every Harness, because each Harness only sees a smaller
  server.
- **Every Plugin MCP server goes through a Tool gate.** Every MCP server that is on reaches every Run,
  so without a gate a `read-only` Triage Run would get Slack's `slack_send_message` and GitHub's write
  tools. The Slack, GitHub, Granola, and Linear files get tool lists in the same work, with read
  tools only to start. None of these servers reached a Workflow Run before, so this takes nothing
  away, and a `full` Run still acts on GitHub through `gh` (engine ADR 0019).
- **The vendor token stays inside the engine.** The Tool gate holds the server's bearer and calls the
  vendor itself. The Harness gets only the gate's address and a gate token that ends with the Run, so
  neither the agent nor a Tool output that a prompt injection controls ever sees the person's Notion
  or Magic Patterns token.
- **The Tool gate is the limit, not a vendor's read-only endpoint.** Magic Patterns goes through its
  full `/mcp` endpoint. Its `/mcp/readonly` endpoint has only the legacy editor tools and cannot read
  a MagicOS project, where Magic Patterns now makes new designs, and it still exposes
  `send_feedback_to_magic_patterns_team`, which sends text out to the vendor. The Magic Patterns list
  holds the legacy and MagicOS read tools and leaves out `bash`, `ask_magicos`, the feedback tool, and
  every write tool.

## Considered options

- **Each Harness filters by tool name.** This is less code, but the limit then depends on the
  Harness, and a Cursor Run could not get Notion at all. Rejected.
- **No filter, and Operating Instructions tell the agent not to write.** This trusts a prompt with
  deletes and spent credits. Rejected.
- **The vendor's read-only endpoint, alone or as a second layer.** Notion has none, and the Magic
  Patterns one cannot read MagicOS projects and still sends feedback out. Rejected.
- **The Harness holds the vendor bearer, as for an engine-projected server today.** Simpler, but the
  agent's process then holds a token for the person's whole Notion account. Rejected.

## Consequences

- When Notion or Magic Patterns adds a read tool, a Run cannot use it until a person adds it to the
  server's file.
- Write access to Notion or Magic Patterns for a `full` Operation is a later decision. It would extend
  the same file, not bypass the gate.
- A server that is on but neither ready nor required stays out of the Run Plan with its reason, and
  the Run starts without it.

Proves: PD-07
