# Settings pages catalog: Appearance, custom themes

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

Notes for the reader:

- This file comes from the audit of 2026-12-18. It continues "The build must also make" of `settings-pages-catalog-appearance.md` for two features: ST-07 (add a theme from a file or from JSON) and ST-08 (make and edit a theme).
- **The prototype does not show these parts.** "Create theme", "Duplicate theme" and "Add theme" open a dialog with one line of text (SP-AP-23, SP-AP-24). The prototype has no custom theme, so it has no card for one.
- **A separate prototype decides their look.** The map holds "Custom themes" as not yet specified. The rows here are a list of the features that a person gets in t3code, with the exact titles. They are not a layout to copy. The spec of the build must not treat a row as a decision on the look.
- Each row is read in the t3code source, at the path in the Source column (folder `apps/web/src/components/settings/`). No agent ran t3code. Cogwork words: "Cogwork" in place of "T3 Code".
- The Feature column gives ST-07 or ST-08.

## The parts of this file

The file is in parts, because one file has a size limit.

| Part                                                                                                                                                  | Holds                                                                   | Rows                   |
| ----------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- | ---------------------- |
| [settings-pages-catalog-appearance-custom-themes-sp-ap-198-to-sp-ap-219](./settings-pages-catalog-appearance-custom-themes-sp-ap-198-to-sp-ap-219.md) | The theme editor (ST-08); The dialog "Add a theme" (ST-07)              | SP-AP-198 to SP-AP-219 |
| [settings-pages-catalog-appearance-custom-themes-sp-ap-220-to-sp-ap-229](./settings-pages-catalog-appearance-custom-themes-sp-ap-220-to-sp-ap-229.md) | The dialog "Add a theme" (ST-07); Cards of custom themes (ST-07, ST-08) | SP-AP-220 to SP-AP-229 |
