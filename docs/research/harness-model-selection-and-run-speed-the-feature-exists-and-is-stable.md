## The feature exists and is stable

Codex has first-party subagents. The docs call the feature "subagent workflows":
`features.multi_agent` enables "multi-agent collaboration tools (`spawn_agent`,
`send_input`, `resume_agent`, `wait_agent`, and `close_agent`) (stable; on by default)"
([config reference](https://developers.openai.com/codex/config-reference)). The dedicated
[Subagents page](https://developers.openai.com/codex/multi-agent) documents the whole
feature. In the vendored source the V2 collaboration tools are `spawn_agent`,
`followup_task`, `send_message`, `wait_agent`, `interrupt_agent`, and `list_agents`
(`.repos/codex/codex-rs/core/src/session/multi_agents.rs:55`) — the docs and the
checkout's tool names differ slightly because the checkout is a month older than the live
docs **(inference)**.

Built-in roles are `default` (general-purpose fallback), `worker` (execution), and
`explorer` (read-heavy exploration) — both
[documented](https://developers.openai.com/codex/multi-agent) and hardcoded
(`.repos/codex/codex-rs/core/src/agent/role.rs:355-394`).
