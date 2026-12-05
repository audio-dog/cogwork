## How per-role models are configured

Three layers, resolved in a documented order
([Subagents → Custom agents](https://developers.openai.com/codex/multi-agent)):

1. **Explicit spawn value.** `spawn_agent` takes optional `model` and `reasoning_effort`
   arguments (`.repos/codex/codex-rs/core/src/tools/handlers/multi_agents_v2/spawn.rs:270-281`).
2. **`[agents]` defaults in `config.toml`**: `agents.default_subagent_model` and
   `agents.default_subagent_reasoning_effort` ("An explicit spawn model takes precedence",
   [config reference](https://developers.openai.com/codex/config-reference); struct at
   `.repos/codex/codex-rs/config/src/config_toml.rs:667`).
3. **The parent's model.** "If you don't configure a subagent model or
   `model_reasoning_effort`, the subagent inherits the parent agent's model and reasoning
   effort" ([Subagents](https://developers.openai.com/codex/multi-agent)).

On top of that, a **custom agent file wins over the resolved value**: "If a custom agent
file sets `model` or `model_reasoning_effort`, the value in the file takes precedence"
([Subagents → Custom agents](https://developers.openai.com/codex/multi-agent)). Custom
agents are standalone TOML files in `~/.codex/agents/` (personal) or `.codex/agents/`
(project) with required `name`, `description`, and `developer_instructions`, plus any
supported `config.toml` keys such as `model`, `model_reasoning_effort`, `sandbox_mode`,
`mcp_servers`, and `skills.config`. Roles can also be declared inline as `[agents.<role>]`
tables with `description`, `config_file` (a role-specific config layer), and
`nickname_candidates` (`.repos/codex/codex-rs/config/src/config_toml.rs:690-717`). Codex
applies a role by loading its config file as a bounded override layer — `model`,
`model_reasoning_effort`, `developer_instructions`, and a few others; "Roles may customize
the child or reduce its capabilities, but never replace the parent session's authority"
(`.repos/codex/codex-rs/core/src/agent/role.rs:1-4,80-89`).

One constraint worth knowing for orchestration: **full-history forks inherit the parent
model and do not accept overrides**. The usage hint injected into the model says "Full-history
forks (`fork_turns` omitted or `\"all\"`) inherit the parent model and reasoning effort and
do not accept overrides … set `fork_turns` to `\"none\"` or a positive integer string"
(`.repos/codex/codex-rs/core/src/session/multi_agents.rs:50`). So a model-overridden
subagent is necessarily a fresh-context ("isolated") agent — this is the mechanism behind
the "isolated fallback agents" phrasing seen in runs **(inference)**.
