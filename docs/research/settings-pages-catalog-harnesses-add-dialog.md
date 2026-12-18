# Settings pages catalog: Harnesses

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

This file has the dialog "Add account" and the section "Advanced". The words and short forms are in `settings-pages-catalog-harnesses.md`.

The path through the dialog for each Harness:

| Harness | Path | What closes the dialog |
| --- | --- | --- |
| Codex, fast | Step "Harness" → "Sign in to Codex" → sign-in step | "Done" or "Skip for now" |
| Codex, by hand | Step "Harness" → "Configure manually" → "Identity" → "Config" → "Add account" | "Add account" |
| Claude | Step "Harness" → "Next" → "Identity" → "Next" → "Config" → "Add account" | "Add account". No sign-in step: the person signs in from the editor. |
| Cursor, with a key | "Harness" → "Identity" → "Config" (a key is typed) → "Add account" | "Add account" |
| Cursor, no key | "Harness" → "Identity" → "Config" (no key) → "Add account" → sign-in step | "Done" or "Skip for now" |

At each step, "Cancel" (first step only), the close button at the top right, Escape, and a click outside also close the dialog. Before the account is made, a close drops the draft. In the sign-in step the account exists, and a close keeps it.

## Harnesses

### Dialog "Add account": frame

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-HA-183 | Dialog | Title "Add account"; description "Add an account of a Harness." | Opens from the plus button of the section heading and from the last entry of the list. Maximum width 48rem. It has the close button of the dialog component. It opens at the step "Harness" with Codex selected and an empty draft each time (read in the code, not run). | Page | PS-05, HA-01 | `APD` (add-dialog) | W |
| SP-HA-184 | Step header | List with the aria-label "Setup progress" | Three step buttons in one row with equal widths, in a box with a ring. It shows in the three steps and hides in the sign-in step. | Page | PS-05 | `AddProviderInstanceWizardSteps.tsx` (add-dialog) | W; hand-made buttons, `@cogwork/ui` has no such part. |
| SP-HA-185 | Step button | "Harness", "Identity", "Config"; aria-label "{step}, step {number}" | A click goes to that step, forward or back, with no check. The current step has `aria-current="step"`, a card background and normal text. The other steps have muted text. Hover shows a card background. The label hides below a window width of 40rem, and the mark stays. | Page | PS-05 | `AddProviderInstanceWizardSteps.tsx` (add-dialog) | W |
| SP-HA-186 | Mark of a step button | "1", "2", "3", or a check icon | A circle of 1.25rem. A step before the current one: a check icon on the primary colour. The current step: its number in the primary colour on a light primary tint. A later step: its number, muted, on a card background. | Page | PS-05 | `AddProviderInstanceWizardSteps.tsx` (add-dialog) | W |
| SP-HA-187 | Body and footer | none | The step content is in a tinted band of the full dialog width. The buttons are in the dialog footer, small size. | Page | PS-05 | `APD` (add-dialog) | W |

### Dialog "Add account": step "Harness"

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-HA-188 | Heading of the step | "Harness" | It is the label of the radio group. | Page | PS-05 | `APD` ("Provider") (add-dialog) | W |
| SP-HA-189 | Radio card of a Harness | "Codex", "Claude", "Cursor" | One card for each Harness: the icon, the label, a radio mark at the right. One column, and two columns from a window width of 40rem. The full card is the click target. The selected card has a primary ring of 2px and a light primary tint. Default: Codex. A change of the Harness clears the draft of the step "Config" (the fields and the key). It keeps a label that the person typed and the colour. | Page | PS-05 | `APD` (add-dialog) | W |
| SP-HA-190 | Footer button "Cancel" | "Cancel" | Ghost, muted. It closes the dialog. Only this step has it. | Page | PS-05 | `APD` (add-dialog) | W |
| SP-HA-191 | Footer button "Configure manually" (Codex only) | "Configure manually" | Outline. It goes to the step "Identity". | Page | PS-05 | `APD` (add-dialog) | W |
| SP-HA-192 | Footer button "Sign in to Codex" (Codex only) | "Sign in to Codex" | Primary. It makes the account with the default label (or the label, colour and fields that the draft has), and shows the sign-in step. | Record | PS-05, PS-03, HA-08 | `APD` (add-dialog) | W |
| SP-HA-193 | Footer button "Next" (Claude and Cursor) | "Next" | Primary. It goes to the step "Identity". | Page | PS-05 | `APD` (add-dialog) | W |

### Dialog "Add account": step "Identity"

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-HA-194 | Row "Label" | "Label" / "Shown in the account list." / placeholder "e.g. Work" | A text field, height 1.75rem, 14rem wide in a wide row. It starts with the default label "Account {n}", where n is the count of accounts of the Harness plus 1 (fixture: "Account 2" for Codex and Cursor, "Account 3" for Claude). Enter goes to the step "Config". When the field is empty at "Add account", the default label is used. | Record: label | PS-05, PS-06, HA-01 | `APD`; the default label is Cogwork (add-dialog, accounts) | W |
| SP-HA-195 | Row "Accent color" | "Accent color" / "Optional marker shown in the picker." | The colour button and popover of the editor (see the editor file). The aria-label uses the label, or the Harness label when the label is empty. Default: no colour. | Record: colour | PS-06 | `APD` (add-dialog, color) | W |
| SP-HA-196 | Footer button "Back" | "Back" | Outline. It goes one step back. The steps "Identity" and "Config" have it. | Page | PS-05 | `APD` (add-dialog) | W |
| SP-HA-197 | Footer button "Next" | "Next" | Primary. It goes to the step "Config". | Page | PS-05 | `APD` (add-dialog) | W |

### Dialog "Add account": step "Config"

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-HA-198 | Fields for Codex | "Binary path", "Launch arguments" | The same rows as the editor section "Runtime": the same titles, descriptions, placeholders ("codex"; none) and save behaviour. The folder field is not here: Cogwork makes the folder (HA-07). | Record | PS-06, HA-07 | `APD` (add-dialog, runtime) | W |
| SP-HA-199 | Fields for Claude | "Binary path", "Auto-compact after", "Compact idle threads", "Launch arguments" | The same rows as the editor, with the same check and error text of "Auto-compact after". The folder field is not here. | Record | PS-06, PS-10a, HA-07 | `APD` (add-dialog, runtime) | W |
| SP-HA-200 | Field for Cursor: row "Cursor API key" | "Cursor API key" / "Optional. Overrides browser sign-in for this account." / placeholder "Paste API key" | A password field, height 1.75rem, 14rem wide in a wide row, no autocomplete, no spell check. | Not a setting: a secret in the Credential store (HA-09) | PS-03, HA-09 | Cogwork (add-dialog) | S: nothing is stored. |
| SP-HA-201 | Footer button "Add account", Codex and Claude | "Add account" | Primary. It makes the account and closes the dialog. | Record | PS-05, HA-01 | `APD` ("Add instance") (add-dialog) | W |
| SP-HA-202 | Footer button "Add account", Cursor with a key | "Add account" | It makes the account with the key saved and closes the dialog. The status of the account is "Authenticated · API key". | Record | PS-05, HA-09 | Cogwork (add-dialog) | W |
| SP-HA-203 | Footer button "Add account", Cursor with no key | "Add account" | It makes the account and shows the sign-in step. | Record | PS-05, PS-03, HA-09 | Cogwork (add-dialog) | W |

### Dialog "Add account": what "Add account" makes, and the sign-in step

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-HA-204 | The id of the new account | Example: label "Work" on Claude gives `claude-work`; "Account 2" on Codex gives `codex-account-2` | The id is the Harness id, "-", and the label in lower case with each run of other characters as one "-". When the id is taken, "-2", "-3" and so on is added. The dialog has no field for the id. A later change of the label does not change the id. | Record: id | HA-02, SET-06 | Cogwork; t3code has a field "Instance ID" (accounts) | W |
| SP-HA-205 | The new account in the list | none | It is after the other accounts of its Harness, and it is selected. It is on, signed out (or "Authenticated · API key"), with "Usage access" off, no usage, and the version of the first account of the Harness (none for Cursor). | Record | PS-05, HA-02 | `APD` (accounts, state) | W |
| SP-HA-206 | Sign-in step: content | The row "Account" of the editor: "Sign in." and the button "Sign in" | The step header is gone. The row works as in the editor: "Sign in", then "Open browser", the copy button, "Cancel", and the paste form of Codex. The person must click "Sign in" to start the flow. | Live | PS-03, HA-08 | `ProviderWizardAuthenticationStep.tsx` (add-dialog, sign-in) | S: the sign-in is not real. |
| SP-HA-207 | Sign-in step: footer button, not signed in | "Skip for now" | Primary, the only button. It closes the dialog. The account stays, signed out. Disabled while a sign-in waits. | Page | PS-03 | `ProviderWizardAuthenticationStep.tsx` (add-dialog) | W |
| SP-HA-208 | Sign-in step: footer button, signed in | "Done" | The same button after the sign-in completes. It closes the dialog. | Page | PS-03 | `ProviderWizardAuthenticationStep.tsx` (add-dialog) | W |

### Section "Advanced"

A card with two setting rows, below the section "Accounts". They use the common section and setting row of the frame (SP-FR-82, SP-FR-84 to SP-FR-93, the switch SP-FR-97, the select SP-FR-98 to SP-FR-100). A problem of one of the two keys shows as the frame says (SP-D16: SP-FR-144, SP-FR-146).

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-HA-209 | Section heading | "Advanced" | The section is always open: it is not a fold. | Page | PS-10a | `PSP` (page, data) | W |
| SP-HA-210 | Row "Compact idle threads": title and description | "Compact idle threads" / "When to compact an idle Claude thread over 200,000 tokens: after you return, or never. Each Claude account can override this." |  | `harnesses.idleCompaction` | PS-10a | `SP` (data) | W |
| SP-HA-211 | Select of that row | aria-label "Compact idle threads"; options "When you return", "Never" | Small. Default "When you return". The menu opens with its right edge at the right edge of the select. A Claude account with "Use default" in its own row follows this value. | `harnesses.idleCompaction`, default `on-return` (values `on-return`, `never`), `machine` | PS-10a | `SP` (data, frame) | S: no effect. |
| SP-HA-212 | Row "Harness update checks": title and description | "Harness update checks" / "Check installed Harness CLIs for newer available versions and fetch model catalog updates. When off, new models may not appear." |  | `harnesses.updateChecks` | PS-07, ST-14a | `SP` (page Maintenance, "Provider update checks") (data) | W |
| SP-HA-213 | Switch of that row | aria-label "Check Harness versions" | Default on. | `harnesses.updateChecks`, default `true`, `machine` | PS-07, ST-14a | `SP` (data, frame) | S: no effect. Off does not remove the advisory or "Update all" in the prototype. |
| SP-HA-214 | Reset button of each row, after the title (SP-FR-109, SP-FR-110, SP-FR-112) | aria-label "Reset Compact idle threads to default" or "Reset Harness update checks to default"; tooltip "Reset to default" | Shows only with "All projects" selected and a value in the settings file of the machine. A click removes the value. | same keys | SET-10 | `SP` (frame) | W |
| SP-HA-215 | Read-only state with a Project selected (SP-FR-115, SP-FR-117) | Tooltip "Saved on this machine. Select All projects to change it." | The control has 50 % opacity and takes no input. A wrapper takes keyboard focus and shows the tooltip. The row shows the value of the machine. | same keys | SET-19, SP-D15 | Cogwork (frame) | W |
| SP-HA-216 | Read-only state when the settings file does not parse (SP-FR-116) | Tooltip "{path} does not parse. Repair the file to change this setting." | The same look as the row above. | same keys | SET-24 | Cogwork (frame) | W |
