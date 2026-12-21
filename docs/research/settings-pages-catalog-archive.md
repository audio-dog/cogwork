# Settings pages catalog: Archive

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

How to read the tables:

- To **archive** a thread is to take it out of the sidebar and keep its history. This page lists the archived threads. A person can put one back (unarchive) or delete it. The page has no setting.
- **Source.** `S/` = `.repos/t3code/apps/web/src/components/settings/`. The prototype file is in parentheses: `archive` = `settings-prototype-page-archive.tsx`, `archive-data` = `settings-prototype-page-archive-data.ts`, in `apps/desktop/src/renderer/src/components/`.
- **State.** W = works in the prototype (in memory). S = shown only.
- The page has no "Prototype option" control.
- Files of this part: this file (the item rows, SP-AR-1 to SP-AR-24 and SP-AR-41 to SP-AR-47) and `settings-pages-catalog-archive-notes.md` (the build must also make, different from t3code, left out, accepted, still open: SP-AR-25 to SP-AR-40 and SP-AR-48 to SP-AR-56). An independent audit added SP-AR-41 to SP-AR-56 on 2026-12-18.

## The parts of this file

The file is in parts, because one file has a size limit.

| Part                                                                                                            | Holds                                                                                                                | Rows                 |
| --------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- | -------------------- |
| [settings-pages-catalog-archive-sp-ar-1-to-sp-ar-43](./settings-pages-catalog-archive-sp-ar-1-to-sp-ar-43.md)   | Archive; One section for each Project; The delete dialog; More facts of the list and the dialog (added by the audit) | SP-AR-1 to SP-AR-43  |
| [settings-pages-catalog-archive-sp-ar-44-to-sp-ar-24](./settings-pages-catalog-archive-sp-ar-44-to-sp-ar-24.md) | More facts of the list and the dialog (added by the audit); Archived threads (the empty state)                       | SP-AR-44 to SP-AR-24 |
