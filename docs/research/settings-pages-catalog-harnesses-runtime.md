# Settings pages catalog: Harnesses

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

This file has the editor sections "Runtime" and "Environment". The words and short forms are in `settings-pages-catalog-harnesses.md`.

Runtime fields for each Harness, in the order of the editor:

| Harness | Fields in the editor | Fields in the step "Config" of the dialog "Add account" |
| --- | --- | --- |
| Codex | "Binary path", "CODEX_HOME path", "Launch arguments" | "Binary path", "Launch arguments" |
| Claude | "Binary path", "CLAUDE_CONFIG_DIR path", "Auto-compact after", "Compact idle threads", "Launch arguments" | "Binary path", "Auto-compact after", "Compact idle threads", "Launch arguments" |
| Cursor | none; the section "Runtime" does not show | "Cursor API key" only |

## Harnesses

### Editor: section "Runtime" (Codex and Claude)

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-HA-120 | Section heading | "Runtime" | The section shows only for Codex and Claude. | Page | PS-06 | `PIC` (editor) | W |
| SP-HA-121 | Text field of a runtime row: common behaviour | none | The row title is the label of the field. Height 1.75rem, 14rem wide when the row is 32rem wide or more, full width below. No spell check. It saves when the field loses focus, and Enter makes it lose focus. The text is trimmed. An empty text means "use the default". A value that is not empty makes the reset button of the header show (first account). | Record | PS-06 | `PSF` (runtime) | W |
| SP-HA-122 | Row "Binary path", Codex | "Binary path" / "Path to the Codex binary used by this account." / placeholder "codex" | A value makes the note of the row "Runtime" in "Setup" show, and hides "Install Codex". | Record: binary path | PS-06, HA-04 | `PSF`, `packages/contracts/src/settings.ts` (data) | W; the path is not checked. |
| SP-HA-123 | Row "Binary path", Claude | "Binary path" / "Path to the Claude binary used by this account." / placeholder "claude" | As Codex. | Record: binary path | PS-06, HA-04 | `PSF` (data) | W; not checked. |
| SP-HA-124 | Row "CODEX_HOME path" (Codex) | "CODEX_HOME path" / "Custom Codex home and config directory." / placeholder "~/.codex" for the first account; "~/.cogwork/harness-accounts/{id}" for each other account | The placeholder of an account that is not the first is the folder that Cogwork makes for it (HA-07). A value points the account at a folder of the person. The dialog "Add account" does not have this field. | Record: folder | PS-06, HA-06, HA-07 | `PSF` (data, runtime) | W; no effect. |
| SP-HA-125 | Row "CLAUDE_CONFIG_DIR path" (Claude) | "CLAUDE_CONFIG_DIR path" / "Custom Claude home and config directory. Keeps .claude.json and .claude separate." / placeholder "~/.claude" for the first account; "~/.cogwork/harness-accounts/{id}" for each other account. Fixture: "~/.cogwork/harness-accounts/claude-work" | As the Codex folder row. | Record: folder | PS-06, HA-06, HA-07 | `PSF` (data, runtime) | W; no effect. |
| SP-HA-126 | Row "Auto-compact after" (Claude) | "Auto-compact after" / "Compact after 100,000 to 1,000,000 tokens. Leave empty to use Claude's default." / placeholder "e.g. 300000" | Valid: empty, or a whole number from 100000 to 1000000. | Record | PS-10a | `PSF` (data) | W |
| SP-HA-127 | Error text of "Auto-compact after" | "Enter a valid value. It was not saved." | Shows below the field, red, 0.6875rem, when the field loses focus with a value that is not valid. The field is marked `aria-invalid`. The text that the person typed stays in the field, and the saved value does not change. The error goes when the field loses focus with a valid value. | Page | PS-10a | `PSF` (runtime) | W |
| SP-HA-128 | Row "Compact idle threads" (Claude): title and description | "Compact idle threads" / "When to compact an idle thread over 200,000 tokens: after you return, or never. Overrides the default in Harnesses > Advanced." |  | Record | PS-10a | `PSF` (data) | W |
| SP-HA-129 | Select of "Compact idle threads" | aria-label "Compact idle threads"; options "Use default", "When you return", "Never" | Small. Default "Use default" (the empty value). It saves on selection. The menu opens with its left edge at the left edge of the select. "When you return" or "Never" counts as a saved field for the reset button. | Record | PS-10a | `PSF` (runtime, data) | W; no effect. |
| SP-HA-130 | Row "Launch arguments", Codex | "Launch arguments" / "Additional CLI arguments passed to codex app-server on session start." / no placeholder | One text for all arguments. | Record: launch arguments | PS-06, HA-04 | `PSF` (data) | W; no effect. |
| SP-HA-131 | Row "Launch arguments", Claude | "Launch arguments" / "Additional CLI arguments passed on session start." / no placeholder | One text for all arguments. | Record: launch arguments | PS-06, HA-04 | `PSF` (data) | W; no effect. |

### Editor: section "Environment"

The section shows for each Harness, also for Cursor.

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-HA-132 | Section heading | "Environment" |  | Page | PS-06 | `PIC` (editor) | W |
| SP-HA-133 | Row title and description | "Variables" / "API keys, base URLs, and other per-account CLI settings." | The boxes of the variables show below the row, full width. | Record: environment variables | PS-06, SE-04, HA-04 | `PIC` ("per-instance") (runtime) | W |
| SP-HA-134 | Button "Add variable" | "Add variable" | Outline, small, with a plus icon. It adds an empty box at the end. A new variable is sensitive. | Record | PS-06 | `PIC` (runtime) | W |
| SP-HA-135 | Variable box | none | A box with a border and round corners, 0.5rem padding. Line 1: the name field and the remove button. Line 2: the value field and the lock button. The boxes have 0.5rem between them. | Page | PS-06 | `PIC` (runtime) | W |
| SP-HA-136 | Name field | Placeholder "VARIABLE_NAME"; aria-label "Environment variable name {number}" (the number starts at 1) | Monospace, height 1.75rem. No spell check. It saves, trimmed, when the field loses focus. A name must start with a letter or "_", and then have only letters, digits and "_". A name that is not empty and not valid marks the field `aria-invalid`. No error text shows. | Record | PS-06 | `PIC` (runtime) | W; the prototype also keeps a name that is not valid. |
| SP-HA-137 | Remove button of a variable | aria-label "Remove environment variable {name}", or with the number when the name is empty | A ghost icon button (1.25rem) with a red "x" icon. It removes the variable at once, with no confirm. | Record | PS-06 | `PIC` (runtime) | W |
| SP-HA-138 | Value field, plain text | Placeholder "value"; aria-label "Environment variable value {number}" | Monospace, height 1.75rem. A text field that shows the saved value. It saves when the field loses focus with a text that is not empty. An empty field does not change the saved value. | Record | PS-06 | `PIC` (runtime) | W |
| SP-HA-139 | Value field, sensitive | Placeholder "value" (nothing saved) or "Saved" (a value is saved) | A password field, no autocomplete. After a save the field is empty with the placeholder "Saved". A saved sensitive value never shows. A new text replaces the saved value. | Not a setting: a secret in the Credential store (HA-04) | SE-04, HA-04 | `PIC` (runtime) | S: nothing is stored apart. |
| SP-HA-140 | Lock button | aria-label "Mark environment variable {name} as sensitive" (or with the number); tooltip "Sensitive, stored separately" (on) or "Plain text" (off) | A ghost icon button (1.25rem), with a closed lock (sensitive) or an open lock. It has `aria-pressed`. A click changes the mode. It is disabled when the variable is sensitive and has a saved value: a person types a new value first. | Record | SE-04 | `PIC` (runtime) | W |
| SP-HA-141 | Footer text, no saved secret | "Sensitive values are stored separately and never returned to the app." | Below the boxes, 0.75rem, muted. Shows when the account has one or more variables. | Page | SE-04 | `PIC` (runtime) | W |
| SP-HA-142 | Footer text, with a saved secret | "Sensitive values are stored separately and never returned to the app. Enter a new value to rename a saved one or make it plain text." | Replaces the short text when one or more variables are sensitive and saved. | Page | SE-04 | `PIC` (runtime) | W |
| SP-HA-143 | No variables | none | Only the row with "Add variable" shows: no box, no footer text, no empty-state text. | Page | PS-06 | `PIC` (runtime) | W |
| SP-HA-144 | Fixture variable of Claude · Work | Name "ANTHROPIC_BASE_URL", value "https://llm.work.example.com", plain text | It stands for an account that uses a different API address. A variable counts as a saved field for the reset button of a first account. | Record | PS-06, HA-A1 | Cogwork (accounts) | W |
