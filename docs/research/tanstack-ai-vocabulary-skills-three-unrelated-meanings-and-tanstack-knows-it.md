## 3. Skills — three unrelated meanings, and TanStack knows it

"Skill" is TanStack AI's most overloaded word. Three distinct senses, each with its own page,
each cross-linking to disclaim the others.

### 3a. Workspace skills (`defineWorkspace({ skills })`) — the provisioning sense

Four builders from `@tanstack/ai-sandbox`
([sandbox/provisioning](https://tanstack.com/ai/latest/docs/sandbox/provisioning)):

| Builder                              | What it provisions (docs' own table)                                                                      |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------- |
| `agentSkill(name)`                   | "A named public skill (portable placeholder; Claude Code warns and skips it, so use `gitSkill` instead)." |
| `gitSkill({ repo, secret?, into? })` | "A skill repo cloned into the workspace, with optional auth and clone path."                              |
| `mcpSkill(name, config)`             | "A third-party MCP server, with URL and headers."                                                         |
| `fileSkill({ path, content })`       | "An arbitrary file written into the workspace."                                                           |

Union type `WorkspaceSkill` with `kind: 'file' | 'agent-skill' | 'mcp' | 'git'`
(`@tanstack/ai-sandbox@0.3.4` `dist/esm/workspace.d.ts`).

**`mcpSkill` is exactly this and nothing more:** a declaration that a third-party MCP server
should be wired into the in-sandbox agent's own config, projected per harness — "Claude Code →
`.mcp.json`, Codex → `.codex/config.toml`, OpenCode → `opencode.json`". `acpCompatible` is the
outlier and the docs flag it as an advantage: `mcpSkill` is "Passed to the agent over **ACP
natively** via `newSession`'s `mcpServers` … No config file — that's the ACP advantage over
file-based harnesses"
([adapters/acp-compatible](https://tanstack.com/ai/latest/docs/adapters/acp-compatible)). Header
values may be `SecretRef`s or `bearer(ref)`, resolved at projection time. Crucially, `mcpSkill` is
_not_ the same mechanism as `chat({ mcp: { clients } })` (§10) — the docs draw the line explicitly:
"These MCP servers are third-party services you point the agent at. Bridging your **own app's host
tools** into the agent … is a different mechanism."

**Relation to SKILL.md is direct, and it is a filesystem convention, not an API.** "Each projector
walks the cloned repo for folders that contain `SKILL.md`. A nested pack (`skills/foo/SKILL.md`)
is linked under the skill name `foo`. A flat clone with `SKILL.md` at the root uses the clone
name. You do not write `ln -s` by hand." `gitSkill` defaults to cloning into
`.tanstack-skills/<repo-basename>`. Related exported helpers: `discoverSkillDirs`,
`resolveGitSkillDir`, `DiscoveredSkillDir` (`@tanstack/ai-sandbox` index).

**Degradation is warn-and-skip, not throw:** "A concept a given CLI lacks (for example, `plugins`
on Codex) **emits a warning and is silently skipped** rather than throwing."

### 3b. Provider Skills — the hosted sense

> "Provider Skills are hosted, provider-managed capability bundles that the model loads on demand
> and runs inside the provider's server-side sandbox. You reference them by a skill ID; the
> provider handles installation and execution."
> — [tools/provider-skills](https://tanstack.com/ai/latest/docs/tools/provider-skills)

Not a top-level option. "Skills are **inert without an execution tool**" — they nest inside a
provider tool: Anthropic `codeExecutionTool(config, { skills })` with entries typed
`AnthropicContainerSkill` (`{ type: 'anthropic' | 'custom', skill_id, version? }`, max 8); OpenAI
`shellTool({ environment: { type: 'container_auto', skills } })` with entries typed
`SkillReference` (`{ type: 'skill_reference', skill_id, version? }`, Responses API only).
"Only **hosted, managed-by-id** skills are wired by these factories."

### 3c. Agent Skills (TanStack Intent) — the authoring sense

> "Agent Skills are markdown documents (`SKILL.md`) that ship inside npm packages and tell AI
> coding agents how to use a library correctly … The format is an open standard supported by
> Claude Code, Cursor, GitHub Copilot, Codex, and others."
> — [getting-started/agent-skills](https://tanstack.com/ai/latest/docs/getting-started/agent-skills)

Installed with `npx @tanstack/intent@latest install`, which writes an `intent-skills` YAML block of
`{ task, load }` mappings into `AGENTS.md`. Skills live at
`node_modules/<package>/skills/<skill-name>/SKILL.md` and "route to each other." Shipped skills:
`ai-core`, `ai-persistence`, `tanstack-ai-memory`, `ai-mcp`, `ai-sandbox`, `ai-code-mode`.

### 3d. What "skill" is _not_ any more

Code Mode's runtime code library used to be called skills and was renamed. See §12.
