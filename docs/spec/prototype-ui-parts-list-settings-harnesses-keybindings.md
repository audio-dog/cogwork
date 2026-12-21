# Settings pages: Harnesses, Keybindings, Model

This file is one part of the list of ticket #1771. The index is [prototype-ui-parts-list.md](./prototype-ui-parts-list.md). It gives the terms and the counts.

Scope of this file: `settings-prototype-page-harnesses*.tsx`, `settings-prototype-page-keybindings*.tsx`, `settings-prototype-page-model-picker.tsx` (16 files, ticket #1739).

Four rows below pass `title={<label htmlFor=…>}` to the shared `SettingsRow` of `settings-prototype-layout.tsx` (a fifth is `LinearTrackerRow` of the Source control page). That row puts the title in an `<h3>`, so the result is a `<label>` in a heading with no class of its own. The clean swap makes the shared row a `Field` first.

## The parts of this file

The file is in parts, because one file has a size limit.

| Part                                                                                                                                          | Holds                                                                                     | Rows |
| --------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ---- |
| [prototype-ui-parts-list-settings-harnesses-keybindings-harnesses](./prototype-ui-parts-list-settings-harnesses-keybindings-harnesses.md)     | Harnesses                                                                                 | —    |
| [prototype-ui-parts-list-settings-harnesses-keybindings-keybindings](./prototype-ui-parts-list-settings-harnesses-keybindings-keybindings.md) | Keybindings; Model; Scroll regions; Looked at, and a part does not fit; Files with no row | —    |
