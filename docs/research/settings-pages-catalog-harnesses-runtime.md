# Settings pages catalog: Harnesses

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

This file has the editor sections "Runtime" and "Environment". The words and short forms are in `settings-pages-catalog-harnesses.md`.

Runtime fields for each Harness, in the order of the editor:

| Harness | Fields in the editor                                                                                      | Fields in the step "Config" of the dialog "Add account"                         |
| ------- | --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Codex   | "Binary path", "CODEX_HOME path", "Launch arguments"                                                      | "Binary path", "Launch arguments"                                               |
| Claude  | "Binary path", "CLAUDE_CONFIG_DIR path", "Auto-compact after", "Compact idle threads", "Launch arguments" | "Binary path", "Auto-compact after", "Compact idle threads", "Launch arguments" |
| Cursor  | none; the section "Runtime" does not show                                                                 | "Cursor API key" only                                                           |

## The parts of this file

The file is in parts, because one file has a size limit.

| Part                                                                                                                                    | Holds                                                                                  | Rows                   |
| --------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | ---------------------- |
| [settings-pages-catalog-harnesses-runtime-sp-ha-120-to-sp-ha-138](./settings-pages-catalog-harnesses-runtime-sp-ha-120-to-sp-ha-138.md) | Editor: section "Runtime" (Codex and Claude); Editor: section "Environment"; Harnesses | SP-HA-120 to SP-HA-138 |
| [settings-pages-catalog-harnesses-runtime-sp-ha-139-to-sp-ha-144](./settings-pages-catalog-harnesses-runtime-sp-ha-139-to-sp-ha-144.md) | Editor: section "Environment"                                                          | SP-HA-139 to SP-HA-144 |
