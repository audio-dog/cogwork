# Catalog of the Settings pages prototype: Harnesses

First pass. The maintainer did not review these rows. Prototype: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

This file has the item tables. The file `settings-pages-prototype-catalog-harnesses-notes.md` has the differences from t3code, the rows left out, and the open questions.

Words used here:

- A **Harness account** ("account") is one sign-in of one Harness on this machine (HA-01).
- The **first account** of a Harness has the name of the Harness as its id. A person cannot delete it (HA-02).
- The **editor** is the right column. It shows the selected account.
- "Local" in the State column means that the control changes only the state of the page.

Short names in the Source column: `PSP` = `settings/ProviderSettingsPanel.tsx`, `PIC` = `settings/ProviderInstanceCard.tsx`, `PAS` = `settings/ProviderAuthenticationSection.tsx`, `PSS` = `settings/ProviderSetupSection.tsx`, `PSF` = `settings/ProviderSettingsForm.tsx`, `PMS` = `settings/ProviderModelsSection.tsx`, `APD` = `settings/AddProviderInstanceDialog.tsx`, `PST` = `settings/providerStatus.ts`, `SP` = `settings/SettingsPanels.tsx`.

## Harnesses

### Section "Accounts": header and list

| ID | Item | Sys | Serves | Source | State |
|---|---|---|---|---|---|
| SP-400 | The section has two columns from a width of 48rem: the list of accounts (17rem) and the editor. Below 48rem the list is above the editor. | S | PS-01, PS-05 | `PSP` | W |
| SP-401 | Icon button "Add account" next to the title. It opens the dialog "Add account". | S | PS-05 | `PSP` | W |
| SP-402 | Button "Update all". It shows when one or more accounts have an update. The tooltip lists the Harness names. | S | PS-07, ST-14a | `ProviderUpdatesAction.tsx` | W (local) |
| SP-403 | Button "Checked 2m ago", with the tooltip "Refresh account status". After a click the text is "Checked just now". | S | PS-01, HA-13 | `PSP` | W (local) |
| SP-404 | List row of an account: the Harness icon, a colour dot when the account has a colour, the name, the version (for example "v2.1.347"). A click selects the account ("Select {name}"). | S | PS-01, PS-05 | `PIC` | W |
| SP-405 | A list row of an account that is off has 60 % opacity when it is not selected. | S | PS-05 | `PIC` | W |
| SP-406 | Status line "Disabled" (the switch is off). | S | PS-01 | `PIC`, `PST` | W |
| SP-407 | Status line "Not installed · CLI not detected on PATH.", with a red dot. | S | PS-01, HA-15 | `PST` | S |
| SP-408 | Status line "Signed out", with a yellow dot. | S | PS-01, HA-15 | `PST` | W |
| SP-409 | Status line "Authenticated · {plan}" (for example "Authenticated · Claude Max"). | S | PS-01 | `PST` | W |
| SP-410 | Status line "Authenticated · API key" (a Cursor account with a pasted key). | S | PS-01, HA-09 | `PST` | W |
| SP-411 | Switch "Enable {name}" on each list row. It is a setting for the machine and for a Project. | S | PS-05, SET-06 | `PIC` | W |
| SP-412 | Source mark on the switch. It shows where the value comes from: the Project, the machine, or the default. | S | PS-05, SET-06 | `PIC` | W |
| SP-413 | Reset button on the switch. It shows when the selected level has a value of its own. | S | PS-05, SET-06 | `PIC` | W |
| SP-414 | Last list entry "Add account". It opens the dialog. | S | PS-05 | `PSP` | W |
| SP-415 | Version advisory icon on a list row and in the editor header ("Update available, view details"). A click opens a popover. | S | PS-07, PS-14 | `PIC` | W |
| SP-416 | Popover text "Update available" and "Update available: install v0.180.0.". | S | PS-07, PS-14 | `PIC`, `PST` | W |
| SP-417 | Popover button "Install v0.180.0". It updates the Harness CLI. | S | PS-07, ST-14a | `PIC` | W (local) |
| SP-418 | Popover line "or, update manually using", the update command, and the button "Copy update command" (tooltip "Copy command"). | S | PS-07 | `PIC` | W |
| SP-419 | Empty state of the editor: "No accounts configured." | S | PS-05 | `PSP` | S |

### Section "Accounts": editor of one account

| ID | Item | Sys | Serves | Source | State |
|---|---|---|---|---|---|
| SP-420 | Editor header: the icon, the name, the version, the version advisory icon. | S | PS-01, PS-14 | `PIC` | W |
| SP-421 | Reset button in the header ("Reset {name} account settings to default"). It shows for a first account that has saved fields. | S | PS-06 | `PSP` | W |
| SP-422 | Confirm dialog "Reset the {name} account to its defaults?" / "Its saved settings, including any custom binary path, will be removed." / "Cancel", "Reset". | S | PS-06 | `PSP` | W |
| SP-423 | Delete button in the header ("Delete account {id}"). It does not show for a first account. | S | PS-05, HA-02 | `PIC`, `PSP` | W |
| SP-424 | Confirm dialog "Remove the {name} account?" / "Its saved settings, including any custom binary path, will be removed." / "Cancel", "Remove". | S | PS-05 | `PSP` | W |
| SP-425 | Row "Status": "Authenticated as {email} · {plan}", or the status line of the list. | S | PS-01 | `PIC` | W |
| SP-426 | The email is hidden until a click ("Toggle account email visibility", "Click to reveal email", "Click to hide email"). | S | PS-01 | `PIC` | W |
| SP-427 | Button "Install v0.180.0" in the row "Status", when an update is available. | S | PS-07, ST-14a | `PIC` | W (local) |
| SP-428 | Row "Display name": a text field. The placeholder is the Harness name. | S | PS-06 | `PIC` | W |
| SP-429 | Accent colour button in the row "Display name" ("Add accent color for {name}" or "Change accent color for {name}"). It opens a popover. | S | PS-06 | `settings/ProviderAccentColorPicker.tsx` | W |
| SP-430 | Colour popover: a hue slider ("Accent color hue"), a hex field ("Custom hex accent color"), "Add color", "Clear color". | S | PS-06 | `settings/ProviderAccentColorPicker.tsx` | W |
| SP-431 | Row "Usage access" with a switch ("Usage access for {name}"). Codex: "Reads its session history." | S | US-02 | `PIC`, `usage/UsageAccessReads.tsx` | W |
| SP-432 | "Usage access" for Claude: "Reads its session history, and its sign-in to match limits to your account." | S | US-02 | `usage/UsageAccessReads.tsx` | W |
| SP-433 | "Usage access" for Cursor: "Asks Cursor for your account's usage, using the API key you gave Cogwork." | S | US-02, HA-17 | `usage/UsageAccessReads.tsx` | W |
| SP-434 | Section "Setup", row "Runtime": "Install and manage {name}.", with the status "Installed." or "Not installed.". Claude and Codex only. | S | PS-03 | `PSS` | S |
| SP-435 | Button "Install {name}" in the row "Runtime", when the CLI is not installed. | S | PS-03 | `PSS` | S |
| SP-436 | Note "Uses the custom binary path below. Installation keeps that path." when a binary path is set. | S | PS-03, PS-06 | `PSS` | W |
| SP-437 | Section "Setup", row "Account": "Signed in as {email}", "Signed in.", or "Sign in.". | S | PS-03 | `PAS` | W |
| SP-438 | Button "Sign in" (signed out), "Retry sign-in" (after a cancel), or "Change account" (signed in). It is disabled when the account is off or the CLI is not installed. | S | PS-03, HA-08 | `PAS` | W (local) |
| SP-439 | Select "Sign-in method": "Harness default" and the methods of the Harness. It shows when the Harness has two or more methods (Claude in the fixture). | S | PS-03 | `PAS` | S |
| SP-440 | Sign-in that waits: "Finish signing in in your browser.", "Open browser", "Copy sign-in link", "Cancel". | S | PS-03 | `PAS` | W (local; "Open browser" completes the sign-in) |
| SP-441 | Paste form of Claude: "Paste the code", a password field, "Continue". | S | PS-03 | `PAS` | W (local) |
| SP-442 | Paste form of Codex: "If the final localhost page does not load, paste its full URL here.", a URL field, "Continue". | S | PS-03 | `PAS` | W (local) |
| SP-443 | Button "Sign out", with the confirm "Sign out of {name}?" / "This stops running threads that share this sign-in. Thread history is kept." | S | PS-03 | `PAS` | W (local) |
| SP-444 | Cursor, row "Cursor API key": "Optional. Overrides browser sign-in for this account.", a secret field "Paste API key". A saved key never shows. | S | PS-03, SE-04, HA-09 | `PIC`, `packages/provider-cursor/src/client.ts` | W (local) |
| SP-445 | Cursor, button "Clear Cursor API key". | S | PS-03, HA-09 | `PIC` | W |
| SP-446 | Cursor, row "Cursor account": "Using the Cursor API key. Remove it from this account to use browser sign-in." It replaces the row "Account" when a key is saved. | S | PS-03, HA-09 | `PSP` | W |
| SP-447 | Section "Runtime", row "Binary path": "Path to the {Codex or Claude} binary used by this account." | S | PS-06 | `PSF`, `packages/contracts/src/settings.ts` | W |
| SP-448 | Row "CODEX_HOME path": "Custom Codex home and config directory." | S | PS-06, HA-07 | `PSF` | W |
| SP-449 | Row "CLAUDE_CONFIG_DIR path": "Custom Claude home and config directory. Keeps .claude.json and .claude separate." | S | PS-06, HA-07 | `PSF` | W |
| SP-450 | Row "Auto-compact after" (Claude): "Compact after 100,000 to 1,000,000 tokens. Leave empty to use Claude's default." A bad value shows "Enter a valid value. It was not saved." | S | PS-10a | `PSF` | W |
| SP-451 | Row "Compact idle threads" (Claude), a select: "Use default", "When you return", "Never". | S | PS-10a | `PSF` | W |
| SP-452 | Row "Launch arguments". Codex: "Additional CLI arguments passed to codex app-server on session start." Claude: "Additional CLI arguments passed on session start." | S | PS-06 | `PSF` | W |
| SP-453 | Section "Environment", row "Variables": "API keys, base URLs, and other per-account CLI settings.", with the button "Add variable". | S | PS-06, SE-04 | `PIC` | W |
| SP-454 | One box for each variable: a name field ("VARIABLE_NAME"), a value field ("value"), a remove button. A bad name is marked. | S | PS-06 | `PIC` | W |
| SP-455 | Lock toggle of a variable: "Sensitive, stored separately" or "Plain text". A new variable is sensitive. A saved sensitive value does not show. | S | SE-04 | `PIC` | W |
| SP-456 | Footer text "Sensitive values are stored separately and never returned to the app.", with a second sentence when a secret is saved. | S | SE-04 | `PIC` | W |

### Section "Accounts": models of one account

| ID | Item | Sys | Serves | Source | State |
|---|---|---|---|---|---|
| SP-457 | Field "Filter models". It shows from 8 models. Escape clears it. "No models match." when the filter finds nothing. | S | MO-09 | `PMS` | W |
| SP-458 | Button "Enable all" or "Disable all". It shows or hides each built-in model. | S | MO-09 | `PMS` | W |
| SP-459 | Count line: "{n} models · {n} favorites · {n} hidden". | S | MO-09, MO-12 | `PMS` | W |
| SP-460 | Group labels "Favorites", "All", "Hidden from picker". | S | MO-09, MO-12 | `PMS` | W |
| SP-461 | Model row: the name, the slug, and the labels "Fast mode" and "No reasoning". | S | MO-09 | `PMS` | S |
| SP-462 | Star on a model row: "Add to favorites" or "Remove from favorites". | S | MO-12 | `PMS` | W |
| SP-463 | Buttons "Move up" and "Move down" on a model row. | S | MO-09 | `PMS` | W |
| SP-464 | Switch "Show {name} in the model picker" (tooltip "Shown in picker" or "Hidden from picker"). | S | MO-09 | `PMS` | W |
| SP-465 | Button "Add custom model": a slug field, "Add", "Cancel". Enter adds. Escape cancels. | S | MO-08 | `PMS` | W |
| SP-466 | Errors of the slug: "Enter a model slug.", "That model is already built in.", "Model slugs must be 256 characters or less.", "That custom model is already saved." | S | MO-08 | `PMS` | W |
| SP-467 | Custom model row: the mark "custom", and a switch that is disabled ("Custom models are always shown in the picker"). | S | MO-08 | `PMS` | W |
| SP-468 | Button "Edit name and options" on a custom model. It opens the field "Display name" with "Save" and "Cancel". | S | MO-08 | `settings/CustomModelEditor.tsx` | W (the name only) |
| SP-469 | Button "Remove custom model". | S | MO-08 | `PMS` | W |

### Dialog "Add account"

| ID | Item | Sys | Serves | Source | State |
|---|---|---|---|---|---|
| SP-470 | Title "Add account", description "Add an account of a Harness.". | S | PS-05, HA-01 | `APD` | W |
| SP-471 | Step header with three steps: "Harness", "Identity", "Config". A click on a step goes to it. | S | PS-05 | `settings/AddProviderInstanceWizardSteps.tsx`, `ui/wizard.tsx` | W |
| SP-472 | Step "Harness": one card for each of "Codex", "Claude", "Cursor". A person selects one. | S | PS-05 | `APD` | W |
| SP-473 | Footer of the step "Harness" for Codex: "Cancel", "Configure manually", "Sign in to Codex". "Sign in to Codex" adds the account and goes to the sign-in step. | S | PS-05, PS-03 | `APD` | W |
| SP-474 | Footer of the step "Harness" for Claude and Cursor: "Cancel", "Next". | S | PS-05 | `APD` | W |
| SP-475 | Step "Identity", row "Label": "Shown in the account list.", placeholder "e.g. Work". | S | PS-05, PS-06 | `APD` | W |
| SP-476 | Step "Identity", row "Accent color": "Optional marker shown in the picker.", with the colour button. | S | PS-06 | `APD` | W |
| SP-477 | Footer of the steps "Identity" and "Config": "Back", then "Next" or "Add account". | S | PS-05 | `APD` | W |
| SP-478 | Step "Config" for Claude and Codex: the Runtime fields, without the folder field. | S | PS-06, HA-07 | `APD` | W |
| SP-479 | Step "Config" for Cursor: the row "Cursor API key". With no key, "Add account" goes to the sign-in step. | S | PS-03, HA-09 | Cogwork | W |
| SP-480 | Sign-in step: the row "Account", and the button "Done" (signed in) or "Skip for now". | S | PS-03 | `settings/ProviderWizardAuthenticationStep.tsx` | W (local) |

### Section "Advanced"

| ID | Item | Sys | Serves | Source | State |
|---|---|---|---|---|---|
| SP-481 | Row "Compact idle threads": "When to compact an idle Claude thread over 200,000 tokens: after you return, or never. Each Claude account can override this." Select: "When you return", "Never". For the machine only. | S | PS-10a | `SP` | W |
| SP-482 | Row "Harness update checks": "Check installed Harness CLIs for newer available versions and fetch model catalog updates. When off, new models may not appear." A switch, on by default. For the machine only. | S | PS-07, ST-14a | `SP` (page Maintenance, section "Updates") | W |

### New for Cogwork

| ID | Item | Sys | Serves | Source | State |
|---|---|---|---|---|---|
| SP-483 | List row line "Sign-in expires on 22 Dec", with a yellow dot. It shows from 7 days before the date. | S | HA-14 | Cogwork | W |
| SP-484 | The same line in the row "Status", with the button "Sign in again". The button starts the sign-in. | S | HA-14 | Cogwork | W (local) |
| SP-485 | List row line "No usage left until 14:05". It shows only when the account, or one model of it, has no usage left. | S | HA-18 | Cogwork | S |
| SP-486 | Editor row "Usage": "Has usage", "No usage left until {time}", or "Not known". One line for each group of models when the groups differ (for example "Claude Opus 4.5: No usage left until Mon 09:00"). | S | HA-18 | Cogwork | S |
| SP-487 | The usage state is "Not known" when "Usage access" is off or the account is signed out. | S | HA-18, US-02 | Cogwork | W |
