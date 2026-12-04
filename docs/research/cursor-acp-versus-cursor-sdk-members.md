## Members

**Skills.**

- ACP: no native channel. ACP `session/new` takes only `cwd` and `mcpServers`. `@tanstack/ai-acp` skips agent
  Skills and plugins with a warning. It links git Skills only into a `skillsDir` inside the worktree.
- ACP, 2026-11-18 ([#985](https://github.com/taylorfsteele/cogwork/issues/985)): ACP now carries
  Skills through the tool bridge. `acpCompatible` gives `chat()` tools to `agent acp` as an HTTP MCP
  server in `session/new`, so `withSkills`' catalog and `load_skill` reach Cursor with no worktree
  file. A live probe on Cursor CLI `2026.11.11-b912975` loaded a Skill this way.
- ACP: `agent --plugin-dir` is a global CLI flag. No source confirms that `agent acp` honours it. The
  live probe could not run (see [Live probes](./cursor-acp-versus-cursor-sdk-live-probes.md#live-probes)).
- SDK: `local.settingSources` loads the ambient `project`, `user`, `team`, `mdm`, and `plugins`
  layers. Nothing loads without it.
- SDK: `local.dirs` adds workspace roots. Rules and Skills "load from every unique path". One root can
  be a provisioned Skills directory outside the checkout. There is no `pluginDirs` option.

**Subagents.**

- ACP: no channel. Only `.cursor/agents/` files in the worktree.
- SDK: `agents: Record<string, AgentDefinition>` takes `description`, `prompt`, `model`, and
  `mcpServers`. t3code does not use it.

**MCP servers.**

- ACP: `session/new` `mcpServers`. The live probe shows `mcpCapabilities: { http: true, sse: true }`.
- SDK: `mcpServers` on `Agent.create` and again on each `send`. Both merge with ambient servers (SDK
  1.0.39 or later, per t3code). The descriptor can declare `mcpProjection: "native"`.
- SDK: `local.customTools` runs host callbacks as an in-process MCP server with no approval step.
  Cogwork must not use it (see [Security controls](./cursor-acp-versus-cursor-sdk-security-controls.md#security-controls)).

**Instructions without a worktree file.**

- ACP: yes, with `instructionProjection: "system-prompt"`, as described above. The descriptor does not
  set it today, so the runtime writes `AGENTS.md`.
- SDK: the same prepend works. `systemPrompt` replaces Cursor's whole system prompt and is gated per
  account. Do not use it. t3code appends its instructions to the user text.

**Hooks.**

- ACP: no channel. Only what Cursor loads from its own project or user config.
- SDK: no hook option. Hooks load only through `settingSources`.

**Sandbox Policy.**

- ACP: `policyFidelity: "none"`. Cursor decides which actions ask permission. `agent --sandbox` and
  `--auto-review` are global flags with no confirmed effect under `acp`. Cursor declares Full only.
- SDK: `tools` and `disallowedTools` form an allow list ("deny wins"). Cursor enforces it through the
  `x-cursor-agent-allowed-tools` and `x-cursor-agent-exclude-tools` request headers. An unknown tool
  name throws a `ConfigurationError`.
- SDK: the allow list covers only the main agent loop. `task` children keep their own tools. The
  `mcp` group covers every MCP tool, including the engine tool bridge.
- SDK: `local.sandboxOptions.enabled` turns on Cursor's OS sandbox. `local.autoReview` turns on the
  server classifier.
