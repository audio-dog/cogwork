## 5. Codex: the second stack (`requirements.toml`)

Admin policy is _not_ just a high-precedence config layer. It is a parallel stack composed by
`compose_requirements` from system `/etc/codex/requirements.toml`, cloud bundle requirements, legacy
`managed_config.toml` reinterpreted as requirements, and macOS managed preferences, in that order
(`config/src/loader/mod.rs:90-104`, `:236-249`). Its composition rules are documented at the top of
the file and are explicitly _not_ uniform (`config/src/requirements_layers/stack.rs:1-15`):

> Most fields use the same TOML-level merge policy as config … A few fields carry domain-specific
> meaning that raw TOML replacement would break:
>
> - `remote_sandbox_config` is evaluated within each layer before merging.
> - `rules.prefix_rules` append high-priority rules first.
> - `hooks` append high-priority event groups first while failing closed on active managed-dir conflicts.
> - `permissions.filesystem.deny_read` is a high-priority-first union across layers.
> - `auto_review.required_on_models` is a high-priority-first union across layers.

The composed requirements are then applied to the merged config as **constraints, not overrides**:
allowlists that disable non-matching MCP servers (§3.1), `Constrained<T>` validators that reject
out-of-range values with a message naming the source (§3.3), and an exec-policy overlay (§3.5).
Composition conflicts between two requirements layers are hard errors naming both sources
(`config/src/requirements_layers/stack.rs:43-51`).

**(inference)** This is the single most transferable design idea in the Codex config system: _admin
policy that expresses a bound is a different kind of thing from user config that expresses a
choice, and folding it into the same precedence ladder loses the ability to say "your value was
rejected because of X" instead of silently replacing it._
