# Settings pages catalog: Appearance, typography

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

Notes for the reader:

- This file has the section "Typography" of the Appearance page. The other tables of the page are in `settings-pages-catalog-appearance.md`.
- Short forms. `TY` = t3code `apps/web/src/components/settings/TypographySettings.tsx`. `P:typo` = `settings-prototype-page-appearance-typography.tsx`, `P:data` = `settings-prototype-page-appearance-data.ts`, `P:icon` = `settings-prototype-page-appearance-file-icon.tsx`, in `apps/desktop/src/renderer/src/components/`.
- Each setting is for the machine only. The shared parts (row, reset, read-only state, problems, select, switch, fold) are in the frame catalog, IDs `SP-FR-`: the list is at the top of `settings-pages-catalog-appearance.md`.
- A "font row" is a row with two controls: a font picker (for the font family) and a size select. A font family value of `""` (empty) means "the default font".
- State W means: the control works, the prototype keeps the value in its model of `settings.jsonc`, and the previews of this section use it. No setting changes the fonts of the app in the prototype.

## The parts of this file

The file is in parts, because one file has a size limit.

| Part                                                                                                                                            | Holds      | Rows                   |
| ----------------------------------------------------------------------------------------------------------------------------------------------- | ---------- | ---------------------- |
| [settings-pages-catalog-appearance-typography-sp-ap-123-to-sp-ap-135](./settings-pages-catalog-appearance-typography-sp-ap-123-to-sp-ap-135.md) | Typography | SP-AP-123 to SP-AP-135 |
| [settings-pages-catalog-appearance-typography-sp-ap-136-to-sp-ap-149](./settings-pages-catalog-appearance-typography-sp-ap-136-to-sp-ap-149.md) | Typography | SP-AP-136 to SP-AP-149 |
| [settings-pages-catalog-appearance-typography-sp-ap-150-to-sp-ap-155](./settings-pages-catalog-appearance-typography-sp-ap-150-to-sp-ap-155.md) | Typography | SP-AP-150 to SP-AP-155 |
