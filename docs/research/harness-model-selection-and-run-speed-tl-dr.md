## TL;DR

1. **Claude Code** subagent `model` accepts the family aliases `sonnet`, `opus`, `haiku`,
   `fable`, a full model ID (same values as `--model`), or `inherit`; omitting it falls
   through per-invocation parameter → frontmatter → `CLAUDE_CODE_SUBAGENT_MODEL` → main
   conversation's model. An unavailable model is survivable only when a **fallback model
   chain** (`fallbackModel` / `--fallback-model`) is configured; otherwise the subagent ends
   on the API error.
2. **Codex CLI** has a real, stable multi-agent feature (`features.multi_agent`, on by
   default) with built-in roles `default`, `worker`, `explorer`, custom agents as TOML files
   in `~/.codex/agents/` / `.codex/agents/`, and per-role `model` +
   `model_reasoning_effort`. A spawn naming a model outside the account's model list fails
   with `Unknown model … Available models: …`; a role whose config can't apply fails with
   `agent type is currently not available`. The "4-agent limit" is the hardcoded V2 default
   `max_concurrent_threads_per_session = 4`.
3. **Cursor** subagents are Markdown files in `.cursor/agents/` (plus `.claude/agents/` and
   `.codex/agents/` read for compatibility); `model` is `inherit` (the default) or an exact
   Cursor model ID, optionally with bracket parameters like `[effort=high]`. A blocked or
   plan-unavailable model silently falls back to "a compatible model".
4. **There is no cross-harness tier vocabulary.** Family aliases (`haiku`) are Claude
   Code-only; Codex and Cursor require exact vendor slugs. The only portable convention is
   **omitting the `model` field**, which in all three harnesses runs the subagent on the
   parent/session model.
5. **pre-commit**: `PRE_COMMIT_HOME` relocates the whole repository store (default
   `~/.cache/pre-commit`, or `$XDG_CACHE_HOME/pre-commit`). It is environment-only; the
   `.pre-commit-config.yaml` schema has **no** cache-location key, so `pre-commit run`
   cannot be pointed at a per-repo cache from config.
6. **Bounded review loops**: Anthropic recommends max-iteration stopping conditions as a
   normal part of agent design and reserves the evaluator-optimizer loop for tasks with
   clear evaluation criteria where iteration measurably helps. OpenAI's SDK ships a
   `max_turns` limit that raises `MaxTurnsExceeded`, and its own LLM-as-judge example caps
   rounds and instructs the judge to "not go for perfection".

---

# Question 1 — Claude Code subagent `model`
