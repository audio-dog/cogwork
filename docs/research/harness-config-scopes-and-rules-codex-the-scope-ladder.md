## 1. Codex: the scope ladder

Codex assigns every configuration source an integer precedence; higher wins. The enum and its
scores are the authoritative statement (`.repos/codex/codex-rs/config/src/config_layer_source.rs:33-51`):

| Precedence | `ConfigLayerSource`               | Where it comes from                                                                                   |
| ---------- | --------------------------------- | ----------------------------------------------------------------------------------------------------- |
| −10        | `PackagedDefaults`                | `defaults.toml` embedded in the binary, or an override path (`config/src/loader/mod.rs:165`)          |
| 0          | `Mdm`                             | macOS managed preferences                                                                             |
| 10         | `System`                          | `/etc/codex/config.toml`, or `%ProgramData%\OpenAI\Codex\config.toml` (`config/src/loader/mod.rs:61`) |
| 15         | `EnterpriseManaged`               | cloud config bundle fragments                                                                         |
| 20         | `User`                            | `$CODEX_HOME/config.toml`                                                                             |
| 21         | `User { profile: Some(_) }`       | `$CODEX_HOME/<name>.config.toml`, selected by `--profile`                                             |
| 25         | `Project`                         | each `.codex/config.toml` from project root down to cwd                                               |
| 30         | `SessionFlags`                    | `-c key=value` / `--config` CLI overrides                                                             |
| 40         | `LegacyManagedConfigTomlFromFile` | `managed_config.toml` (being phased out)                                                              |
| 50         | `LegacyManagedConfigTomlFromMdm`  | MDM-delivered `managed_config.toml` (being phased out)                                                |

The loader's own doc comment restates this in prose and adds the sub-structure of the project tier
(`config/src/loader/mod.rs:105-119`):

> - package: optional default configuration supplied with the Codex package
> - admin: managed preferences (\*)
> - system `/etc/codex/config.toml` …
> - cloud: enterprise-managed cloud config bundle fragments
> - user `${CODEX_HOME}/config.toml`
> - profile `${CODEX_HOME}/<name>.config.toml`, when selected
> - cwd `${PWD}/config.toml` (loaded but disabled when the directory is untrusted)
> - tree: parent directories up to root looking for `./.codex/config.toml` …
> - repo: `$(git rev-parse --show-toplevel)/.codex/config.toml` …
> - runtime: e.g., --config flags, model selector in UI

Two notes on that comment. First, it says `${PWD}/config.toml`, but the code only ever looks for
`<dir>/.codex/config.toml` — there is no bare `config.toml` in cwd
(`config/src/loader/mod.rs:1502`). Second, **the project tier is not one layer but N**: discovery
walks from `cwd` up to the project root, reverses, and emits one `Project` layer per directory that
contains a `.codex/` folder, "ordered in _increasing_ precedence, starting from folders closest to
`project_root` … to those closest to `cwd`" (`config/src/loader/mod.rs:1422-1425`,
`config/src/loader/mod.rs:1484-1502`). Layers with equal precedence keep insertion order, so nearer
directories win. Missing `config.toml` files still emit an _empty_ project layer, because the
`.codex/` folder itself matters for skills, rules, and hooks discovery
(`config/src/loader/mod.rs:1576-1585`).

The official docs give a shortened five-item version of the same ladder
(<https://learn.chatgpt.com/docs/config-file/config-advanced>): system defaults → user config →
profile overlay → project config → CLI flags. The published list omits MDM, cloud, and the two
legacy managed layers.

Layers are stored lowest-first and folded in order; disabled layers (untrusted projects) are
skipped when computing the effective config (`config/src/state.rs:454-460`, `config/src/state.rs:477`).
Codex also records per-key provenance so the UI can say which layer won a given key
(`config/src/state.rs:466`).
