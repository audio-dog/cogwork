# Settings pages catalog: General

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

Notes for the reader:

- Short forms in the Source column. `SP` = t3code `apps/web/src/components/settings/SettingsPanels.tsx`. `P:` = a prototype file in `apps/desktop/src/renderer/src/components/`, without the prefix `settings-prototype-` (for example `P:row.tsx` is `settings-prototype-row.tsx`).
- Each setting of this page is for the machine only. The page has no Project selector, and a Project cannot override a row.
- The key in the Setting column is the key of the prototype. The build can change the key names.
- State W means: the control works, and the prototype keeps the value in its model of `settings.jsonc`. No setting of the prototype changes the app outside the Settings pages. The table "The build must also make" gives the real effect for each one.
- "Search words" are hidden words. The settings search finds the row by its title and by these words.
- The shared parts (page heading, section, row, reset, read-only state, problems, search jump, controls, "Advanced" fold, "Files" rows) are in the frame catalog: files `settings-pages-catalog-frame*.md`, IDs `SP-FR-`. The rows SP-GE-1 to SP-GE-13 are only pointers to them. Where a pointer and the frame catalog differ, the frame catalog is right.
- Settled on 2026-12-18: the words of set A (SP-D15) and problem display A (SP-D16). This file has no row for a rejected variant.

## The parts of this file

The file is in parts, because one file has a size limit.

| Part                                                                                                            | Holds                                                                                                                        | Rows                 |
| --------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | -------------------- |
| [settings-pages-catalog-general-sp-ge-1-to-sp-ge-25](./settings-pages-catalog-general-sp-ge-1-to-sp-ge-25.md)   | General; Pointers to the frame catalog (the parts that all four pages share); Notifications; Sidebar; Confirmations; Display | SP-GE-1 to SP-GE-25  |
| [settings-pages-catalog-general-sp-ge-26-to-sp-ge-34](./settings-pages-catalog-general-sp-ge-26-to-sp-ge-34.md) | Display; Background activity; Files; General                                                                                 | SP-GE-26 to SP-GE-34 |
