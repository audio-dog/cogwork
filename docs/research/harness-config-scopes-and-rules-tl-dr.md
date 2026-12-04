## TL;DR

**Q1 — the hypothesis is directionally right but understates the problem.** The hypothesis was: _the
same set of scopes is available to every capability type, but the merge rule differs per type._ In
Codex, the second half is confirmed emphatically; the first half is **false**.

- Codex has **one precedence ladder of nine layer kinds** (`config/src/config_layer_source.rs:33`),
  and **one default merge**: a recursive TOML merge where tables merge key-by-key and _everything
  else, arrays included, replaces wholesale_ (`config/src/merge.rs:94`).
- But five capability types **bypass that merge**, and three of them **cannot see the full scope
  set**:
  - `skills.config` and `hooks.state` are read only from **User and SessionFlags** layers, ignoring
    system, project, and managed layers entirely (`config/src/skills_config.rs:150`,
    `hooks/src/config_rules.rs:24`).
  - `hooks` event groups and `.rules` exec-policy files are read **per layer and appended**, never
    merged (`hooks/src/engine/discovery.rs:384`, `core/src/exec_policy.rs:647`).
  - Project layers are **stripped of twelve security-sensitive keys** before merging
    (`config/src/loader/mod.rs:71`).
  - Admin policy lives in a **second, separately-composed stack** (`requirements.toml`) that
    _constrains_ the merged config rather than overriding it, with its own per-field union rules
    (`config/src/requirements_layers/stack.rs:1`).
  - Instruction files (`AGENTS.md`) are **not in the config system at all** — separate discovery,
    concatenation, byte budget (`core/src/agents_md.rs:1`).
- So the accurate model is **four lanes, not one**: _override-merge_ (most keys), _append/union_
  (hooks, exec rules, instructions), _restricted-scope accumulate_ (skills/hook enable toggles), and
  _constrain_ (requirements). Scope availability is a per-lane property, not a global one.
- **opencode** reaches the same conclusions by hand-written special cases instead of a merge engine:
  `instructions` is the _one_ array field explicitly unioned (`packages/opencode/src/config/config.ts:45`),
  and `experimental.policies` are deliberately loaded in **reverse precedence** so a user-global rule
  outranks a repo rule (`packages/core/src/config.ts:204`) — the opposite direction from every other
  key.
- **t3code** does not have a layered config system for agent capabilities at all. It is a GUI over
  other CLIs: a three-source scalar fallback for its own settings
  (`packages/shared/src/threadEnvMode.ts:12`), _explicit user import_ rather than merge for
  repo-declared scripts, and it injects itself into the underlying harnesses through their
  highest-precedence scope (`-c mcp_servers.t3-code.url=…` for Codex, the SDK `mcpServers` option
  for Claude Code).

**Q2 — no, there is no open standard for rules; there is an open standard for one _file_.**
AGENTS.md is a real convergence point, and it is genuinely narrow: it fixes a filename and a
"nearest file wins / nested files combine" discovery story, and specifies **no frontmatter, no glob
scoping, no activation control, and no relationship to user-global or org-managed instruction
files** (<https://agents.md/>). Every applicability control that anyone actually wants —
`alwaysApply`, `globs`, description-triggered activation, path-scoped loading — is vendor-private:
Cursor `.mdc` frontmatter, Claude Code `.claude/rules/*.md` with `paths:`. Codex and opencode
implement _no_ applicability metadata for instructions whatsoever. Adopting "the standard" today
buys you file discovery and nothing else.

---

# Question 1 — configuration scopes and merge semantics
