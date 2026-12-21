#### Models (section "Models")

- Title: "Models". [S] `PIC:1576`.
- Intro text: "Model preferences and custom models are saved on the selected environment and shared across connected devices." [S] `PIC:1579-1582`. Proposal: Reject this text (remote).
- Filter input: placeholder and aria-label "Filter models". It shows from 8 models (`FILTER_THRESHOLD = 8`). Escape clears it. [S] `PMS:31`, `:355-367`.
- Count line: "{count} model" or "{count} models", then " · {count} favorite(s)", then " · {count} hidden". [S] `PMS:388-410`.
- Group labels: "Favorites", "All", "Hidden from picker". The labels "Favorites" and "All" show only when one or more favourites exist. [S] `PMS:447-455`.
- Capability labels on a model row: "Fast mode", "No reasoning". [S] `PMS:56`, `:64`.
- Empty states: "No models match." (with a filter) and "No models reported for this provider yet." [S] `PMS:434`.
- Errors of "Add custom model": "Enter a model slug.", "That model is already built in.", "Model slugs must be {max} characters or less.", "That custom model is already saved." [S] `PMS:214-226`.
- A custom model has no hide switch: "Custom models are always shown in the picker". [S] `PMS:560`.

Custom model editor (opens below a custom model row). [S] `CME:150-405`.

| Part       | Exact words                                                                                                                                                                                                                           | Source                |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| Field      | "Display name"; placeholder the slug                                                                                                                                                                                                  | `CME:320-328`         |
| Heading    | "Options shown in the composer"                                                                                                                                                                                                       | `CME:337`             |
| Select     | "Copy from…" (aria-label "Copy options from a built-in model")                                                                                                                                                                        | `CME:344-347`         |
| Empty      | "No custom options. The composer uses the provider's default options."                                                                                                                                                                | `CME:362`             |
| Button     | "Custom option"                                                                                                                                                                                                                       | `CME:391`             |
| Option row | "Option {number}"; id select with "Custom…"; id input placeholder "optionId" (aria-label "Option id"); label input placeholder "Label" (aria-label "Option label"); type select "Choices"; remove aria-label "Remove option {number}" | `CME:202-275`         |
| Choice row | value input placeholder "value" (aria-label "Choice value"); label input placeholder "Label" (aria-label "Choice label"); aria-label "Default choice"; aria-label "Remove choice"; button "Add choice"                                | `CME:153-184`, `:295` |
| Buttons    | "Save", "Cancel"                                                                                                                                                                                                                      | `CME:398-404`         |

Feature ID: MO-08, MO-09, MO-12. Answer: In. Proposal: Add. Could not confirm the other values of the type select of an option (only "Choices" was read).
