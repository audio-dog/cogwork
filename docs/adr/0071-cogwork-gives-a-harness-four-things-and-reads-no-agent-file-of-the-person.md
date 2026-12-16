# 0071 — Cogwork gives a Harness four things, and it reads no agent file of the person

- **Status:** accepted
- **Date:** 2026-12-16
- **Decided in:** [#1532](https://github.com/audio-dog/cogwork/issues/1532), with the maintainer. The
  resolution comment on that ticket has the table of decisions (DL-01 to DL-16) and each fact with
  its source.
- **Builds on:** ADRs
  [0048](./0048-the-chat-is-the-main-interface-and-the-engine-gives-the-agent-tools.md),
  [0052](./0052-a-thread-has-one-permission-mode-and-each-harness-enforces-it.md),
  [0054](./0054-an-mcp-server-gives-all-its-tools-and-a-cogwork-tool-keeps-the-permission-mode.md),
  [0058](./0058-the-daemon-serves-the-cogwork-tools-from-one-mcp-endpoint.md),
  [0061](./0061-the-harness-interaction-module-owns-the-harness-process-of-a-thread.md) and
  [0070](./0070-the-harness-layer-is-a-package-and-one-table-of-imports-holds-the-modules-of-the-engine.md).
- **Replaces:** the part of ADR
  [0042](./0042-an-mcp-server-reaches-a-run-only-through-its-read-tools.md) that keeps the vendor
  token inside the engine, and engine ADR
  [0007](../../packages/engine/docs/adr/0007-context-assembler-layers-and-playbook-skill-provision.md).
- **Amends:** ADRs [0011](./0011-contribution-kinds-are-flat-and-have-no-umbrella-noun.md),
  [0018](./0018-contribution-files-live-in-three-authoring-trees.md),
  [0037](./0037-commands-are-retired-and-subagent-files-follow-the-claude-code-shape.md), 0052, 0054,
  0058, [0060](./0060-a-project-has-a-minted-identity-and-a-repository-is-known-by-its-path.md) and
  0061; engine ADRs
  [0005](../../packages/engine/docs/adr/0005-mcp-skills-engine-assembles-harness-runner-renders.md)
  and [0006](../../packages/engine/docs/adr/0006-first-party-runtime-behind-the-harness-seam.md).
  Each one has a dated note.
- **Changes:** the glossary terms **Tool gate**, **Authoring tree**, **Context assembler**,
  **Customize**, **Owned tool set**, **Worktree sandbox** and **Path confinement**. Each entry has
  a dated note. The mechanism stays on `main` until the build ticket that deletes it closes.
- **Not verified:** how a Skill that Cogwork ships reaches each Harness.
  [#1750](https://github.com/audio-dog/cogwork/issues/1750) finds it. No adapter ran with an MCP
  server of a vendor and no Tool gate.

## Context

On `main`, the Engine stands between a Harness and nearly all that the Harness gets.

- **The Tool gate** is an Engine-owned MCP endpoint between a Run and each MCP server of a Plugin.
  It filters the tools, it holds the vendor token, and it reads a current token for each call. ADR
  0054 removed the filter and left the endpoint to this decision.
- **The scan.** The Engine reads three **Authoring trees** (`~/.agents`, `<repository>/.agents`,
  and the private overlay in the Data folder) for skills, rules, subagent files and MCP server
  files. The **Context assembler** makes the instructions from the rules. Claude Code runs with
  `settingSources: []` (read in source), so the Engine is its only source (inference).
- **`@tanstack/ai-sandbox`** starts the Harness process and carries the Sandbox policy. ADR 0061
  took it out of the path of the process.
- **The provider runner** is a Harness that runs a model loop inside the daemon with a provider API
  key. No shipped template names it. A person can select it, as "Anthropic" (read in source).

Three decisions changed the ground. Cogwork has no sandbox and no rule about what an agent may do,
and the configuration of the person applies in each Harness (ADR 0052). Each Harness moves to an
adapter that Cogwork owns, and the adapter passes native settings. The Harness interaction module
starts the process itself (ADR 0061).

The reference is t3code (read in source and in docs at `61ee644f`). It reads no skill, rule or
subagent file for a Harness: each Harness loads its own. It adds the MCP servers of its Settings to
each session, and it puts a secret into the configuration of the session. Its page "Found in your
agents" lists the servers that each Harness loads itself. Its "MCP gateway", which keeps a sign-in
out of the configuration of an agent, is a Labs setting that is off by default. This is a
**borrow**.

Read in source: the Credential store is a file with mode `0600` in the Data folder. An agent in a
thread runs as the person, so it can read that file.

## Decision

### The four things

When the Harness interaction module starts a Harness process, the Engine gives the adapter four
things as data. The adapter writes each one in the native form of its Harness.

1. **The Permission mode** of the thread (ADR 0052). The Sandbox policy of TanStack AI does not
   carry it.
2. **The MCP servers:** the one `cogwork` entry (ADR 0058), and each server that is on in Settings
   or in a Plugin. For a server that needs a credential, the Engine gives the address and a current
   token.
3. **The instructions:** for a Run, the text of its Workflow and the short text that Cogwork adds
   (ADR 0064). No decision gives a text for a chat thread; the chat spec decides if Cogwork adds
   one.
4. **The Skills** that Cogwork ships and the skills of each Plugin that is on. #1750 finds the path
   for each Harness.

The working folder and the environment are in ADR 0061.

### What goes

- **The Tool gate goes.** A Harness calls the MCP server of a vendor directly.
- **The scan of the Authoring trees goes,** with the Context assembler, the Customize page, and the
  switch for each contribution. Each Harness loads the skills, the rules and the subagents of the
  person itself. The contribution kinds `rules` and `subagent` go.
- **A Plugin stays.** It holds its MCP servers, the Connection that each one needs, and its skills.
- **`@tanstack/ai-sandbox` goes,** with `@tanstack/ai-sandbox-local-process`, the three adapter
  packages of TanStack AI, `@tanstack/ai-skills`, and two patches. The patches of `@tanstack/ai`
  and `@tanstack/ai-harness` stay.
- **The provider runner goes now,** with the Owned tool set, Path confinement, the Worktree sandbox,
  the three provider packages, and the sign-in for a provider API key. It comes back with the owned
  runtime, as one more adapter of the `harness` package (ADR 0070).
- **The second Claude Code runner, for Ramp Router, goes.** A Harness account with environment
  variables replaces it (ADR
  [0069](./0069-a-harness-has-one-or-more-accounts-and-a-usage-limit-is-a-state-of-an-account.md)),
  so Claude Code through Ramp Router stays possible.
- **Each use of the Permission profile as a key goes.** The time limit of a Run and the selection
  of the checkout have their own decisions (ADRs 0065 and 0060), and the loop budget goes with the
  provider runner.

## Considered Options

- **Keep an Engine-owned endpoint that only adds the vendor token.** Not taken now. It is the "MCP
  gateway" of t3code, which the feature decisions put at "Later" (MS-09). It protects no token from
  an agent that can read the Credential store file. Its real job is a current token for a long
  process, and that limit is in the Consequences. **Pay for capability; reject security theater.**
- **Keep the six-method list of the Tool gate.** Rejected with the gate. A Harness then uses each
  method of the MCP protocol that the server has.
- **Keep the scan only for `.agents/rules/`,** as instructions that Cogwork adds. Rejected by the
  maintainer. The cost is in the Consequences.
- **Keep the scan and the Customize page.** Rejected by the maintainer. It makes a second list
  beside the list of each Harness, and the two can disagree.
- **Keep `@tanstack/ai-sandbox` for the Workspace definition.** Rejected. Its projection writes a
  marker file into the checkout, only the Cursor path uses it, and each owned adapter passes native
  settings.
- **Keep the provider runner, and move it to the new adapter contract.** Rejected by the
  maintainer. About 3,400 lines would move through a rework for a path that no template uses.
- **Keep the provider runner in the repository, not registered.** Rejected. Code that nothing
  reaches goes stale, and Git keeps it.

## Consequences

- **A Harness process holds the token of the person for an MCP server.** This reverses one part of
  ADR 0042. The heuristic **A bundle names a secret; the engine holds it** stands: a Plugin names a
  Connection, and the Engine gives the token when the process starts.
- **A token that expires while a process lives fails until the next process.** A process stops 2
  minutes after its last work (ADR 0061), so this needs one long turn or long background work.
  Claude Code and Codex can do the OAuth sign-in of a server themselves; Cursor takes only headers
  (read in source of t3code). The MCP gateway is the repair, when a recorded failure shows the need.
- **A rule in `.agents/rules/` reaches an agent only through a file that its Harness reads,** such
  as `AGENTS.md`. The maintainer accepted this.
- **The private overlay of a Project holds no contribution file.** It keeps the Settings file of
  ADR 0062. An MCP server for one Project is a value in a Settings file.
- **The `/` menu and the `$` menu get their lists from each adapter** (features MS-06 and CO-11),
  as in t3code. Cogwork does not know a skill of the person before a Harness reports it.
- **Nothing calls a provider API during the rework.** A Harness writes the title of a thread and
  the text of a commit (feature MO-11a). The heuristic **Utility calls skip the harness** applies
  again when the owned runtime comes back.
- **The `request` part of the live turn patch still goes with
  [#1735](https://github.com/audio-dog/cogwork/issues/1735)** (ADR 0061). After that, Cogwork
  carries two patches.
- **Deletion is part of the build.** [The rework deletion list](../spec/rework-deletion-list.md)
  has each file.
