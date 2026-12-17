# Contracts glossary: Contributions

Part of the [contracts glossary](./GLOSSARY.md).

**Contribution kind**:
One of the five types a Plugin may bundle and Customize may show: **MCP server, Skill, Subagent, Rules, Hook**. Command is not a kind, and Cogwork does not read `commands/` files (ADR 0037). The test is that a contribution kind is authored by a human as a file and renders as a row in Customize. Everything else an agent receives is engine-owned and appears only as a Run Plan member — Tools, Connections, Middleware, Operating Instructions, Work Context, Sandbox Policy, Harness are all deliberately _not_ contribution kinds.
Only the kinds that **execute or connect** carry a setting. **MCP server** has one — on or off, written as a default and nowhere else. **Skill, Rules and Subagent** have none at all: they exist or they do not, and the Authoring tree a file sits in says everything an on / off could say (ADR 0018). **Hook** is deferred — it stays a named kind with its setting question open, because no cross-harness projection has been designed. Everything else about a contribution lives in its file. Turning it on for one Workflow or one Operation is not expressed here; that is **binding**, an Operation setting.
_Avoid_: Capability, Run Plan member (the two lists differ — Rules is a kind but resolves into Instructions; Tools is a member but is never contributed), per-Operation enablement (say binding)
_Note (2026-12-16)_: ADR [0071](../../docs/adr/0071-cogwork-gives-a-harness-four-things-and-reads-no-agent-file-of-the-person.md) removes the kinds Rules and Subagent in the target, and the switch for each contribution. Cogwork reads no rule file and no Subagent file: each Harness loads those of the person. A Plugin holds its MCP servers, the Connection that each one needs, and its skills. This entry describes the code on `main` and changes with the build.

**Connection**:
The established, authenticated binding to one external system, keyed by **system and account** (`linear/acme`, `github/octocat`, `slack/TKHST7M4Z`) — engine-owned, and not a contribution kind. It is never the credential itself: its record lives in the Control store (id, system, account, status) and its secret or source marker in the Credential store, reaching a Run over a channel that is never persisted to the run ledger or event log. Both a Plugin's contributions and the Engine's own ports — the issue tracker, the source control provider — authenticate through one and reference it **by id**. A Plugin may _require_ a Connection; it may never define one.
Every **output action** acts through the person's Connection for its app, so a Workflow acts as the person. A `full` Run whose Operation grants the Connection in `connections` also acts through it, with `gh` (engine ADR 0019).
**A Connection has no Scope**, and reference is not scoping: it is machine-level, a workspace references one, and a repository can never connect or override one. One grant serves every port on one account. At connect time, the system itself has to accept the credential before anything is written. GitHub, Slack, Notion, and Magic Patterns report the account from the accepted credential; a person never types it. Linear keeps its typed account. Where one grant is one person in one workspace — Slack, Notion — the account is the workspace, and the Run still acts as the person who connected. At run time, the Credential store acquires the current credential from the selected source. A refused connect or re-connect leaves the credential it would have replaced untouched. Removal cascades to each Plugin that requires it and leaves a bound workspace _dangling_; a grant revoked outside Cogwork is a readiness state, not a removal. See ADR 0017.
_Avoid_: Plugin (a Plugin requires a Connection, never contains one), credential (that is the secret it holds), MCP server, contribution kind, provider key (that one buys inference, not access to the work), Integration, connector
_Note (2026-12-15)_: ADR [0067](../../docs/adr/0067-a-worktree-folder-belongs-to-a-branch-and-cogwork-takes-the-checkpoints-with-git.md) changes the target for GitHub. The GitHub credential is for the machine, as in t3code: a token saved in Settings, then a token in the environment of the daemon, then the token of `gh`. A Project selects no GitHub Connection. This entry describes the code on `main` and changes with the build.

**Connection readiness**:
The Engine-owned conclusion that a Connection is established, unrevoked, and usable. It is an **input** to MCP server readiness for a contributed server that requires one, and it stands alone for an Engine port, where it gates that port's Trigger source. Deliberately **not** generalized: there is no `Readiness` umbrella, because the two are not peers — one feeds the other.
_Avoid_: Readiness (unqualified), MCP server readiness, established (one of its inputs)

**Tool**:
A typed function an agent may call during a Run. A Tool may be engine-owned, provider-native, or exposed by an MCP server, but its source remains explicit.
_Avoid_: MCP server (one server may expose many Tools)
_Note (2026-12-14)_: ADR [0057](../../docs/adr/0057-an-agent-uses-a-general-tool-first-and-output-actions-go.md) names the engine-owned kind a **Cogwork Tool**; "Engine tool" goes. An agent uses a general tool first (the shell, or the MCP server of the vendor), then a Skill, and a Cogwork Tool only for what Cogwork alone can do or know. ADR [0058](../../docs/adr/0058-the-daemon-serves-the-cogwork-tools-from-one-mcp-endpoint.md) decides how a Cogwork Tool reaches a Harness: one MCP endpoint in the daemon, and a **Tool host** that runs each call and returns a result or a **Tool failure**.

**Skill**:
A discoverable package of instructions and supporting resources an agent may use during a Run. It remains distinct from mandatory Operating Instructions.
_Avoid_: Operating-instructions package, MCP server, Plugin, Command (retired — ADR 0037)

**MCP server**:
One configured Model Context Protocol server instance made available to a Run so its Tools, resources, and prompts can be used, identified by a Cogwork-owned `McpServerId`. It retains the verified MCP Registry name/version as provenance when available; runtime `serverInfo` is observed metadata, never the configured identity.
Every MCP server that is on reaches every Run; requiring one only adds a readiness gate. Its file lists the Tools a Run may call — its **read tools**, and for a `full` Run any write Tools the file allows. A Tool the file does not list is closed, including one the vendor adds later (ADR 0042). The file holds the lists as `tools.read` and an optional `tools.write`; a file with no tool list, or with another shape, fails at Plugin load.
_Avoid_: MCP skill, Tool, Connection, Plugin

**MCP server readiness**:
The Engine-owned conclusion that a configured MCP server is enabled, launchable or reachable, authenticated, protocol-compatible, exposes the expected MCP features, and can be projected by the selected Harness. Its _authenticated_ input is **Connection readiness** when the server requires a Connection. Required servers must be ready before a Run Plan is accepted; clients use the same result and reason to show Operation availability. A server that is on but neither ready nor required stays out of the Run Plan with its reason, and the Run starts without it.
_Avoid_: Installed, runtime `serverInfo`, UI-only validation

**Tool gate**:
The Engine-owned MCP endpoint between a Run and one MCP server. It lists and passes only the Tools that the server's file allows for that Run, so the limit holds the same on every Harness and does not depend on a prompt or on a Harness's own tool filter. Every MCP server a Plugin contributes reaches a Run through one. The gate holds the server's bearer and calls the vendor itself; the Harness gets only the gate's address and a gate token that ends with the Run, so the agent never holds the person's token for that system (ADR 0042).
_Avoid_: proxy (the Sandbox has a network proxy), filter, allowlist
_Note (2026-12-10)_: ADR [0054](../../docs/adr/0054-an-mcp-server-gives-all-its-tools-and-a-cogwork-tool-keeps-the-permission-mode.md) changes the target: the tool lists go, and an MCP server that is on gives a Run all its tools. The same applies to the lists in the **MCP server** entry. [#1532](https://github.com/audio-dog/cogwork/issues/1532) decides if an Engine-owned endpoint stays to hold the server's bearer. This entry describes the code on `main` and changes with the build.
_Note (2026-12-16)_: ADR [0071](../../docs/adr/0071-cogwork-gives-a-harness-four-things-and-reads-no-agent-file-of-the-person.md) removes the Tool gate in the target. A Harness calls the MCP server of a vendor directly, and the Engine gives the adapter the address and a current token when the Harness process starts. This entry describes the code on `main` and changes with the build.

**Rules**:
Reusable advisory guidance contributed at any scope, authored as markdown with frontmatter carrying glob-based path scoping and an always-apply flag. A contribution kind that is _not_ a Run Plan member — Rules resolve into Instructions.
Rules are advisory and can never satisfy a required need. They are **not** guaranteed to leave Operating Instructions unweakened: the Engine collects Rules and does not read them — it decides on / off, whether the globs match, and where in the ladder — so what a model does with the text is the author's business, not an Engine gate (ADR 0018). Instruction precedence, general to specific: global Rules → repo `AGENTS.md` → repo Rules → private-overlay Rules → Operating Instructions, last and highest.
The frontmatter shape is a considered borrow from Cursor and Claude Code, which arrived at it independently — not a standard. `AGENTS.md` specifies a filename and closest-wins and nothing more.
_Avoid_: Operating Instructions (those are mandatory and engine-authored), Skill, prompt

**Middleware**:
An engine-owned interceptor around the model loop lifecycle, portable across owned-runtime Runs and distinct from Hooks interpreted by an external Harness. **Engine-only, and not a contribution kind** — a Plugin-shipped Middleware would run code inside the model loop, crossing ADR 0006's data-not-code line.
_Avoid_: Hook, Operating Instructions, contribution kind

**Hook**:
A Harness-native lifecycle extension projected only when the selected Harness supports it. A Hook does not become Middleware merely because both react to lifecycle events.
_Avoid_: Middleware

**Subagent**:
A named agent definition available for delegation by a parent agent. It remains a distinct Run Plan field even when a Harness projects it as a Tool; the engine projects each Available one as a tool that starts a child chat (see the engine's **Subagent runner**). A person writes one as `agents/<name>.md` in an **Authoring tree**: YAML frontmatter with a required `name` (lowercase letters, digits, and hyphens, equal to the file name), a required `description`, an optional `tools` list (a YAML list or a comma-separated string), and an optional `metadata.model-level` (a **Model level**; absent means `standard`), then the prompt as the body. A file that does not decode still reaches the Run Plan, with the reason. A vendor `model` value is one such reason; `model: inherit` is not.
_Avoid_: Tool, Harness, Operation
_Note (2026-12-14)_: ADR [0057](../../docs/adr/0057-an-agent-uses-a-general-tool-first-and-output-actions-go.md) changes the target: the engine no longer projects a Subagent as a tool that starts a child chat. A parent starts a second agent with the thread Tools, and the child is a thread. This entry describes the code on `main` and changes with the build.

**Sandbox policy**:
The allow, ask, and deny rules governing Tools, file writes, commands, and network access during a Run: the permission profile's preset plus the Operation's `commands` rules. The hosts that a `connections` grant allows are a separate part of [Run access](../engine/GLOSSARY-sandbox.md).
_Avoid_: Middleware, Harness execution boundary
