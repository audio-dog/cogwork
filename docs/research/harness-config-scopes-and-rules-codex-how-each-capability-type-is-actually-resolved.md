## 3. Codex: how each capability type is actually resolved

This is where the hypothesis breaks. Six capability types, six different answers.

### 3.1 MCP servers — merged by name, _and_ by field

`mcp_servers` is `HashMap<String, McpServerConfig>` in the TOML schema
(`config/src/config_toml.rs:269-270`), i.e. an ordinary TOML table. It therefore rides the default
merge: **servers merge by id across layers, and fields within a server also merge across layers.**
That second half is a real difference from Claude Code (§7), and **(inference)** it means a project
`.codex/config.toml` can mutate one field of a user-defined server without redeclaring it.

Codex then applies two post-merge passes that are _not_ part of layering:

- **Requirements filtering.** If an admin `requirements.toml` supplies an `mcp_servers` allowlist,
  every configured server is checked against a requirement matcher (exact command, arg-wise
  matchers, or URL prefix/regex); non-matching servers get `enabled = false` and a
  `disabled_reason` rather than being deleted (`core/src/config/mod.rs:2043-2066`,
  `config/src/mcp_requirements.rs:49-88`). An empty allowlist disables everything
  (`core/src/config/mod.rs:1640-1643`).
- **Catalog collision resolution.** Config-declared servers and plugin-declared servers are merged
  into one catalog by a _separate_ precedence enum, `Plugin < SelectedPlugin < Config <
  Compatibility < Extension` (`codex-mcp/src/catalog.rs:98-117`), with same-tier name collisions
  reported as `McpServerConflict` (`codex-mcp/src/catalog.rs:251-257`).

### 3.2 Instruction files — not in the config system

`AGENTS.md` never touches `ConfigLayerStack` as data. It has its own discovery and its own
composition rule (`core/src/agents_md.rs:1-16`):

1. One **global** entry: `$CODEX_HOME/AGENTS.override.md`, else `$CODEX_HOME/AGENTS.md`; first
   non-empty file wins, and only one is used (`codex-home/src/instructions/mod.rs:26-62`).
2. Every **project** file from the project root down to cwd, inclusive, all of them concatenated in
   that order (`core/src/agents_md.rs:201-278`). Within each directory the filename search order is
   `AGENTS.override.md`, then `AGENTS.md`, then any configured
   `project_doc_fallback_filenames`, and the first hit in that directory wins
   (`core/src/agents_md.rs:281-297`).
3. Global and project content are joined by a literal separator, `"\n\n--- project-doc ---\n\n"`
   (`core/src/agents_md.rs:48`).
4. The whole thing is capped by `project_doc_max_bytes` and truncated mid-file when the budget runs
   out (`core/src/agents_md.rs:68`, `:165-176`). Docs give the default as 32 KB
   (<https://learn.chatgpt.com/docs/agent-configuration/agents-md>).
5. Nothing loads if the active project is untrusted (`core/src/agents_md.rs:64`).

There is a nice circularity dodge worth noting: to find the project root, Codex needs
`project_root_markers`, which is a config key — so it merges **every layer except the project
layers** to read it (`core/src/agents_md.rs:206-212`). Project config cannot move its own project
root.

No frontmatter is parsed. No glob scoping exists. **Instructions are the only capability in Codex
with pure concatenate-everything semantics**, which is precisely the "instructions concatenate"
half of the hypothesis — confirmed.

### 3.3 Tool / approval policy — override-merge, then constrain, then a third inheritance axis

Approval and sandbox policy spans several keys, and they do not behave alike:

- `approval_policy` and `sandbox_mode` are scalars (`config/src/config_toml.rs:176`, `:205`) →
  plain override.
- `permissions` is a flattened map of **named permission profiles**
  (`config/src/permissions_toml.rs:23-26`) → merges by profile name across layers, and by field
  within a profile. On top of that, profiles have their own `extends` chain resolved _within_ the
  merged document: "Parent profiles are merged before their children, so child keys override
  matching parent keys" (`config/src/permissions_toml.rs:33-39`). That is a **third composition
  axis** — layer precedence, then name-keyed merge, then declaration-graph inheritance.
- `permissions.*.network.domains` keys are host-normalized before merging (§2.4), so
  `Example.COM` and `example.com` are one entry rather than two.
- Admin `requirements.toml` then _constrains_ the result: `Constrained<T>` wraps a value with a
  validator and an optional normalizer, and an out-of-range value produces
  `ConstraintError::InvalidValue` naming the requirement source rather than being silently
  overridden (`config/src/constraint.rs:9-17`, `:57-66`).

### 3.4 Hooks — per-layer union, plus a user-only enable/disable lane

Hooks live under a `[hooks]` key in `config.toml`, so you would expect them to ride the merge. They
do not. Discovery iterates layers low-to-high and reads **each layer's own unmerged config**:

```rust
let hook_value = layer.config.get("hooks")?.clone();     // hooks/src/engine/discovery.rs:384
```

Each layer additionally contributes its `.codex/hooks.json`, keyed by
`hooks_config_folder()` — which, for linked git worktrees, is redirected to the root checkout's
folder so worktree-local hooks cannot silently differ (`config/src/state.rs:233-243`). Everything
found is appended into one ordered handler list (`hooks/src/engine/discovery.rs:126-181`). Two
representations in the same layer produce a warning, not a merge
(`hooks/src/engine/discovery.rs:150-159`).

Separately, `hooks.state.<key>.enabled` — the toggle that turns an individual discovered hook off —
is read **only from `User` and `SessionFlags` layers** and accumulated in layer order
(`hooks/src/config_rules.rs:23-29`). A project or system layer cannot disable a hook.

Admins get a kill switch that is deliberately _not_ a config key: top-level
`allow_managed_hooks_only = true` in `requirements.toml` drops user, project, and session hooks
while keeping managed ones, and "this setting is only supported in `requirements.toml`; putting it
in `config.toml` does not enable managed-hooks-only mode" (`.repos/codex/docs/config.md:9-15`,
enforced at `hooks/src/engine/discovery.rs:105-112`).

### 3.5 Exec-policy `.rules` — per-layer file union, then an overlay

Every layer that has a config folder contributes `<folder>/rules/*` files, collected low-to-high
"so that higher-precedence layers can override rules defined in lower-precedence ones", parsed into
one policy (`core/src/exec_policy.rs:641-660`). The admin requirements policy is then applied on
top via `policy.merge_overlay(...)` (`core/src/exec_policy.rs:694`). A loader flag can drop user and
project rule files wholesale (`core/src/exec_policy.rs:649-655`).

### 3.6 Skills — discovery scoped by layer kind, enablement scoped to user/session

Skill _roots_ are derived from the layer stack, but each layer kind maps to a different scope tag
and a different directory, and four layer kinds contribute nothing at all
(`ext/skills/src/host_roots.rs:73-129`):

| Layer                                                               | Roots contributed                                                        | Scope tag         |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------ | ----------------- |
| `Project`                                                           | `<.codex>/skills`                                                        | `Repo`            |
| `User`                                                              | `$CODEX_HOME/skills` (deprecated), `~/.agents/skills`, system cache root | `User` / `System` |
| `System`                                                            | `/etc/codex/skills`                                                      | `Admin`           |
| Packaged, MDM, EnterpriseManaged, SessionFlags, both legacy managed | _(nothing)_                                                              | —                 |

Skill _enablement_ (`skills.config`, a list of `{path|name, enabled}` selectors) is read **only from
`User` and `SessionFlags` layers**, accumulated in layer order with same-selector replacement, then
applied in order so later rules win (`config/src/skills_config.rs:150-185`, `:94-125`). Project,
system, and managed layers cannot enable or disable a skill. Meanwhile `skills.bundled.enabled` — a
different key in the same table — _is_ read from the fully merged effective config
(`config/src/skills_config.rs:129-146`). Two keys, one table, two different scope sets.
