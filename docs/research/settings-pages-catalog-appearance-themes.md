# Settings pages catalog: Appearance, colors and themes

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

Notes for the reader:

- The Appearance page has three sections, in this sequence: "Colors & themes" (this file), "Interface" (`settings-pages-catalog-appearance-interface.md` and `settings-pages-catalog-appearance-sidebar-rows.md`), "Typography" (`settings-pages-catalog-appearance-typography.md`). The other tables of the page are in `settings-pages-catalog-appearance.md`.
- Short forms in the Source column. `TS` = t3code `apps/web/src/components/settings/ThemeSettings.tsx`. `AP` = t3code `apps/web/src/components/settings/AppearanceSettingsPanel.tsx`. `P:` = a prototype file in `apps/desktop/src/renderer/src/components/`, without the prefix `settings-prototype-`.
- The page has no Project selector. Each thing on it is for the machine only.
- The shared parts (page heading, section, row, reset, read-only state, problems, search jump, switch, select, "Advanced" fold) are in the frame catalog, IDs `SP-FR-`: the list of IDs is at the top of `settings-pages-catalog-appearance.md`.
- "Theme owner" is the theme that a mode uses. There are two owners: one for light mode and one for dark mode. They can be different themes.
- The color scheme and the two theme owners are local state of the page in the prototype. They go back to the start values when the person leaves the page, and they do not change the colors of the app. State W here means only: the control answers as the row says.

## The parts of this file

The file is in parts, because one file has a size limit.

| Part                                                                                                                                | Holds                                                                              | Rows                 |
| ----------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | -------------------- |
| [settings-pages-catalog-appearance-themes-sp-ap-1-to-sp-ap-15](./settings-pages-catalog-appearance-themes-sp-ap-1-to-sp-ap-15.md)   | Colors & themes                                                                    | SP-AP-1 to SP-AP-15  |
| [settings-pages-catalog-appearance-themes-sp-ap-16-to-sp-ap-24](./settings-pages-catalog-appearance-themes-sp-ap-16-to-sp-ap-24.md) | Colors & themes; What a person sees after each action (a check list for the build) | SP-AP-16 to SP-AP-24 |
