# Settings pages catalog: Appearance, interface

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

Notes for the reader:

- This file has the section "Interface" of the Appearance page, without the dialog "Sidebar thread rows". The dialog is in `settings-pages-catalog-appearance-sidebar-rows.md`. The other tables of the page are in `settings-pages-catalog-appearance.md`.
- Short forms in the Source column. `AP` = t3code `apps/web/src/components/settings/AppearanceSettingsPanel.tsx`. `P:` = a prototype file in `apps/desktop/src/renderer/src/components/`, without the prefix `settings-prototype-`. Each row of this file is in `P:page-appearance-interface.tsx` and `P:page-appearance-data.ts` if the Source column does not name a different file.
- The page has no Project selector. Each setting is for the machine only.
- The shared parts (page heading, section, row, reset, read-only state, problems, search jump, switch, select, "Advanced" fold) are in the frame catalog, IDs `SP-FR-`: the list of IDs is at the top of `settings-pages-catalog-appearance.md`.
- State W means: the control works, and the prototype keeps the value in its model of `settings.jsonc`. No setting changes the look of the app in the prototype.

## The parts of this file

The file is in parts, because one file has a size limit.

| Part                                                                                                                                      | Holds                                                                        | Rows                 |
| ----------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | -------------------- |
| [settings-pages-catalog-appearance-interface-sp-ap-25-to-sp-ap-35](./settings-pages-catalog-appearance-interface-sp-ap-25-to-sp-ap-35.md) | Interface; Appearance                                                        | SP-AP-25 to SP-AP-35 |
| [settings-pages-catalog-appearance-interface-sp-ap-36-to-sp-ap-56](./settings-pages-catalog-appearance-interface-sp-ap-36-to-sp-ap-56.md) | Interface                                                                    | SP-AP-36 to SP-AP-56 |
| [settings-pages-catalog-appearance-interface-sp-ap-57-to-sp-ap-63](./settings-pages-catalog-appearance-interface-sp-ap-57-to-sp-ap-63.md) | Interface; Facts about the "Thread details" menu that the code does not show | SP-AP-57 to SP-AP-63 |
