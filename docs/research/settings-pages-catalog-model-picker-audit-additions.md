# Settings pages catalog: the model picker and the effort control, audit additions

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

An independent audit added these rows on 2026-12-18. They continue the IDs of `settings-pages-catalog-model-picker.md` (SP-MP-46 does not exist and is not used). The column rules and the short names of the source files are in that file. `SP-FR-` rows are in the files `settings-pages-catalog-frame*.md`.

This part has no rejected variant: the control has no word of the word sets B and C and no problem display of its own. The tooltip of the read-only state uses the words of set A (SP-D15).

## The shared control: more rows

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-MP-48 | The two forms of the control | none | Form 1, the model trigger and the effort button: "Model" on Threads and on Projects (the same two keys, `threads.defaultModel` and `threads.defaultModelEffort`), "Fallback model", "Text generation model". Form 2, the model trigger only, with no effort button: the writer model of Source control & issues (`sourceControl.writerModel`), which shows only while its switch is on (see that catalog). | see the page rows | SP-D6 | Cogwork (model-picker: `SettingsModelControl`, `SettingsModelPicker`) | W |
| SP-MP-49 | The parts of the composer picker that Settings uses | none | Settings uses three things of `composer-model`: the rail (`PickerRail`, SP-MP-11 to SP-MP-15), the list with the search, the model rows and the stars (`ModelList`, SP-MP-16 to SP-MP-21), and the table of the Harnesses with their models and effort levels (`harnessModels`). The favourite list, the open tab and the search text come from the state of the composer (`useComposerUi`). | not a setting | SP-D6 | Cogwork (model-picker, composer-model) | W |
| SP-MP-50 | The parts of the composer picker that Settings does not show | These texts are in `composer-model` and are NOT in Settings: the effort column (header "Effort" with the model name, one line for each level, the text "Default", a check mark, the empty text "No effort levels"); the Permissions button of the footer (aria label "Permissions: {mode}"); the Permissions popover and chip (title "Permissions"; "Supervised" / "Ask before commands and file changes."; "Auto-accept edits" / "Auto-approve edits, ask before other actions."; "Auto" / "Supported providers approve routine actions; others still ask."; "Full access" / "Allow commands and edits without prompts."; the disabled reason "Cursor doesn't support approvals yet."; the chip tooltip "Permissions: {mode}. {description}") | They belong to the chat composer (#1535, #1536) and to its catalog. A build of Settings does not make them. The "Permissions" select of the Threads page is a different control (the Threads catalog, SP-D7). The context of the picker gets fixed values for the effort ("medium") and the Permission mode ("supervised") from Settings, and nothing shows them. | not a setting | SP-D6, SP-D7 | Cogwork (composer-model) | not in Settings |
| SP-MP-51 | Read-only state: the shared rows | The tooltip is one of: "Saved on this machine. Select All projects to change it." (SP-FR-168, set A), or "&lt;path&gt; does not parse. Repair the file to change this setting." (SP-FR-172) | SP-MP-2 is the read-only form of SP-FR-117: the wrapper is in the tab order and shows the tooltip on hover and on focus. The causes are SP-FR-115 (a setting that a Project cannot override, for example "Fallback model" while a Project is selected) and SP-FR-116 (the file of the level does not parse). The model and the effort are read-only together. | not a setting | SET-19, SP-D15 | Cogwork (layout: `SettingsInertControl`) | W |
| SP-MP-52 | What a pick of a model writes | none | The key of the model setting, in the Settings file of the selected level: the machine file, or the file of the Project (SP-FR-108, SP-FR-202). The reset button of the row then shows (SP-FR-109 to SP-FR-112). | the model setting | SET-10, SP-D6 | Cogwork (model-picker) | W |
| SP-MP-53 | What a pick of an effort writes | none | The key of the effort setting, in the Settings file of the selected level. The effort key is written also when the model of that level comes from a different source: a Project can hold an effort and no model. No control of the page removes an effort key from a file (SP-MP-30, SP-MP-36). | the effort setting | MO-07 | Cogwork (model-picker) | W |
| SP-MP-54 | The effort menu when the stored level is not a level of the Harness | Button: "Effort" | No item of the menu is checked. In the prototype this state cannot occur: Claude and Codex each have the four values. | the effort setting | MO-07 | Cogwork (model-picker) | W (no fixture) |
| SP-MP-55 | The search text and the rail | none | While the field has text, the mark of the open tab stays on its rail button, but the list shows the matches of all Harnesses. A pick of a model does not put the name of the model in the field. The field is 8.25 units high and has no focus ring. | not a setting: window state | SP-D6 | `chat/ModelPickerContent.tsx` (composer-model) | W |
| SP-MP-56 | A star in the tab "Favorites" | none | "Remove from favorites" takes the row from the list at once. When it was the last one, "No favorites yet" shows. A press on the star does not highlight the row, does not pick the model and does not close the popover. A new favourite goes to the end of the stored list, but the list shows in the order of SP-MP-19. | the favourite list (SP-MP-20) | SP-D6 | `chat/ModelListRow.tsx` (composer-model) | W |
| SP-MP-57 | The rail has no state for a Harness that is not available | none | The three rail buttons always show and always react. A Harness that is turned off has no different look. A Harness that is not in the fixture (OpenCode) has no rail button. | not a setting | MO-01 | Cogwork (composer-model) | S: see SP-MP-32. |
| SP-MP-58 | The option labels of a model setting | "Claude · Opus 5", "Claude · Sonnet 5.5", "Claude · Haiku 5", "Codex · GPT-5.6", "Codex · GPT-5.6 mini", "Cursor · Composer 2.5". Effort: "Low", "Medium", "High", "Max" | The labels of the values in the Setting definition (SP-FR-107, SP-FR-187). The trigger shows the short name, not this label. The label "Max" of the definition is "Extra High" in the menu for Codex (SP-MP-27). The form is "{Harness} · {model}", as in "OpenCode · big-pickle". | not a setting | SP-D6 | Cogwork (`settings-prototype-page-model-picker-data.ts`) | W |
| SP-MP-59 | Size of the popover | none | The width is the rail and the list: 11 + 79 units (22.5rem). The list column has a line at its left and a light muted background. The model list scrolls inside the column; the popover itself does not scroll. The composer picker opens above its trigger; the Settings picker opens below. | not a setting | SP-D6 | `chat/ProviderModelPicker.tsx` (model-picker) | W |
| SP-MP-60 | Tooltips of the rail and of the star | (the words of SP-MP-12, SP-MP-14, SP-MP-20) | They have the timing of SP-FR-15. The star tooltip shows at the default side (above). | not a setting | SP-D6 | Cogwork (composer-model) | W |
| SP-MP-61 | The trigger in a narrow row | none | The trigger can get narrower than its text (the name truncates). The effort button goes to a second line when the two do not fit (SP-MP-1). | not a setting | SP-D6 | Cogwork (model-picker) | W |

## The build must also make (not in the prototype): more rows

| ID | What | Why it is not in the prototype | Source |
| --- | --- | --- | --- |
| SP-MP-62 | A model that a person hid on the Harnesses page (the switch "Show {name} in the model picker", MO-09) is not in the list. A custom model is always in the list. | A fixed list. | survey: providers, row 20 (`PMS:560-563`) |
| SP-MP-63 | The App commands of the picker (`modelPicker.toggle`, `modelPicker.nextProvider`, `modelPicker.previousProvider`, `modelPicker.jump.1` to `.9`, with the condition `modelPickerOpen`): the build decides if the Settings picker obeys them while it is open. | The prototype has no App command for the picker. | survey: keybindings, the commands (MO-01) |
| SP-MP-64 | The empty state of a picker for generated text ("Text generation model", the writer model): t3code has "No text generation providers available." | No fixture with no Harness. | `settings/SettingsPanels.tsx:2219-2324`, `settings/SourceControlWritingSettings.tsx:531-645` |
| SP-MP-65 | Many models and many Harnesses: the list scrolls, the rail scrolls or wraps, a long name truncates in the row and in the trigger. | Six models, three Harnesses. | — |
| SP-MP-66 | The state of the picker before the Harness accounts gave their models (loading), and the trigger for a stored model that is no longer in a list. | A fixed list. | — |
| SP-MP-67 | The failure of a write (SP-FR-214): the trigger and the effort button go back to the value of the file. | The prototype saves in memory. | SP-FR-214 |
| SP-MP-68 | A click on the model that is the current value closes the popover and writes nothing new. | Not run: the combobox reports only a change of the value, so the popover can stay open. | Cogwork (composer-model: `onValueChange`) |
| SP-MP-69 | The state of an effort key with no model key at the same level (SP-MP-53): the build decides if it applies to the model of the lower source, and how a person removes it. | No rule in the prototype. | Cogwork |

## Different from t3code, on purpose: more rows

| ID | What | Reason |
| --- | --- | --- |
| SP-MP-70 | The writer model of Source control & issues has no effort control. t3code has the traits picker there. | Not confirmed as on purpose: see SP-MP-71. |

## Left out: more rows

| Row of t3code | Answer (Defer / Reject) | Reason or feature ID |
| --- | --- | --- |
| The empty states "Connect an environment to choose its text generation model." and "Connect an environment to choose its source control writer model." | Reject | Cogwork has one machine. |
| The effort column, the Permissions footer and the Permission chip of the composer picker, in Settings | Reject | SP-D6: the Settings form is the rail and the list only (SP-MP-50). |

## Answered: the questions that were open

Each question of this table has an answer in [the answers to the open questions](./settings-pages-catalog-open-questions-answers.md) ([part 2](./settings-pages-catalog-open-questions-answers-2.md)). That answer has priority over the last column of the row.

| ID | Question | What the prototype shows |
| --- | --- | --- |
| SP-MP-71 | Does the writer model of Source control & issues get an effort control? | No effort button (SP-MP-48, form 2). SP-D6 names the effort control for a model setting and does not except this one. |
