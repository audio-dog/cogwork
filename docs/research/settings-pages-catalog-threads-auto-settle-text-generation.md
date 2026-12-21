# Settings pages catalog: Threads, the sections "Auto-settle" and "Text generation"

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

The first sections of the page are in `settings-pages-catalog-threads.md`. That file explains the columns and the shared row (SP-TH-1 to SP-TH-6: layout, reset button, read-only states, problem text). The model picker (SP-MP-…) is in `settings-pages-catalog-model-picker.md`. Rows of the audit are in `settings-pages-catalog-threads-audit-additions.md`. SP-TH-1 to SP-TH-6 point at the frame rows (SP-FR-…).

`S/` = `.repos/t3code/apps/web/src/components/settings/`. Prototype files in parentheses: `threads`, `threads-data`, `threads-rows` are `settings-prototype-page-<name>`; `row` and `layout` are `settings-prototype-<name>.tsx`.

## The parts of this file

The file is in parts, because one file has a size limit.

| Part                                                                                                                                                                    | Holds                                 | Rows                 |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- | -------------------- |
| [settings-pages-catalog-threads-auto-settle-text-generation-sp-th-58-to-sp-th-73](./settings-pages-catalog-threads-auto-settle-text-generation-sp-th-58-to-sp-th-73.md) | Auto-settle; Threads; Text generation | SP-TH-58 to SP-TH-73 |
| [settings-pages-catalog-threads-auto-settle-text-generation-sp-th-74-to-sp-th-77](./settings-pages-catalog-threads-auto-settle-text-generation-sp-th-74-to-sp-th-77.md) | Text generation                       | SP-TH-74 to SP-TH-77 |
