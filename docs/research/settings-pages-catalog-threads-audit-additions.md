# Settings pages catalog: Threads, the rows of the audit

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

An independent check of the Threads part added these rows. The first rows of the page are in `settings-pages-catalog-threads.md`. That file explains the columns. SP-FR-… rows are the shared frame (`settings-pages-catalog-frame*.md`). SP-MP-… rows are the model picker (`settings-pages-catalog-model-picker.md`).

Prototype files in parentheses: `threads`, `threads-data`, `threads-rows`, `snooze`, `snooze-data` are `settings-prototype-page-threads*`; `search` = `settings-prototype-search.ts`; `row` = `settings-prototype-row.tsx`.

## Threads

### The page and its settings with no row

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-TH-123 | Page header | Heading: "Threads". Sentence: "Applying settings for". Picker: "All projects" or the name of a Project. | The header of the frame: SP-FR-64, SP-FR-67, SP-FR-68, SP-FR-70 to SP-FR-75. A selection changes each row to the values of that level, and it hides the section "Snooze" (SP-TH-37). | not a setting | PJ-10, SP-D15 | `S/SettingsScopeSentence.tsx` (threads) | W |
| SP-TH-119 | Setting "Model effort" (no row of its own) | Title: "Model effort". Description in the definition: "Effort of the default model for new threads." (shown nowhere). Values in a file: `low`, `medium`, `high`, `max` (labels "Low", "Medium", "High", "Max"). | The control is the effort button of the row "Model" (SP-TH-14, SP-MP-23 to SP-MP-29). The title is the first part of the aria label of that button. The settings search has the result "Model effort" in "Threads › New threads": it jumps to the row "Model". The menu shows the levels of the Harness of the model, not the four values of the definition (SP-MP-27, SP-MP-37). | `threads.defaultModelEffort`, default `medium`, `machine+Project` | MO-07, SP-D6 | Cogwork (threads-data, search) | W |
| SP-TH-120 | Setting "Fallback model effort" (no row of its own) | Title: "Fallback model effort". Description in the definition: "Effort of the fallback model." (shown nowhere). | As SP-TH-119, for the row "Fallback model" (SP-TH-27). The search result is in "Threads › Usage limits". Read-only with a Project selected. | `threads.fallbackModelEffort`, default `medium`, `machine` | PJ-17, SP-D6 | Cogwork (threads-data, search) | W |
| SP-TH-121 | Setting "Text generation model effort" (no row of its own) | Title: "Text generation model effort". Description in the definition: "Effort of the text generation model." (shown nowhere). | As SP-TH-119, for the row "Text generation model" (SP-TH-69). The search result is in "Threads › Text generation". | `threads.textGenerationEffort`, default `low`, `machine+Project` | MO-11a, SP-D6 | Cogwork (threads-data, search) | W |
| SP-TH-122 | Search result "Keep threads with a PR" | "Keep threads with a PR", below it "Threads › Auto-settle" | The result jumps to the row "Auto-settle inactive threads" (SP-TH-61), not to its own row, because its own row hides when that switch is off. | not a setting | TH-19 | Cogwork (threads-data: `searchTargetId`) | W |
| SP-TH-124 | Status line of a model row: the order of its texts | "{Harness} is turned off.", then "{file path} {message}" | The status of the value shows first. Each problem text of the key shows after it, in the warning colour (SP-FR-86, SP-FR-95, SP-FR-146). It applies to "Model", "Fallback model" and "Text generation model". | not a setting | MO-01, SP-D16 | Cogwork (threads-rows, row) | W |

### Snooze (more rows)

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-TH-125 | The list when the page opens | The five default options | The lines show sorted by wake time for the clock of that moment, not in the order of the default list. For example, after 18:00 "Today at 18:00" is the last line, with "Passed for today". | as SP-TH-38 | TH-46 | (snooze: `defaultRows`) | W |
| SP-TH-126 | A line keeps its place and its memory while a person edits | none | Each line has an identity. A change of a field does not move the line and does not make its fields new. The line remembers its last duration and its last time (SP-TH-41) until the page content is made new. A removed line takes its memory with it. | not a setting: page state | TH-46 | (snooze: `key`, `KindMemory`) | W |
| SP-TH-127 | The editor has no read-only state and no problem text | none | The row is not a definition row. When `settings.jsonc` does not parse, each other row of the page is read-only (SP-FR-116), but this editor still works, and its reset button still shows. | as SP-TH-38 | TH-46 | Cogwork (snooze) | S: see SP-TH-131. |

## The build must also make (not in the prototype), more rows

| ID | What | Why it is not in the prototype | Source |
| --- | --- | --- | --- |
| SP-TH-128 | The Scopes of each Setting definition of the page, as PF-04 and PF-05 decide: the Project file holds `threads.workspace` only. A Project file with a different key of this page gets the problem "This file cannot hold this setting. The key is ignored." (SP-FR-134). | The prototype gives this problem only for `threads.permissions`. | PF-04, PF-05, SP-TH-102 |
| SP-TH-129 | A model value in a Settings file that names a model the machine does not have (a model that is removed, a typing error). The row must show a state: a problem of the kind "bad value" (SP-FR-132), and a text in the trigger. See SP-MP-32. | The fixture has one such value, for a Harness that is off (SP-TH-15). | SP-FR-132 |
| SP-TH-130 | The valid values of an effort key in a file. The definition permits `low`, `medium`, `high`, `max`. The menu shows the levels of the Harness of the model. The build must give one rule for a level that the Harness does not have (SP-MP-37). | Two lists in the prototype. | SP-TH-119 |
| SP-TH-131 | "Snooze options" as a definition row: read-only with the tooltip of SP-FR-116 when `settings.jsonc` does not parse, a problem text at the row and in the banner for a bad list (SP-FR-144, SP-FR-146), and the reset rule of the frame (SP-FR-110: the reset shows when the key is in the file). The build decides which rule the reset uses: "the key is in the file" (the frame) or "the list is not the default" (the prototype and t3code). | The list is the state of the page, with no key. | SP-TH-38, SP-TH-94 |
| SP-TH-132 | "Days of inactivity before auto-settle": the read-only state of the frame (the file does not parse), so the number field is not writable while the switch of SP-TH-62 is read-only. And the place of the problem text for a bad number in a file (0, 91, a text): the row "Auto-settle inactive threads" or this row. | The row is a plain row of the page with no link to the read-only reason. | SP-FR-116, SP-FR-132 |
| SP-TH-133 | When the snooze list is written to the file: at each change of a field, or when the focus leaves the list (the moment of the sort). And the rule when the file changes while a person edits (SP-FR-208). | No file behind the list. | SP-FR-108, SP-FR-208 |
| SP-TH-134 | The focus in the snooze editor: after a remove of a line (the button goes away), after "Add option" (the new line), and after the sort moved the line that had the focus. A screen reader must get the new order. | The prototype sets no focus. | Cogwork |
| SP-TH-135 | A jump of the settings search to "Snooze options" while a Project is selected. The section is hidden, so the jump finds no row (SP-FR-223). The build must select "All projects" or show a reason. | Not handled. | SP-FR-223 |
| SP-TH-136 | Limits and validation of the two texts: a length limit for "Thread title instructions", and a rule for "Add project starts in" (a path that starts with `~`, a relative path, a folder that does not exist). Enter in the one-line field writes the text (SP-FR-225). | The prototype accepts each text. | SP-FR-225, SP-TH-79 |
| SP-TH-137 | An empty number field ("Amount", "Days of inactivity before auto-settle") must not write the minimum. The prototype reads an empty field as 0 and writes 1 with no sign. The build shows the stored value again or an error (SP-FR-226). | A side effect of the limit rule. | SP-TH-42, SP-TH-64 |
| SP-TH-138 | The Permissions select with real Harnesses: the build decides if the default can be a mode that some Harness does not have, and what the option shows then (see SP-TH-83). The composer shows such a mode disabled, with the cause "Cursor doesn't support approvals yet." below its label. | The Settings select has no Harness, so no option is disabled. | `layout-prototype-composer-model.tsx:123-136`, HI-01 |

## Rejected variants

This part has no row of a rejected variant. The words are the words of set A (SP-D15). The problem display is display A (SP-D16). The page has no custom worktree command (SP-D17).

| Variant | What it was | Rejected by |
| --- | --- | --- |
| Word sets B and C on this page | The tooltips "A Project cannot change this setting. Select This machine to change it." (B) and "This setting has one value for every Project. Select Every Project to change it." (C) on a read-only row, and the reset words of B and C. No Threads row had them as text of its own. | SP-D15 |
| Problem displays B and C on this page | A mark with a tooltip after the title of "Model", "Permissions" and "Workspace" (B), and a page "Problems" (C), in place of the warning text at the row. | SP-D16 |
