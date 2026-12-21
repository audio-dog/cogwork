# Settings pages catalog: the model picker and the effort control

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

This file describes one shared control: the model picker with the effort control beside it (SP-D6). The rows of the pages cite it and do not repeat it. Five settings use it: "Model" (Threads and Projects), "Fallback model", "Text generation model", and the writer model of Source control & issues (a different catalog file).

How to read the tables:

- **Harness** = the agent program that runs a model (Claude, Codex, Cursor).
- **Effort** = how much the model thinks before it answers. Each Harness has its own list of levels.
- **Source.** A t3code path is below `.repos/t3code/apps/web/src/components/`. The prototype file is in parentheses, below `apps/desktop/src/renderer/src/components/`. `composer-model` = `layout-prototype-composer-model.tsx` (the picker of the chat composer, tickets #1535 and #1536). `model-picker` = `settings-prototype-page-model-picker.tsx`.
- **State.** W = works in the prototype. S = shown only.
- Sizes are Tailwind units from the code. One unit is 0.25rem.
- More rows (SP-MP-48 to SP-MP-71) are in `settings-pages-catalog-model-picker-audit-additions.md`.

## The parts of this file

The file is in parts, because one file has a size limit.

| Part                                                                                                                    | Holds                                                                                                                                         | Rows                |
| ----------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| [settings-pages-catalog-model-picker-sp-mp-1-to-sp-mp-22](./settings-pages-catalog-model-picker-sp-mp-1-to-sp-mp-22.md) | The control in a row; The model trigger; The popover; The Harness rail; The search and the model list                                         | SP-MP-1 to SP-MP-22 |
| [settings-pages-catalog-model-picker-sp-mp-23-to-sp-q207](./settings-pages-catalog-model-picker-sp-mp-23-to-sp-q207.md) | The effort control; The build must also make (not in the prototype); Different from t3code, on purpose; Left out; Accepted with the prototype | SP-MP-23 to SP-Q207 |
| [settings-pages-catalog-model-picker-sp-mp-47](./settings-pages-catalog-model-picker-sp-mp-47.md)                       | Answered: the questions that were open                                                                                                        | SP-MP-47            |
