# Settings pages catalog: Threads

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

Parts of this page in other files: the section "Snooze" is in `settings-pages-catalog-threads-snooze.md`. The sections "Auto-settle" and "Text generation" are in `settings-pages-catalog-threads-auto-settle-text-generation.md`. The lists "The build must also make", "Different from t3code", "Left out", "Accepted" and "Still open" are in `settings-pages-catalog-threads-notes.md`. The model picker and the effort control (SP-MP-…) are in `settings-pages-catalog-model-picker.md`. The rows of the audit (SP-TH-119 and up) are in `settings-pages-catalog-threads-audit-additions.md`. The shared frame (SP-FR-…) is in `settings-pages-catalog-frame*.md`.

How to read the tables:

- **Source.** `S/` = `.repos/t3code/apps/web/src/components/settings/`. The prototype file is in parentheses: `threads`, `threads-data`, `threads-rows` are `settings-prototype-page-<name>` in `apps/desktop/src/renderer/src/components/`. `row` = `settings-prototype-row.tsx`. `layout` = `settings-prototype-layout.tsx`.
- **Setting.** `machine` = one value for the machine. `machine+Project` = a Project can override it. `machine+Project+Project file` = the Project file (`.cogwork/settings.jsonc`) can hold it too. PF-04 and PF-05 decide the Project file: of this page it holds only `threads.workspace`. The prototype code also accepts each other key that a Project can override, but not `threads.permissions` (SP-TH-102): the Setting column gives the decided scope.
- **State.** W = works in the prototype (the value is kept in memory). S = shown only. No setting of this page has an effect on a thread or a Run in the prototype: the build must make each effect real.
- The words are the words of the accepted set "t3code words". The words "Prototype option" and "Prototype: …" are not product words.

## The parts of this file

The file is in parts, because one file has a size limit.

| Part                                                                                                            | Holds                                                                                       | Rows                 |
| --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- | -------------------- |
| [settings-pages-catalog-threads-sp-th-1-to-sp-th-16](./settings-pages-catalog-threads-sp-th-1-to-sp-th-16.md)   | Threads; What each setting row of this page has (the shared row); New projects; New threads | SP-TH-1 to SP-TH-16  |
| [settings-pages-catalog-threads-sp-th-17-to-sp-th-36](./settings-pages-catalog-threads-sp-th-17-to-sp-th-36.md) | New threads; Usage limits; Threads; Restarts                                                | SP-TH-17 to SP-TH-36 |
