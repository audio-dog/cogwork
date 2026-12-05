## When the configured model won't be used

Cursor overrides the frontmatter model in three documented cases: team-admin restrictions,
the legacy Max Mode requirement on request-based plans, and "Plan limitations — The model
isn't available on your current plan." In these cases "Cursor falls back to a compatible
model" ([when the configured model won't be used](https://cursor.com/docs/agent/subagents#when-the-configured-model-wont-be-used)).
The FAQ adds the concrete legacy rule: "On legacy request-based plans without Max Mode,
subagents run using Composer regardless of any `model` configuration … On usage-based plans
and legacy request-based plans with Max Mode, subagents default to the parent model"
([FAQ](https://cursor.com/docs/agent/subagents)). There is no documented error surfaced to
the run — the fallback is silent apart from "unexpected model behavior".

---

# Question 4 — Is there a portable "cheap model for this role" convention?

**No.** Each harness expresses model tiers in its own vocabulary, and none of them accepts
another's:

| Intent                   | Claude Code                                                                   | Codex CLI                                                                                         | Cursor                                                     |
| ------------------------ | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| Small / cheap            | `model: haiku` (alias)                                                        | `model = "gpt-6-luna"` (exact slug; docs recommend Luna for "fast, narrowly scoped agents")       | `model: composer-2.5` or another cheap exact ID            |
| Default / same as parent | `model: inherit`, or omit the field                                           | Omit `model` ("the subagent inherits the parent agent's model and reasoning effort")              | `model: inherit`, or omit the field (default is `inherit`) |
| Deep reasoning           | `model: opus` / `model: fable`, plus per-agent `effort: high…max` frontmatter | `model = "gpt-6-sol"` or `"gpt-6-astra"` with `model_reasoning_effort = "high"`/`"xhigh"`/`"max"` | `model: claude-opus-5[effort=high]`-style bracket params   |

Sources: [Claude Code frontmatter](https://code.claude.com/docs/en/sub-agents#supported-frontmatter-fields),
[Codex Subagents](https://developers.openai.com/codex/multi-agent),
[Cursor model configuration](https://cursor.com/docs/agent/subagents#model-configuration).

Observations that matter for cogwork:

- **Family aliases are Claude-only.** `haiku`/`sonnet`/`opus`/`fable` mean nothing to Codex
  (its spawn validation matches exact slugs from the account's model list,
  `.repos/codex/codex-rs/core/src/tools/handlers/multi_agents_common.rs:416-427`) and are
  not documented values for Cursor's `model` field.
- **Reasoning effort is the second axis** and each harness spells it differently: Claude
  Code has per-agent `effort` frontmatter (`low`→`max`), Codex has
  `model_reasoning_effort` (`low`→`ultra`), Cursor has `[effort=…]` bracket params. Codex's
  own docs frame "cheap vs deep" primarily as a model-slug-plus-effort choice, not a tier
  keyword ([Subagents → Choosing models and reasoning](https://developers.openai.com/codex/multi-agent)).
- **The one convergence point is file discovery, not vocabulary**: Cursor reads
  `.claude/agents/` and `.codex/agents/` definitions
  ([file locations](https://cursor.com/docs/agent/subagents)), but a `model: haiku` value in
  a shared `.claude/agents/*.md` file is only documented to work in Claude Code; Cursor
  documents `inherit` or exact IDs. Sharing a file across harnesses therefore only works
  cleanly when the `model` field is `inherit` or absent **(inference from the three docs)**.

**The least common denominator is omission.** All three harnesses run a subagent on the
parent/session model when no model is assigned: Claude Code's subagent model order ends at
"the main conversation's model" ([Choose a model](https://code.claude.com/docs/en/sub-agents)),
Codex inherits the parent absent a spawn value or `[agents]` default
([Subagents](https://developers.openai.com/codex/multi-agent)), and Cursor's default is
`inherit` ([configuration fields](https://cursor.com/docs/agent/subagents)). An explicit
`inherit` keyword exists in Claude Code and Cursor but not in Codex, where inheritance is
expressed only by omission. Anything cheaper or deeper than the parent model must be
written per-harness.

---

# Question 5 — pre-commit cache in sandboxes

All claims from [pre-commit.com](https://pre-commit.com/#managing-ci-caches) and the
`pre-commit/pre-commit` source.

- **What `PRE_COMMIT_HOME` controls.** The location of pre-commit's repository store — the
  cache of cloned and installed hook repositories (and installed language environments;
  e.g. Rust hook binaries are "stored in your pre-commit cache",
  [supported languages](https://pre-commit.com/#rust)). The store also holds `pre-commit.log`.
- **Default location.** "`pre-commit` by default places its repository store in
  `~/.cache/pre-commit`". Resolution order in code: `PRE_COMMIT_HOME` if set, else
  `$XDG_CACHE_HOME/pre-commit` if `XDG_CACHE_HOME` is set, else `~/.cache/pre-commit`
  ([`pre_commit/store.py`, `_get_default_directory`](https://github.com/pre-commit/pre-commit/blob/main/pre_commit/store.py)).
- **Recommended relocation.** Set the environment variable. The docs' own CI examples do
  exactly this when `$HOME` isn't a good cache home: Azure Pipelines sets
  `PRE_COMMIT_HOME: $(Pipeline.Workspace)/pre-commit-cache` and GitLab CI sets
  `PRE_COMMIT_HOME: ${CI_PROJECT_DIR}/.cache/pre-commit`
  ([Managing CI caches](https://pre-commit.com/#managing-ci-caches)). The docs also note the
  cache "requires to be served from a constant location between the different builds" —
  keys embed absolute paths, so a moving cache directory breaks reuse.
- **No per-repo cache config.** `.pre-commit-config.yaml`'s top-level schema accepts only
  `repos`, `default_install_hook_types`, `default_language_version`, `default_stages`,
  `files`, `exclude`, `fail_fast`, and `minimum_pre_commit_version`, and warns on additional
  keys ([`pre_commit/clientlib.py`, `CONFIG_SCHEMA`](https://github.com/pre-commit/pre-commit/blob/main/pre_commit/clientlib.py)).
  `pre-commit run` therefore always uses the process-environment-resolved store; the only
  per-invocation control is exporting `PRE_COMMIT_HOME` for the command. Maintenance of the
  store is via `pre-commit clean` (wipe) and `pre-commit gc` (drop unused repos)
  ([cli docs](https://pre-commit.com/#pre-commit-gc)).

For cogwork's sandboxed runs this means: export `PRE_COMMIT_HOME` to a writable, **stable**
path in the run environment; there is nothing to commit into the repo to achieve the same
effect.

---

# Question 6 — What the vendors say about bounded review loops
