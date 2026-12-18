#### Settings rows: the list and the editor of one instance

Order: the list switch, then the editor sections "{display name}", "Setup", "Runtime", "Environment", "Models". [S] `PIC:1433-1604`.

| # | Row title (exact t3code words) | Description (exact words) | Control (kind; options with their labels; default) | t3code setting key | Project can override (yes/no) | Feature ID | Answer (In/Later/Never/Out) | Proposal (Add/Defer/Reject) | Source (file:line) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | (no title; list row) aria-label "Enable {provider}" | none | Switch. Default on for Codex and Claude, off for Cursor. | `providerInstances.{id}.enabled` | yes: `projectSettingsOverrides.{projectId}.providerInstances.{id}.enabled` | PS-01, PS-05 | In | Add | `PIC:1300-1311`; `CS:1281-1284`, `:1317-1319`, `:1981-1995` |
| 2 | (no title; list row, Project scope only) tooltip "Overridden for this project" | Popover with two layers: "Project" On/Off (effective, with a check mark), "Device" On/Off | Icon button, aria-label "Overridden for this project. Show where this value comes from". Then a reset button, aria-label "Reset {provider} enablement to default", tooltip "Reset to the device setting". | same as row 1 | yes (this is the override marker) | PS-05 | In | Add | `PIC:673-756`, `:1285-1298` |
| 3 | "Status" | The status content: "Authenticated as {email}" + " · {method}" + " · {detail}", or the headline + " · {detail}". Then the restart notice (server message), the update button, and the URL sign-in block. | Read only. The email is hidden until a click: aria-label "Toggle account email visibility", tooltips "Click to reveal email" / "Click to hide email". | none (live state) | no | PS-01 | In | Add | `PIC:1109-1134`, `:1350-1402`, `:1436`, `:234-248` |
| 4 | "Display name" | none | Text input, saved on commit. Placeholder: the driver label ("Codex", "Claude", "Grok Build") or "Instance label". Default empty. | `providerInstances.{id}.displayName` | no | PS-06 | In | Add | `PIC:1437-1465`; `CPI:81` |
| 5 | (in the "Display name" row, left of the input) "Accent color" | none | Colour picker in a popover: a saturation area, a hue slider (aria-label "Accent color hue"), a hex input (aria-label "Custom hex accent color"), "Add color", "Clear color". Trigger aria-label "Change accent color for {provider}" or "Add accent color for {provider}". Default none. | `providerInstances.{id}.accentColor` | no | PS-06 | In | Add | `PIC:1448-1453`; `ProviderAccentColorPicker.tsx:62-166`; `CPI:82` |
| 6 | "Usage access" | Claude: "Reads its session history, and its sign-in to match limits to your account and ask Anthropic for your reset credits." Codex: "Reads its session history." Cursor: "Asks Grok Build for your account's usage, using the API key you gave T3 Code." | Switch, aria-label "Usage access for {provider}". On = `allowed`, off = `denied`. Default: not set (shows off). | `providerInstances.{id}.usageAccess` | no | US-02 | In | Add | `PIC:1466-1479`; `apps/web/src/components/usage/UsageAccessReads.tsx:5-23`; `CPI:74-85` |
| 7 | "Account" (section "Setup") | See "Sign-in" below. | Buttons: "Sign in", "Retry sign-in", "Change account", "Sign out", "Cancel", "Open browser", copy link, "Open docs". Select "Sign-in method". | none (state of the CLI) | no | PS-03 | In | Add | `PAS:180-357` |
| 8 | "Runtime" (section "Setup", only when the server can install the CLI) | "Install and manage {name}." | Status text and a button. See "Install" below. | none | no | PS-03 | In | Add | `PSS:221-341`; `PSP:1446-1457` |
| 9 | "Environment" (section "Setup", only with row 8) | "Device that runs this provider." | The environment label, and the button "Enable {name}" when the instance is off. | none | no | — | Out (remote) | Reject | `PSS:64-80` |
| 10 | "Grok Build API key" (section "Setup", Cursor only) | "Optional. Overrides browser sign-in for this provider." | Secret input, placeholder "Paste API key". A saved value never shows. Clear button, aria-label "Clear {field}". Writes the environment variable `CURSOR_API_KEY`, marked sensitive. | `providerInstances.{id}.environment[]` (name `CURSOR_API_KEY`) | no | PS-03, SE-04 | In | Add | `packages/provider-cursor/src/client.ts:12-20`; `PIC:361-428`, `:1485-1509` |
| 11 | "Grok Build account" (section "Setup", Cursor only) | "Using CURSOR_API_KEY. Remove it from this provider's environment to use browser sign-in." | Read only. Shows when the server reports `canAuthenticate: false` for a Cursor instance. | none | no | PS-03 | In | Add | `PSP:1471-1479` |
| 12 | "Binary path" (section "Runtime"; Codex and Claude) | Codex: "Path to the Codex binary used by this instance." Claude: "Path to the Claude binary used by this instance." | Text input, saved on commit. Placeholder "codex" or "claude". Default: the name `codex` or `claude` on PATH. | `providerInstances.{id}.config.binaryPath` | no | PS-06 | In | Add | `CS:771-777`, `:847-853`; `PSF:675-728` |
| 13 | "CODEX_HOME path" (Codex) | "Custom Codex home and config directory." | Text input. Placeholder "~/.codex". Default empty. | `providerInstances.{id}.config.homePath` | no | PS-06 | In | Add | `CS:778-788` |
| 14 | "Shadow home path" (Codex) | "Account-specific Codex home. Keeps auth.json separate while sharing state from CODEX_HOME." | Text input. Placeholder "~/.codex-t3/personal". Default empty. | `providerInstances.{id}.config.shadowHomePath` | no | PS-06 | In | Reject | `CS:789-800` |
| 15 | "CLAUDE_CONFIG_DIR path" (Claude) | "Custom Claude home and config directory. Keeps .claude.json and .claude separate." | Text input. Placeholder "~/.claude". Default empty. | `providerInstances.{id}.config.homePath` | no | PS-06 | In | Add | `CS:854-861` |
| 16 | "Auto-compact after" (Claude) | "Compact after 100,000 to 1,000,000 tokens. Leave empty to use Claude's default." | Text input. Placeholder "e.g. 300000". Accepts empty, or a number from 100000 to 1000000. A bad value shows "Enter a valid value. It was not saved." Default empty. | `providerInstances.{id}.config.autoCompactWindow` | no | PS-10a | In | Add | `CS:819`, `:878-891`; `PSF:709-725` |
| 17 | "Compact idle threads" (Claude) | "When to compact an idle thread over 200,000 tokens: after you return, just before its prompt cache expires, or never. Overrides the default in Providers > Advanced." | Select: "Use default" (default), "When you return", "Before the cache expires (beta)", "Never". | `providerInstances.{id}.config.idleCompaction` | no | PS-10a | In | Add | `CS:821-839`, `:892-904` |
| 18 | "Launch arguments" (Codex and Claude) | Codex: "Additional CLI arguments passed to codex app-server on session start." Claude: "Additional CLI arguments passed on session start." | Text input (one string). Claude placeholder "e.g. --chrome". Codex has no placeholder. Default empty. | `providerInstances.{id}.config.launchArgs` | no | PS-06 | In | Add | `CS:801-807`, `:867-877` |
| 19 | "Variables" (section "Environment") | "API keys, base URLs, and other per-instance CLI settings." | Button "Add variable". Each variable is a box with: a name input (placeholder "VARIABLE_NAME", aria-label "Environment variable name {number}"), a remove button (aria-label "Remove environment variable {name}"), a value input (placeholder "value", aria-label "Environment variable value {number}"), and a lock toggle (aria-label "Mark environment variable {name} as sensitive"; tooltip "Sensitive, stored separately" or "Plain text"). A new variable is sensitive by default. Default: no variables. | `providerInstances.{id}.environment[]` (`name`, `value`, `sensitive`) | no | PS-06, SE-04 | In | Add | `PIC:430-671`, `:1541-1564`; `CPI:83` |
| 20 | (section "Models"; one row for each model) aria-label "Show {name} in the model picker" | Tooltip: "Shown in picker", "Hidden from picker", or "Custom models are always shown in the picker" | Switch. Default on (shown). | `providerModelPreferences.{id}.hiddenModels[]` | no | MO-09 | In | Add | `PMS:560-563`, `:716`; `PSP:1498-1507`; `CS:545` |
| 21 | (section "Models"; one row for each model) "Move up" / "Move down" | aria-label "Move {name} up" / "Move {name} down" | Two icon buttons. Default: the order of the server. | `providerModelPreferences.{id}.modelOrder[]` | no | MO-09 | In | Add | `PMS:634-658`; `PSP:1520-1524` |
| 22 | (section "Models"; one row for each model) "Add to favorites" / "Remove from favorites" | aria-label "Add {name} to favorites" / "Remove {name} from favorites" | Star toggle. Default off. | `favorites[]` (`provider`, `model`) | no | MO-12 | In | Add | `PMS:580-587`; `PSP:1508-1519` |
| 23 | (section "Models") "Enable all" / "Disable all" | none | Button. It hides or shows each built-in model. | `providerModelPreferences.{id}.hiddenModels[]` | no | MO-09 | In | Add | `PMS:371-386` |
| 24 | (section "Models") "Add custom model" | none | Button, then a text input for the slug with "Add" and "Cancel". Placeholder: Codex "gpt-6.7-codex-ultra-preview", Claude "claude-sonnet-5", Cursor "claude-sonnet-4-6". Enter adds. Escape cancels. | `providerInstances.{id}.config.customModels[]` | no | MO-08 | In | Add | `PMS:23-29`, `:414-426`, `:480-515` |
| 25 | (section "Models"; custom model row) "Edit name and options" | See "Custom model editor" below. | Icon button, aria-label "Edit {slug}". Opens the editor below the row. | `providerInstances.{id}.config.customModels[]` | no | MO-08 | In | Add | `PMS:673-680`; `CME:320-405` |
| 26 | (section "Models"; custom model row) "Remove custom model" | none | Icon button, aria-label "Remove {slug}". | `providerInstances.{id}.config.customModels[]` | no | MO-08 | In | Add | `PMS:691-698` |

Notes on the rows:

- Row 1. In Project scope the switch writes the Project override, not the value of the machine. [S] `PIC:997-1003`, `PSP:967-978`. The switch shows the effective value for the Project. [S] `PIC:872`.
- Row 1. The Project override shows only when the page scope is a Project and the server has the capability `projectProviderInstanceOverrides`. [S] `PSP:594-598`, `:999-1000`.
- Row 2. The marker and the reset button show only when the Project has a value of its own. [S] `PIC:1285`.
- Rows 4 to 26. No Project override exists for these. The Project override of an instance has only the field `enabled`. [S] `CS:1281-1284`.
- Rows 12 to 18. Labels and descriptions come from the schema annotations of the driver (`title`, `description`). They are not built in the component. [S] `PSF:327-343`, `CS:762-910`.
- Row 12 to 18. The section "Runtime" shows only when the driver has one or more visible fields. Cursor has none. [S] `PIC:1530`.
- Row 14. Cogwork change: HA-07. Cogwork makes the folder of a second account itself, and the folder holds only the sign-in. HA-04 lists one "folder" in the record. So the proposal is one folder field for each account, and no "Shadow home path" field. This proposal is not certain.
- Rows 13 and 15. Cogwork change: HA-06, HA-07. The first account uses the person's own folder (Host login). A person can point an account at a folder of their own. The label needs a Cogwork word ("folder"), not the name of the environment variable. Could not confirm the label.
- Row 16, 17. Cogwork change: none found. PS-10a is In.
- Row 18. PS-10b: `--chrome` is Later. The placeholder "e.g. --chrome" must change.
- Row 19. The name must match `^[a-zA-Z_][a-zA-Z0-9_]*$`. A row with a bad name stops the save of all rows, and the name input is marked invalid. [S] `PIC:93`, `:136-143`, `:464-475`.
- Row 19. Footer text: "Sensitive values are stored separately and never returned to the app." With a saved secret: "Sensitive values are stored separately and never returned to the app. Enter a new value to rename a saved one or make it plain text." [S] `PIC:662-666`.
- Row 19. A sensitive value can also come from a secret provider (the `SecretSourceInput` control). SE-02 and SE-03 are Later, so the source menu is Defer. Only the pasted value is Add. [S] `PIC:618-636`.
- Row 10. The variable `CURSOR_API_KEY` does not show again in "Variables": the generic list leaves out the names that have a field of their own. [S] `PIC:1039-1044`.
- Row 10, 11. Cogwork change: HA-09. The key is in the Credential store, and Cogwork gives it to the SDK explicitly. It is not an environment variable of the account.
- Row 6. The row shows only for a driver that has a usage reader (Codex, Claude, Cursor are in the list). [S] `PIC:1005-1007`; `apps/web/src/components/usage/usageProviders.ts:17-32`.
- Row 6. Cogwork change: HA-16, HA-17. Cogwork reads the limits through the interface of each Harness. The Claude text names "reset credits", and US-06 (reset credits) is Later. The description must change.
- Row 3. "Continue authentication": a block with the server message, the URL in a code box, and the button "Continue authentication". It shows only for an ACP Registry URL sign-in. PS-08 is Later: Defer. [S] `PIC:1378-1400`.

Editor header of one instance. [S] `PIC:1317-1347`, `:1435`.

| Part | Exact words | Condition | Answer | Proposal | Source |
| --- | --- | --- | --- | --- | --- |
| Section title | The display name, with the driver icon | always | In | Add | `PIC:1435` |
| Badge | The `badgeLabel` of the driver (for example "Early Access" for Kiro) | Codex, Claude and Cursor have no badge | Later (R4) | Defer | `PIC:1319-1323` |
| Version | For example "v1.2.3" in code style | the server reports a version | In (PS-14) | Add | `PIC:1092-1094`; `PST:129-137` |
| Version advisory icon | See "Version advisory" | an advisory exists | In (PS-14) | Add | `PIC:1325` |
| Reset button | aria-label "Reset {provider} provider settings to default" | the default instance has saved settings | In (PS-06) | Add | `PSP:1487-1494` |
| Delete button | aria-label "Delete instance {instanceId}" | the instance is not the default | In (PS-05) | Add | `PIC:1333-1344`; `PSP:1482-1486` |

Cogwork change: HA-02. The first account has no delete action. t3code has the same rule.

Empty and error states of the editor column:

| State | Exact words | Source |
| --- | --- | --- |
| No row selected, the target is gone | "This provider instance is no longer available on this device." | `PSP:1152-1153` |
| No rows | "No providers configured." | `PSP:1154` |
| Unknown driver | Row "Driver": "This instance uses {driver}, which is not available in this build. Its configuration is preserved." | `PIC:1415-1430` |
| Old server drops a field | Toast "Could not update provider instance" / "This environment does not support this setting. Update T3 Code on it." | `PSP:857-866` |

Cogwork change: HA-11. A thread that selects a deleted account shows a banner. t3code has no rule for this case.
