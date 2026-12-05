## Sources

**Vendored source (read on disk)**

- `.repos/codex` @ `eb15245d` — `codex-rs/config/src/config_layer_source.rs`, `merge.rs`,
  `merge_tests.rs`, `state.rs`, `skills_config.rs`, `permissions_toml.rs`, `mcp_requirements.rs`,
  `config_toml.rs`, `constraint.rs`, `loader/mod.rs`, `loader/README.md`,
  `requirements_layers/stack.rs`; `codex-rs/core/src/agents_md.rs`, `exec_policy.rs`,
  `config/mod.rs`, `mcp_tool_call.rs`; `codex-rs/codex-home/src/instructions/mod.rs`;
  `codex-rs/codex-mcp/src/catalog.rs`; `codex-rs/hooks/src/engine/discovery.rs`,
  `hooks/src/config_rules.rs`; `codex-rs/ext/skills/src/host_roots.rs`,
  `ext/skills/src/loader/metadata.rs`; `docs/config.md`, `docs/agents_md.md`
- `.repos/opencode` @ `ceb4890c` — `packages/core/src/config.ts`, `core/src/config/mcp.ts`,
  `core/src/fs-util.ts`; `packages/opencode/src/config/config.ts`,
  `opencode/src/session/instruction.ts`, `opencode/src/mcp/index.ts`;
  `packages/web/src/content/docs/{config,rules,policies,permissions,agents,skills}.mdx`
- `.repos/t3code` @ `1e59b4c4` — `packages/shared/src/threadEnvMode.ts`,
  `packages/contracts/src/t3ProjectFile.ts`; `apps/server/src/project/T3ProjectFileLoader.ts`,
  `apps/server/src/provider/Layers/CodexAdapter.ts`, `provider/Layers/ClaudeAdapter.ts`,
  `provider/Drivers/CodexHomeLayout.ts`; `apps/web/src/components/ProjectScriptsControl.tsx`,
  `components/settings/ProjectSettingsPanel.tsx`

**Official documentation**

- Codex config (advanced) — https://learn.chatgpt.com/docs/config-file/config-advanced
  (`developers.openai.com/codex/config-advanced` 308s here)
- Codex AGENTS.md — https://learn.chatgpt.com/docs/agent-configuration/agents-md
  (`developers.openai.com/codex/guides/agents-md` 308s here)
- Claude Code memory / CLAUDE.md / `.claude/rules/` — https://code.claude.com/docs/en/memory
- Claude Code settings precedence and list merging — https://code.claude.com/docs/en/settings
- Claude Code MCP scopes and name-conflict rule — https://code.claude.com/docs/en/mcp
- Cursor rules (`.mdc` frontmatter, rule types, AGENTS.md) — https://cursor.com/docs/context/rules
- AGENTS.md convention — https://agents.md/
- opencode config precedence — https://opencode.ai/docs/config/
- opencode rules — https://opencode.ai/docs/rules/
- opencode policies — https://opencode.ai/docs/policies/
