# Settings pages catalog: Harnesses

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

This file has the editor section "Models". The words and short forms are in `settings-pages-catalog-harnesses.md`.

In this file, "Models" in the Setting column means: not a setting in the prototype; the model choices of one account (hidden models, favourites, order, custom models). The prototype keeps them on the account. t3code keeps them in settings keys. The place in Cogwork is an open question (see the decisions file).

Fixture models (name, slug, capability labels):

- Codex: "GPT-5.2 Codex" `gpt-5.2-codex` (Fast mode), "GPT-5.2" `gpt-5.2` (Fast mode), "GPT-5.1 Codex Mini" `gpt-5.1-codex-mini`. Favourite: GPT-5.2 Codex.
- Claude: "Claude Opus 4.5" `claude-opus-4-5`, "Claude Sonnet 4.5" `claude-sonnet-4-5` (Fast mode), "Claude Haiku 4.5" `claude-haiku-4-5` (Fast mode, No reasoning). Hidden on the account "Claude": Claude Haiku 4.5.
- Cursor: "Auto" `auto`, "Composer 1" `composer-1` (Fast mode), "Claude Opus 4.5", "Claude Sonnet 4.5", "GPT-5.2", "GPT-5.2 Codex", "Gemini 3 Pro" `gemini-3-pro`, "Grok Code Fast 1" `grok-code-fast-1` (No reasoning).

## Harnesses

### Editor: section "Models", the bar above the list

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-HA-145 | Section heading | "Models" | The section has no intro text. | Page | MO-09 | `PIC` (editor) | W |
| SP-HA-146 | Filter field | Placeholder "Filter models"; aria-label "Filter models" | Shows only when the account has 8 models or more (built-in and custom). In the fixture only Cursor has it. Height 1.75rem, width 14rem. No spell check. It keeps the models whose name or slug contains the text, with no difference between upper and lower case. Escape clears a filter that is not empty, and the key press goes no further. While a filter is on, the move buttons hide. | Page | MO-09 | `PMS` (models) | W |
| SP-HA-147 | Button "Disable all" | "Disable all" | Ghost, extra small, muted. It hides each built-in model from the picker. It shows while one or more built-in models are shown. | Models | MO-09 | `PMS` (models) | W |
| SP-HA-148 | Button "Enable all" | "Enable all" | The same button, when each built-in model is hidden. It shows each model again. | Models | MO-09 | `PMS` (models) | W |
| SP-HA-149 | Count line | "{n} models" or "1 model"; then " · {n} favorites" or " · 1 favorite"; then " · {n} hidden". Fixture: "3 models · 1 favorite" (Codex), "3 models · 1 hidden" (Claude), "8 models" (Cursor) | 0.75rem, muted, right of the button. The part for favourites and the part for hidden models show only when the count is more than 0. The counts are of all models, not of the filter result. A hidden model that is also a favourite counts as hidden only. | Models | MO-09, MO-12 | `PMS` (models) | W |
| SP-HA-150 | Button "Add custom model" | "Add custom model" | Ghost, extra small, muted, with a plus icon, at the right end of the bar. It opens the add form below the list. It hides while the form is open. | Page | MO-08 | `PMS` (models) | W |

### Editor: section "Models", the list

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-HA-151 | Model list | none | Maximum height 16rem, then it scrolls. Each row is 1.75rem high. | Page | MO-09 | `PMS` (models) | W |
| SP-HA-152 | Order of the models | none | Three groups in this order: favourites, the other shown models, hidden models. In a group: the order that the person made, then the order of the Harness, then custom models in the order of their addition. A hidden model is in the hidden group also when it is a favourite. | Models | MO-09, MO-12 | `PMS` (models) | W |
| SP-HA-153 | Group label "Favorites" | "Favorites" | 0.6875rem, muted. Shows above the first favourite, only when one or more favourites exist. | Page | MO-12 | `PMS` (models) | W |
| SP-HA-154 | Group label "All" | "All" | Shows above the first model that is shown and not a favourite, only when one or more favourites exist. With no favourite, the shown models have no label. | Page | MO-09 | `PMS` (models) | W |
| SP-HA-155 | Group label "Hidden from picker" | "Hidden from picker" | Shows above the first hidden model, always. A label that is not the first has 1.25rem of space above it. | Page | MO-09 | `PMS` (models) | W |
| SP-HA-156 | Model row | none | Columns from left to right: the star, the name block, the capability labels, the action buttons (minimum width 5.5rem, at the right), the switch. A light muted background on hover. | Page | MO-09 | `PMS` (models) | W |
| SP-HA-157 | Star button, not a favourite | aria-label "Add {model name} to favorites"; tooltip "Add to favorites" | A ghost icon button (1.25rem) with an outline star. A click makes the model a favourite, and it moves to the group "Favorites". | Models | MO-12 | `PMS` (models) | W |
| SP-HA-158 | Star button, a favourite | aria-label "Remove {model name} from favorites"; tooltip "Remove from favorites" | A filled star in the warning colour. A click removes the favourite. | Models | MO-12 | `PMS` (models) | W |
| SP-HA-159 | Model name | The name. Example: "GPT-5.2 Codex" | 0.75rem. One line, cut with "…". Muted for a hidden model. | Live: the model list of the Harness | MO-09 | `PMS` (models, data) | S: fixture models. |
| SP-HA-160 | Model slug | The slug in code style. Example: "gpt-5.2-codex" | Monospace, 0.6875rem, muted, after the name, cut with "…". It does not show when the name is the same as the slug. | Live | MO-09 | `PMS` (models) | S |
| SP-HA-161 | Mark of a custom model | "custom" | 0.6875rem, muted, after the slug. | Models | MO-08 | `PMS` (models) | W |
| SP-HA-162 | Capability labels | "Fast mode"; "No reasoning"; both: "Fast mode · No reasoning" | 0.6875rem, muted. They hide below a window width of 40rem. A custom model has none. | Live | MO-09 | `PMS` (models, data) | S: fixture text. |
| SP-HA-163 | Button "Move up" | aria-label "Move {model name} up"; tooltip "Move up" | A ghost icon button (1.25rem) with an up arrow. It changes place with the model above. Disabled for the first model of its group. It does not show for a hidden model or while a filter is on. | Models | MO-09 | `PMS` (models) | W |
| SP-HA-164 | Button "Move down" | aria-label "Move {model name} down"; tooltip "Move down" | The same, with a down arrow. Disabled for the last model of its group. | Models | MO-09 | `PMS` (models) | W |
| SP-HA-165 | Switch of a built-in model | aria-label "Show {model name} in the model picker"; tooltip "Shown in picker" (on) or "Hidden from picker" (off) | A small switch. Default on. Off moves the model to the group "Hidden from picker". | Models | MO-09 | `PMS` (models) | W |
| SP-HA-166 | Hidden model row | none | The row has 50 % opacity, the name is muted, and the move buttons do not show. The star and the switch stay usable. | Page | MO-09 | `PMS` (models) | W |
| SP-HA-167 | Empty text, filter with no result | "No models match." | 0.75rem, muted, in the list. | Page | MO-09 | `PMS` (models) | W |
| SP-HA-168 | Empty text, no models | "No models reported for this account yet." | Shows when the account has no model and no filter. | Live | MO-09 | `PMS` ("for this provider yet") (models) | S: each fixture Harness has models. |

### Editor: section "Models", custom models

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-HA-169 | Add form | none | Shows below the list after "Add custom model": a slug field, then "Add" and "Cancel". The field is above the buttons below a window width of 40rem, and in one line from 40rem. | Page | MO-08 | `PMS` (models) | W |
| SP-HA-170 | Slug field | Placeholder: "gpt-6.7-codex-ultra-preview" (Codex), "claude-sonnet-5" (Claude), "claude-sonnet-4-6" (Cursor) | Height 1.75rem. No spell check. The text is trimmed on "Add". Enter adds. Escape cancels. The two key presses go no further. A change of the text removes the error text. | Models | MO-08 | `PMS` (models, data) | W |
| SP-HA-171 | Button "Add" | "Add" | Outline, small. With a valid slug: the model is added with its slug as the name, at the end of the shown models, and the form closes. | Models | MO-08 | `PMS` (models) | W |
| SP-HA-172 | Button "Cancel" of the add form | "Cancel" | Ghost, small. It closes the form and drops the text. | Page | MO-08 | `PMS` (models) | W |
| SP-HA-173 | Error text: empty | "Enter a model slug." | Red, 0.75rem, below the form. The checks run in the order of these four rows, and the first that fails shows. | Page | MO-08 | `PMS` (models) | W |
| SP-HA-174 | Error text: built-in | "That model is already built in." | The slug is the slug of a built-in model of the Harness. | Page | MO-08 | `PMS` (models) | W |
| SP-HA-175 | Error text: too long | "Model slugs must be 256 characters or less." | The slug has more than 256 characters. | Page | MO-08 | `PMS` (models) | W |
| SP-HA-176 | Error text: saved before | "That custom model is already saved." | The account has a custom model with that slug. | Page | MO-08 | `PMS` (models) | W |
| SP-HA-177 | Switch of a custom model | aria-label "Show {model name} in the model picker"; tooltip "Custom models are always shown in the picker" | On and disabled. A person cannot hide a custom model. | Models | MO-08 | `PMS` (models) | W |
| SP-HA-178 | Edit button of a custom model | aria-label "Edit {slug}"; tooltip "Edit name and options" | A ghost icon button (1.25rem) with a pencil icon, after the move buttons. It opens the editor below the row. A second click closes it. Only one editor is open at a time. | Page | MO-08 | `PMS` (models) | W |
| SP-HA-179 | Editor of a custom model | Label "Display name"; placeholder: the slug | A box with a border below the row. The field is empty when the name is the same as the slug. The editor has no part for options. | Models | MO-08 | `CME` (models) | W for the name. The options are not in the prototype (see the notes file). |
| SP-HA-180 | Button "Save" of the editor | "Save" | Outline, small. It saves the trimmed name, or the slug when the field is empty, and closes the editor. | Models | MO-08 | `CME` (models) | W |
| SP-HA-181 | Button "Cancel" of the editor | "Cancel" | Ghost, small. It closes the editor with no change. | Page | MO-08 | `CME` (models) | W |
| SP-HA-182 | Remove button of a custom model | aria-label "Remove {slug}"; tooltip "Remove custom model" | A ghost icon button (1.25rem) with an "x" icon. It removes the model at once, with no confirm. | Models | MO-08 | `PMS` (models) | W |
