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

## The shared control

### The control in a row

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-MP-1 | The control group, at the right side of a setting row | none | The model trigger first, then the effort button. The two are in one line with a gap of 1.5. They align to the end and wrap when the row is narrow. | not a setting: layout | SP-D6 | `settings/ProjectDefaultsSettings.tsx:139-221` (model-picker) | W |
| SP-MP-2 | The control group when the row is read-only | The tooltip of the row (see the page rows) | The full group does not react (inert), has 50% opacity, and one tooltip gives the reason. The popover and the menu cannot open. | not a setting | ADR 0062 | Cogwork (`settings-prototype-row.tsx`) | W |

### The model trigger

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-MP-3 | Trigger button of the picker | The short name of the model: "Opus 5", "Sonnet 5.5", "Haiku 5", "GPT-5.6", "GPT-5.6 mini", "Composer 2.5". For a value that is not a model of the picker, the label of the value: "Automatic", "None", "OpenCode · big-pickle". | A small outline button. The name truncates at a width of 56. A click opens the popover. | The model setting of the row. The stored value is `<harness>:<model>`, for example `claude:opus`. | MO-01, SP-D6 | `chat/ProviderModelPicker.tsx` (model-picker) | W |
| SP-MP-4 | Harness icon at the start of the trigger | none | The glyph of the Harness of the model. It does not show for "Automatic", "None" and a model that the picker does not have. | not a setting | SP-D6 | `chat/ProviderModelPicker.tsx` (model-picker) | W |
| SP-MP-5 | Chevron-down icon at the end of the trigger | none | Always shows. The trigger of the chat composer has no chevron and has the effort label in it: the Settings trigger does not. | not a setting | SP-D6 | Cogwork (model-picker) | W |
| SP-MP-6 | Aria label of the trigger | "{title of the setting}: {shown name}", for example "Model: Automatic", "Fallback model: None", "Text generation model: GPT-5.6 mini" | It changes with the value. | not a setting | SP-D6 | Cogwork (model-picker) | W |

### The popover

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-MP-7 | Popover of the picker | none | It opens below the trigger, aligned to the end of the trigger. No padding. Height 86.5 (21.625rem). Two columns: the Harness rail (width 11) and the model list (width 79). It has no effort column and no Permissions footer: those are parts of the composer picker only. | not a setting | SP-D6 | `chat/ProviderModelPicker.tsx` (model-picker, composer-model) | W |
| SP-MP-8 | The tab that shows when the popover opens | none | The tab of the Harness of the current model. For "Automatic", "None" or a model that the picker does not have: the tab "Favorites". | not a setting: window state | SP-D6 | `chat/ProviderModelPicker.logic.ts` (model-picker) | W |
| SP-MP-9 | What closes the popover | none | (1) A click on a model row, or Enter on the highlighted row: the value is saved and the popover closes. (2) A click outside. (3) Escape. A click on a star does not close it. A click on a rail button does not close it. On each close, the tab goes back to the tab of the current model and the search text is cleared. | not a setting | SP-D6 | `chat/ProviderModelPicker.tsx` (model-picker) | W |
| SP-MP-10 | No item for "Automatic" or "None" in the list | none | The list has only real models. A person goes back to "Automatic" (Model) or "None" (Fallback model) with the reset button of the row. | not a setting | SP-D6 | Cogwork (model-picker) | W |

### The Harness rail

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-MP-11 | Rail, the left column of the popover | Aria label of the navigation: "Providers" | A column of square icon buttons with a gap of 1 and padding of 1, on a light muted background. | not a setting | SP-D6 | `chat/ModelPickerSidebar.tsx` (composer-model) | W |
| SP-MP-12 | Rail button "Favorites" | Aria label and tooltip: "Favorites" | A filled star icon. First in the rail. A click shows the favourite models and clears the search text. `aria-pressed` is true when it is the open tab. The tooltip shows at the left of the button, 8px away. | not a setting | SP-D6 | `chat/ModelPickerSidebar.tsx` (composer-model) | W |
| SP-MP-13 | Separator line in the rail | none | A thin line below "Favorites". | not a setting | SP-D6 | `chat/ModelPickerSidebar.tsx` (composer-model) | W |
| SP-MP-14 | One rail button for each Harness | Aria label and tooltip: "Claude", "Codex", "Cursor" | The glyph of the Harness. Order: Claude, Codex, Cursor. A click shows the models of that Harness and clears the search text. `aria-pressed` and the tooltip are as in SP-MP-12. | not a setting: the list comes from the Harness accounts | SP-D6, MO-01 | `chat/ModelPickerSidebar.tsx` (composer-model) | W |
| SP-MP-15 | Mark of the open tab | none | A small vertical bar in the primary colour at the right edge of the selected rail button (height 5, width 3px, rounded). | not a setting | SP-D6 | `chat/ModelPickerSidebar.tsx` (composer-model) | W |

### The search and the model list

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-MP-16 | Search field at the top of the list | Placeholder: "Search models..." Aria label: "Search models" | An input with no box, only a line below it. No chevron button. It has the focus when the popover opens (the list is a combobox). | not a setting: window state | SP-D6 | `chat/ModelPickerContent.tsx` (composer-model) | W |
| SP-MP-17 | Search behaviour | none | The text is trimmed and compared without case. With text: the list shows each model of each Harness whose name contains the text. The open tab is ignored. With no text: the list shows the models of the open tab. | not a setting | SP-D6 | `chat/ModelPickerContent.tsx` (composer-model) | W |
| SP-MP-18 | Model row | The model name. For a screen reader: ", {Harness name}" after it. | The Harness glyph, the name (truncates), and the star. Minimum height 8. The pointer is a hand. The first row is highlighted when the list shows. The arrow keys move the highlight, and Enter picks the row. The row of the current model is the selected item of the combobox. | not a setting | SP-D6, MO-01 | `chat/ModelListRow.tsx` (composer-model) | W |
| SP-MP-19 | The list of the tab "Favorites" | none | The favourite models, in the order Claude, Codex, Cursor and then the order of the Harness list. Not in the order in which the person added them. | not a setting | SP-D6 | `chat/ModelPickerContent.tsx` (composer-model) | W |
| SP-MP-20 | Star button on a model row | Aria label and tooltip: "Add to favorites" or "Remove from favorites" | A very small ghost icon button. A favourite: a filled star in the warning colour, always visible. Not a favourite: an outline star that shows only when the pointer is on the row or the row is highlighted. A click changes the state and does not pick the model. | not a setting in the prototype: a list in app state, shared with the chat composer. First value: "Opus 5", "GPT-5.6". | SP-D6 | `chat/ModelListRow.tsx` (composer-model) | W |
| SP-MP-21 | Empty text of the list | "No favorites yet" (tab "Favorites", no search text). "No models found" (each other case). | Centred, small, muted, below the list area. | not a setting | SP-D6 | `chat/ModelPickerContent.tsx` (composer-model) | W |
| SP-MP-22 | The models of the prototype (a fixture) | Claude: "Opus 5", "Sonnet 5.5", "Haiku 5". Codex: "GPT-5.6", "GPT-5.6 mini". Cursor: "Composer 2.5". | A fixed list. The build reads the models from the Harness accounts. The value "OpenCode · big-pickle" is valid in the file but is not in the picker: it shows the case of a Harness that is turned off. | not a setting: fixture | MO-01 | Cogwork (`settings-prototype-page-model-picker-data.ts`) | S |

### The effort control

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-MP-23 | Effort button, after the model trigger | The label of the current level: "Low", "Medium", "High", "Max" (Claude) or "Extra High" (Codex, for the value `max`). "Effort" when the stored level is not a level of the Harness. | A small outline button with a gauge icon at the start. A click opens the menu. | The effort setting of the row: `threads.defaultModelEffort` (default `medium`), `threads.fallbackModelEffort` (default `medium`), `threads.textGenerationEffort` (default `low`). Values: `low`, `medium`, `high`, `max`. The scope is the scope of its model setting. | MO-07, SP-D6 | `chat/TraitsPicker.tsx` (model-picker) | W |
| SP-MP-24 | When the effort button hides | none | It does not show when the model value has no Harness in the picker ("Automatic", "None", "OpenCode · big-pickle"), and when the Harness has no effort levels (Cursor). | not a setting | MO-07, SP-D6 | `chat/TraitsPicker.tsx:220` (model-picker) | W |
| SP-MP-25 | Aria label of the effort button | "{title of the effort setting}: {label}": "Model effort: Medium", "Fallback model effort: Medium", "Text generation model effort: Low" | It changes with the value. | not a setting | SP-D6 | Cogwork (model-picker) | W |
| SP-MP-26 | Effort menu | Label at the top: "Effort" | A dropdown menu aligned to the end of the button. Minimum width 40. One radio group. | not a setting | SP-D6 | `chat/TraitsPicker.tsx` (model-picker) | W |
| SP-MP-27 | One radio item for each level of the Harness | Claude: "Low", "Medium", "High", "Max". Codex: "Low", "Medium", "High", "Extra High". | The current level is the checked item. A click saves the level. | the effort setting | MO-07 | `chat/TraitsPicker.tsx:459` (model-picker) | W |
| SP-MP-28 | Badge "Default" in the menu | "Default" | An outline badge after the label of the level that is the default of the Harness ("Medium" for Claude and for Codex). It does not follow the default of the setting: for "Text generation model" the default of the setting is "Low", and the badge is on "Medium". | not a setting | SP-D6 | `chat/TraitsPicker.tsx:111-116` (model-picker) | W |
| SP-MP-29 | The effort value when the model changes | none | The stored level stays. A change from Claude to Codex with `max` shows "Extra High". A change to Cursor hides the button and keeps the stored level. | the effort setting | MO-07 | Cogwork (model-picker) | W |
| SP-MP-30 | The reset button of the row and the effort | none | The reset button of the row shows when the file of the level holds the model key. It removes the model key only. The effort has no reset button of its own. | the effort setting | SP-D6 | Cogwork (`settings-prototype-row.tsx`) | W |

## The build must also make (not in the prototype)

| ID | What | Why it is not in the prototype | Source |
| --- | --- | --- | --- |
| SP-MP-31 | The models and the Harnesses of the rail come from the Harness accounts of the machine (and of the Project, when one is selected). | The prototype has a fixed list. | `chat/ProviderModelPicker.logic.ts` |
| SP-MP-32 | A state for a model whose Harness is turned off, is not ready, or is not installed: is the row in the list, and is it disabled with its cause? | The prototype has one status line on the row ("OpenCode is turned off.") and no such row in the list. | `settings/ProjectDefaultsSettings.logic.ts:59-62`, `settings/useScopedModelAvailability.ts` |
| SP-MP-33 | The empty state of the control when no Harness is available: "No providers available" (the word for "provider" must come from the glossary). | No fixture with no Harness. | `settings/ProjectDefaultsSettings.tsx:139-221` |
| SP-MP-34 | The favourite models are stored, and the chat composer and Settings read the same list. The build must decide where: a setting, or window state. | The prototype keeps the list in memory. | `chat/ModelPickerContent.tsx` |
| SP-MP-35 | The tab and the search text are the state of one open popover. | In the prototype the composer picker and each Settings picker share one tab value and one search text. | Cogwork (`store/layout-prototype-composer.ts`) |
| SP-MP-36 | A reset of the effort: the reset button of the row removes the model and its effort, or the effort gets its own reset. | The reset removes the model key only (SP-MP-30). | Cogwork |
| SP-MP-37 | A stored effort that the Harness of the new model does not have: the build must give the level that applies. | The button shows "Effort" and the stored value stays. | `chat/TraitsPicker.tsx` |
| SP-MP-38 | An error when the save fails: toast "{setting} not saved" with the cause (see the page rows). | The prototype saves in memory. | `settings/ProjectDefaultsSettings.tsx:303-311` |
| SP-MP-39 | The focus goes back to the trigger when the popover or the menu closes, and the keyboard can use the rail (Tab, arrow keys). | Not checked in the running app. | `chat/modelPickerKeys.ts` |
| SP-MP-40 | One shared component for the chat composer and Settings. The Settings form is the composer picker without the effort column and without the Permissions footer, with an outline trigger. | The prototype imports parts of the throwaway composer prototype. | SP-D6 |

## Different from t3code, on purpose

| ID | What | Reason |
| --- | --- | --- |
| SP-MP-41 | The Settings picker is the picker of the chat composer of Cogwork (#1535), not a second picker. | SP-D6 |
| SP-MP-42 | The effort control shows only the effort. The traits picker of t3code also has the other options of a model (for example a fast mode). | MO-07: the other options are deferred. |
| SP-MP-43 | The effort is a setting of its own beside the model setting. In t3code the model selection is one value with its options inside. | SP-D6 answers SP-Q207. ADR 0062: a setting has one plain value. |
| SP-MP-44 | The trigger has no "Mixed" label. | Cogwork has one machine. |
| SP-MP-45 | The rail label for a screen reader stays "Providers", and the empty text and the star words are the t3code words. | Copied. See SP-Q204 below. |

## Left out

| Row of t3code | Answer (Defer / Reject) | Reason or feature ID |
| --- | --- | --- |
| The options of a model other than effort, in the traits picker | Defer | MO-07 |
| The trigger label "Mixed" | Reject | Cogwork has one machine. |
| Text generators from a model API in the list | Reject | MO-11b is Out. |
| The effort glyph (bars) in the trigger | Defer | The composer prototype shows the label, as the t3code default `effortDisplay: "label"`. |
| A custom model that a person adds | — | It is on the Harnesses page, in a different catalog file. |

## Accepted with the prototype

| ID | Question | Answer (what the prototype does) |
| --- | --- | --- |
| SP-Q204 | Do the words "provider" and "Providers" become "Harness" or "Harness account"? | The t3code words stay: the aria label "Providers" of the rail, and "provider" in the texts of the rows. The glossary of Cogwork does not have the word. |
| SP-Q207 | Is effort a part of the model value, or its own setting? | SP-D6: its own setting, shown as a button with a menu beside the model picker. It has no reset of its own. |

## Answered: the questions that were open

Each question of this table has an answer in [the answers to the open questions](./settings-pages-catalog-open-questions-answers.md) ([part 2](./settings-pages-catalog-open-questions-answers-2.md)). That answer has priority over the last column of the row.

| ID | Question | What the prototype shows |
| --- | --- | --- |
| SP-MP-47 | Does a pick in the effort menu close the menu? | The code does not state it. The menu uses the default of the `@cogwork/ui` radio item. Not checked in the running app. |
