## The "4-agent limit"

The V2 multi-agent backend defaults to **4 concurrently open agent threads per session**:
`DEFAULT_MULTI_AGENT_V2_MAX_CONCURRENT_THREADS_PER_SESSION: usize = 4`
(`.repos/codex/codex-rs/core/src/config/mod.rs:226`). The spawn tool guidance tells the
model how many slots exist: "There are {max_concurrency} available concurrency slots,
meaning that up to {max_concurrency} agents can be active at once, including you"
(`.repos/codex/codex-rs/core/src/session/multi_agents.rs:117`). It is configurable via
`agents.max_concurrent_threads_per_session` (legacy alias `agents.max_threads`), documented
as "Maximum number of spawned-agent threads that can be open concurrently, excluding the
primary thread. When unset, Codex chooses the default"
([config reference](https://developers.openai.com/codex/config-reference)).

---

# Question 3 — Cursor subagents and per-subagent models
