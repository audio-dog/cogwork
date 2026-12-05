## 2. Codex: the default merge rule

`merge_toml_values` is a plain recursive merge (`config/src/merge.rs:57`, `config/src/merge.rs:94-120`):

```rust
if let TomlValue::Table(overlay_table) = overlay
    && let TomlValue::Table(base_table) = base { … recurse per key … }
else { *base = normalized_with_key_aliases(overlay, path); }
```

The consequences are worth stating precisely:

- **Tables merge key-by-key, recursively, at unbounded depth.** A project layer that sets only
  `mcp_servers.foo.env.TOKEN` keeps the user layer's `mcp_servers.foo.command`.
- **Arrays do not union. They replace.** Arrays are not tables, so they take the `else` branch.
  The test `shell_environment_policy_legacy_array_overlay_replaces_legacy_array`
  (`config/src/merge_tests.rs:302-319`) asserts exactly this, and a comment states it as policy:
  "Legacy arrays already replace wholesale" (`config/src/merge.rs:133`).
- **Scalars replace.** Same branch.

So the base rule _is_ uniform: "tables merge, leaves replace". Where per-key behaviour appears, it
appears as four special cases inside the merge function itself:

1. **Key aliasing.** Legacy key names are normalized to canonical ones on both sides before merging,
   so a legacy name in one layer and the canonical name in another are treated as the same key
   (`config/src/merge.rs:97-99`, tests at `config/src/merge_tests.rs:12`, `:82`, `:104`).
2. **`features.multi_agent_v2`** may be a boolean in one layer and a table in another; the merge
   promotes/folds between the two representations rather than clobbering
   (`config/src/merge.rs:78-92`).
3. **`shell_environment_policy`** has two mutually exclusive filter representations (`filters` map
   vs legacy `exclude`/`include_only` arrays). An overlay that picks one representation _deletes_
   the other's fields from the base rather than reconciling them (`config/src/merge.rs:135-155`).
4. **Key normalization before comparison** for two specific paths: `permissions.*.network.domains`
   keys are host-normalized, and `shell_environment_policy.filters` keys are lower-cased, so that
   `FOO_*` in one layer and `foo_*` in another merge instead of coexisting
   (`config/src/merge.rs:100-107`, `config/src/merge.rs:177-197`).

None of these four is a "lists union" rule. **Codex has no config key anywhere whose arrays union
across layers under `merge_toml_values`.**
