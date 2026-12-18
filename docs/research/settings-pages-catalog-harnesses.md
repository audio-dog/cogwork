# Settings pages catalog: Harnesses

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

This file has the page frame, the layout, the header of the section "Accounts", and the list of fixture states. The other files of this part:

- `settings-pages-catalog-harnesses-list.md`: the account list, the on and off switch, the version advisory.
- `settings-pages-catalog-harnesses-editor.md`: the editor header, the confirm dialogs, "Status", "Usage", "Display name", the accent colour picker, "Usage access".
- `settings-pages-catalog-harnesses-sign-in.md`: the section "Setup" (Runtime, Account, the Cursor rows).
- `settings-pages-catalog-harnesses-runtime.md`: the sections "Runtime" and "Environment".
- `settings-pages-catalog-harnesses-models.md`: the section "Models".
- `settings-pages-catalog-harnesses-add-dialog.md`: the dialog "Add account", and the section "Advanced".
- `settings-pages-catalog-harnesses-notes.md`: what the build must also make.
- `settings-pages-catalog-harnesses-decisions.md`: differences from t3code, rows left out, accepted answers, open questions.
- `settings-pages-catalog-harnesses-audit-additions.md`: rows that the audit of 2026-12-18 added (SP-HA-304 and higher): item rows, build rows, rows left out, and the check against HA-01 to HA-33.

## Words and short forms (used in each file of this part)

- A **Harness account** ("account") is one sign-in of one Harness on this machine (HA-01).
- The **first account** of a Harness has the name of the Harness as its id (`codex`, `claude`, `cursor`). It always exists (HA-02).
- The **name** of an account is the Harness label, or "{Harness label} · {label}" when the account has a label. Example: "Claude · Work". "{name}" in a Words cell means this text.
- The **editor** is the right column. It shows the selected account.
- Column Setting: **Record** = not a setting; a field of the Harness account record in the Control store (HA-04, SET-07). **Live** = not a setting; a state that the daemon reports. **Page** = not a setting; state of the page only.
- Column Source, t3code files in `apps/web/src/components/settings/`: `PSP` = `ProviderSettingsPanel.tsx`, `PIC` = `ProviderInstanceCard.tsx`, `PAS` = `ProviderAuthenticationSection.tsx`, `PSS` = `ProviderSetupSection.tsx`, `PSF` = `ProviderSettingsForm.tsx`, `PMS` = `ProviderModelsSection.tsx`, `CME` = `CustomModelEditor.tsx`, `APD` = `AddProviderInstanceDialog.tsx`, `PST` = `providerStatus.ts`, `ACP` = `ProviderAccentColorPicker.tsx`, `SP` = `SettingsPanels.tsx`.
- Column Source, prototype files: "(x)" = `settings-prototype-page-harnesses-x.tsx` or `.ts`. "(page)" = `settings-prototype-page-harnesses.tsx`. "(frame)" = `settings-prototype-layout.tsx` and `settings-prototype-row.tsx`.
- The row sizes are Tailwind values from the code. 1rem = 16px.
- The words of the frame are set A, the t3code words (SP-D15). A problem in a Settings file shows as a banner on the page and as warning text at the row (SP-D16). This part has no row for a rejected variant.
- `SP-FR-n` is a row of the frame catalog (`settings-pages-catalog-frame*.md`). `SP-MP-n` is a row of the model picker catalog (`settings-pages-catalog-model-picker.md`).

## Fixture states and the product state that each one stands for

The prototype has four accounts with fixed data. The date of the fixture is 2026-12-17.

| Fixture | What the prototype shows | Product state |
| --- | --- | --- |
| Codex: `updateVersion` "0.180.0" | "Update all", the advisory icon, "Install v0.180.0" | The daemon found a newer CLI version for the Harness (PS-07, ST-14a). |
| Codex: usage "No usage left until 14:05" for "All models" | A usage line in the list and in the editor | Usage state "no usage left until a time" for each model of the account (HA-18, HA-19). |
| Claude: usage "Has usage"; Claude Haiku 4.5 hidden | "Has usage"; one model in "Hidden from picker" | Usage state "has usage"; a person hid one model. |
| Claude · Work: `signInExpiresOn` 2026-12-22 (5 days) | "Sign-in expires on 22 Dec", "Sign in again" | A sign-in that ends in 7 days or less (HA-14). |
| Claude · Work: usage of "Claude Opus 4.5" ends, "Other models" has usage | Two usage lines | A limit window that applies to one model family only (HA-18). |
| Claude · Work: label, colour `#d97706`, variable `ANTHROPIC_BASE_URL` | Colour dot, one variable box | An account that is not the first, with a record that a person changed. |
| Cursor: signed out, usage access off | "Signed out" with a yellow dot, usage "Not known" | An account with no sign-in and no key (HA-15). Usage "not known" (HA-18). |
| Cursor in the Project "docs-site": value `false` | "Disabled" and a reset button, only with that Project selected | A Project that has its own value of the switch (SET-06). |
| "Checked 2m ago" | The refresh text | The time of the last check of HA-13. |
| No fixture | "Not installed", "Authenticated · API key", "Signed in." (no email) | Reachable only with the code or with actions (a pasted key). The build needs a real state for each. |

## Harnesses

### Page frame

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-HA-1 | Sidebar entry of the page, in the group "Agents", first entry (SP-FR-26) | "Harnesses" | Robot icon. The order in the group is Harnesses, Tools, Threads. | Page | PS-01 | t3code "Providers" (`settings-prototype-pages.ts`) | W |
| SP-HA-2 | Page heading (h1) (SP-FR-64) | "Harnesses" | The page has no header bar (SP-D8). The button "Restore machine defaults" does not show on this page. | Page | SP-D8 | Cogwork (frame) | W |
| SP-HA-3 | Sentence with the Project picker, below the heading (SP-FR-67, SP-FR-70 to SP-FR-75) | "Applying settings for" + the picker ("All projects", then each Project) | The selection changes three things on this page: the value that each account switch shows and writes; the reset button of each switch; the two rows of "Advanced" become read-only. Nothing else changes: the record of an account is for the machine. | Page | SET-06, SP-D15 | `PSP` (`settings-prototype-project-selector.tsx`) | W |
| SP-HA-4 | Order of the sections | "Accounts", "Advanced" | No section has a description line. | Page | PS-01 | `PSP` (data) | W |
| SP-HA-5 | Search entries of the page (SP-FR-54, SP-FR-58 to SP-FR-61) | Titles: the name of each account; "Compact idle threads"; "Harness update checks". Path: "Harnesses › Accounts" or "Harnesses › Advanced" | The search also matches the key and the terms "account harness enable disable on off sign in", "compact idle claude tokens cache", "installed cli versions newer available codex claude cursor update". A result opens the page, scrolls to the list row or the setting row, gives it focus, and shows a pulse (2 times, 650ms, none with reduced motion). A result for an account does not select the account. | Page | SET-09 | Cogwork (data, `settings-prototype-search.ts`) | W |

### Section "Accounts": layout

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-HA-6 | Section card | none | One card with a border and round corners (0.75rem). It holds the list and the editor. The page content has a maximum width of 56rem. | Page | PS-01 | `PSP` (page) | W |
| SP-HA-7 | Two-column layout | none | From a width of 48rem of the page content (a container query, not the window width): a grid with the list (17rem) and the editor (the rest). The height is the smaller of 44rem and the window height minus 11rem, and not less than 32rem. Each column scrolls on its own. The list has a border on its right side. | Page | PS-01, PS-05 | `PSP` (page) | W |
| SP-HA-8 | One-column layout | none | Below 48rem: the list is above the editor, with a border below the list. The card has no fixed height, and the page scrolls. A selection does not scroll to the editor. | Page | PS-01 | `PSP` (page) | W |
| SP-HA-9 | Background of the list column | none | A light muted tint (10 %). Lines divide the rows. | Page | PS-01 | `PSP` (page) | W |
| SP-HA-10 | Selection of an account | none | One account is always selected. On open it is the first row (Codex). A new account becomes the selection. When the selected account is removed, the first row becomes the selection. The selection is not in the URL and it is lost when the page closes. | Page | PS-05 | `PSP` (state) | W |

### Section "Accounts": header

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-HA-11 | Section heading (h2) (SP-FR-76, SP-FR-78, SP-FR-79) | "Accounts" | The section is a search target with the id `harness-accounts`. | Page | HA-01 | `PSP` ("Providers") (page) | W |
| SP-HA-12 | Icon button next to the heading | aria-label "Add account"; tooltip "Add account" | A small ghost button with a plus icon. It opens the dialog "Add account". The tooltip is above the button. | Page | PS-05, HA-01 | `PSP` (page) | W |
| SP-HA-13 | Button "Update all", right side of the header | "Update all" | A small ghost text button. It shows only when one or more accounts have an update. A click updates each of them, and the button goes. | Live | PS-07, ST-14a | `ProviderUpdatesAction.tsx` (page) | S: the version changes at once. The build must run the update of each Harness CLI, show progress, and show a failure. |
| SP-HA-14 | Tooltip of "Update all" | The labels of the Harnesses that have an update, each one time, with ", " between. Fixture: "Codex" | Above the button. | Live | PS-07 | `ProviderUpdatesAction.tsx` (page) | W |
| SP-HA-15 | Refresh button, right of "Update all" | Icon; text "Checked 2m ago", then "Checked just now" after a click; text for screen readers "Refresh account status" | A small ghost button with a refresh icon. The time is in a monospace font with fixed-width digits. The text "Checked …" hides below a window width of 40rem, and the icon stays. A click starts a check of each account. | Live: the time of the last check | PS-01, HA-13 | `PSP` (page, state) | S: only the text changes, and it does not age. The build must run the check of HA-13, show that it runs, and show a time that stays correct. |
| SP-HA-16 | Tooltip of the refresh button | "Refresh account status" | Above the button. | Page | PS-01 | `PSP` (page) | W |
