# Settings pages catalog: Threads

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

Parts of this page in other files: the section "Snooze" is in `settings-pages-catalog-threads-snooze.md`. The sections "Auto-settle" and "Text generation" are in `settings-pages-catalog-threads-auto-settle-text-generation.md`. The lists "The build must also make", "Different from t3code", "Left out", "Accepted" and "Still open" are in `settings-pages-catalog-threads-notes.md`. The model picker and the effort control (SP-MP-…) are in `settings-pages-catalog-model-picker.md`. The rows of the audit (SP-TH-119 and up) are in `settings-pages-catalog-threads-audit-additions.md`. The shared frame (SP-FR-…) is in `settings-pages-catalog-frame*.md`.

How to read the tables:

- **Source.** `S/` = `.repos/t3code/apps/web/src/components/settings/`. The prototype file is in parentheses: `threads`, `threads-data`, `threads-rows` are `settings-prototype-page-<name>` in `apps/desktop/src/renderer/src/components/`. `row` = `settings-prototype-row.tsx`. `layout` = `settings-prototype-layout.tsx`.
- **Setting.** `machine` = one value for the machine. `machine+Project` = a Project can override it. `machine+Project+Project file` = the Project file (`.cogwork/settings.jsonc`) can hold it too. PF-04 and PF-05 decide the Project file: of this page it holds only `threads.workspace`. The prototype code also accepts each other key that a Project can override, but not `threads.permissions` (SP-TH-102): the Setting column gives the decided scope.
- **State.** W = works in the prototype (the value is kept in memory). S = shown only. No setting of this page has an effect on a thread or a Run in the prototype: the build must make each effect real.
- The words are the words of the accepted set "t3code words". The words "Prototype option" and "Prototype: …" are not product words.

## Threads

The page is in the group "Agents" of the settings sidebar. The heading of the page is "Threads". Below the heading is the sentence "Applying settings for" with the Project picker ("All projects" or one Project): SP-TH-123. A section is SP-FR-76 and SP-FR-82, a switch is SP-FR-97, a select is SP-FR-98 to SP-FR-101, a text field is SP-FR-106. The order of the sections: New projects, New threads, Snooze, Usage limits, Restarts, Auto-settle, Text generation.

### What each setting row of this page has (the shared row)

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-TH-1 | Layout of a setting row | none | Pointer: SP-FR-84 to SP-FR-93 (title, description, status, reset place, control, content below, wide and narrow layout at 512 px). | not a setting | ADR 0062 | frame | W |
| SP-TH-2 | Reset button of a row | "Reset to default", "Reset to inherited value", "Reset {title} to default" (SP-D15) | Pointer: SP-FR-109 to SP-FR-113, words SP-FR-164 to SP-FR-166. | each setting | SP-D1, SP-D15 | frame | W |
| SP-TH-3 | Read-only state: a Project is selected and the setting is for the machine only | "Saved on this machine. Select All projects to change it." (SP-D15) | Pointer: SP-FR-115, SP-FR-117, SP-FR-119, words SP-FR-168. On this page: SP-TH-8, 10, 26, 27, 30, 32. | each `machine` setting | SP-D15 | frame | W |
| SP-TH-4 | Read-only state: the file of the level does not parse | "{path} does not parse. Repair the file to change this setting." | Pointer: SP-FR-116 to SP-FR-118, words SP-FR-172. It applies to each definition row of the page. It does not apply to SP-TH-38 and SP-TH-63 (see SP-TH-131, SP-TH-132). | each setting | ADR 0062 | frame | W |
| SP-TH-5 | Problem of a Settings file on this page | "{file path} {message}" at the row | Pointer: problem display A (SP-D16): the banner at the top of the page (SP-FR-144, SP-FR-145) and the warning text in the status line of the row (SP-FR-146). Kinds: SP-FR-131 to SP-FR-134. | each setting | SP-D16 | frame | W |
| SP-TH-6 | Search targets of this page | The title of each Setting definition of the page (also "Model effort", "Fallback model effort", "Text generation model effort", "Keep threads with a PR"), and the two extra targets "Snooze options" and "Days of inactivity before auto-settle" | Pointer: SP-FR-54, SP-FR-55, SP-FR-58 to SP-FR-62. A result shows "Threads › {section}". The three effort results jump to the row of their model (SP-TH-119 to SP-TH-121). The result "Keep threads with a PR" jumps to "Auto-settle inactive threads" (SP-TH-122). | not a setting | ADR 0062 | `S/settingsSearch.ts` (threads-data) | W |

### New projects

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-TH-7 | Section heading | "New projects" | No description and no header action. | not a setting | PJ-18 | `S/SettingsPanels.tsx:2017` (threads-data) | W |
| SP-TH-8 | Row "Add project starts in" | Title: "Add project starts in". Description: "Leave empty to use "~/" when the Add Project browser opens." | Read-only with a Project selected (SP-FR-115). | `threads.addProjectBaseDirectory`, default empty text, `machine` | PJ-18 | `S/SettingsPanels.tsx:2017-2047` (threads-data) | W |
| SP-TH-9 | Text input of SP-TH-8 | Placeholder: "~/". Aria label: "Add project base directory". | It saves when the focus leaves it, with the spaces at the two ends removed, and only when the text changed. Enter does not save. No capital letters by default and no spelling check (SP-FR-106). Limits: SP-TH-136. | as SP-TH-8 | PJ-18 | `S/SettingsPanels.tsx:2017-2047` (row) | W |
| SP-TH-10 | Row "Clone into host folders" | Title: "Clone into host folders". Description: "Clones go to github.com/owner/repo under the folder above, like ghq." | Read-only with a Project selected. | `threads.ghqCloneLayout`, default off, `machine` | PJ-18 | `S/SettingsPanels.tsx:2048-2071` (threads-data) | W |
| SP-TH-11 | Switch of SP-TH-10 | Aria label: "Clone into host folders" | Off by default. | as SP-TH-10 | PJ-18 | same | W |

### New threads

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-TH-12 | Section heading | "New threads" | No description. | not a setting | MO-01 | `S/ProjectDefaultsSettings.tsx:351-439` | W |
| SP-TH-13 | Row "Model" | Title: "Model". Description, All projects, value "Automatic": "Default model for new threads, selected automatically. Projects can override it." All projects, a model: "Default model for new threads. Projects can override it." A Project: "Model for new threads in this project." | The same setting shows on the Projects page for a selected Project (SP-PR-22). | `threads.defaultModel`, default `automatic`, `machine+Project` | MO-01, MO-07, PJ-10 | `S/ProjectDefaultsSettings.tsx:139-221` (threads-rows) | W |
| SP-TH-14 | Model picker and effort control of SP-TH-13 | Trigger: "Automatic" or the model name. Aria label: "Model: {name}". Effort aria label: "Model effort: {level}". | SP-MP-1 to SP-MP-30. With "Automatic" the effort button hides (SP-MP-24) and the popover opens on "Favorites" (SP-MP-8). The reset of the row gives "Automatic" (SP-MP-10, SP-MP-30). | model as SP-TH-13. Effort: `threads.defaultModelEffort`, default `medium`, `machine+Project` (SP-TH-119) | MO-01, MO-07, SP-D6 | `S/ProjectDefaultsSettings.tsx:139-221` (model-picker) | W |
| SP-TH-15 | Status line of "Model" for a Harness that is turned off | "OpenCode is turned off." | It shows below the description when the value is the fixture model `opencode:big-pickle`. The trigger then shows "OpenCode · big-pickle" with no icon. The effort button hides. A problem text of the key shows below this line (SP-FR-146). A person cannot pick this value in the app: only a file can hold it. | not a setting: a state of the Harness | MO-01 | `S/ProjectDefaultsSettings.logic.ts:59-62` (threads-data) | S: the build shows "{Harness} is turned off." for each Harness that is off. |
| SP-TH-16 | Row "Permissions" | Title: "Permissions". Description, All projects: "Default permissions for new threads. Projects can override them." A Project: "Permissions for new threads in this project." | The Project file cannot hold this key: a Project file that has it gets a problem ("This file cannot hold this setting. The key is ignored.", SP-FR-134) and a row on Projects › Actions (SP-PR-88). | `threads.permissions`, default `full-access`, `machine+Project` | MO-06, ST-31, PF-04 | `S/ProjectDefaultsSettings.tsx:366-437` (threads-rows) | W |
| SP-TH-17 | Select trigger of "Permissions" | Aria label: "Default permissions". The label of the current option. | A small select (SP-FR-98, SP-FR-99). No option is disabled: the select has no Harness (SP-TH-83). At the start of the trigger: the icon of the current option, muted. The popup aligns to the end of the trigger and does not move to put the current item on the trigger. Its width follows its content: at least the width of the trigger, at most the free width. | as SP-TH-16 | MO-06, SP-D7, SP-D5 | `chat/runtimeModeConfig.ts:25-41` (row) | W |
| SP-TH-18 | The form of each option in the popup | See SP-TH-19 to SP-TH-22 | Two lines. Line 1: the icon (muted) and the label in medium weight. Line 2: the description, very small and muted. It wraps, 72 wide (18rem) at most (SP-FR-101). All options are in one group (SP-D5). | as SP-TH-16 | SP-D7, SP-D5 | `S/ProjectDefaultsSettings.tsx:366-437` (row) | W |
| SP-TH-19 | Option "Supervised" | Label: "Supervised". Description: "Ask before commands and file changes." Icon: a lock. | Value `approval-required`. | as SP-TH-16 | MO-06, SP-D7 | `chat/runtimeModeConfig.ts` (threads-data) | W |
| SP-TH-20 | Option "Auto-accept edits" | Label: "Auto-accept edits". Description: "Auto-approve edits, ask before other actions." Icon: a pencil. | Value `auto-accept-edits`. | as SP-TH-16 | MO-06, SP-D7 | same | W |
| SP-TH-21 | Option "Auto" | Label: "Auto". Description: "Supported providers approve routine actions; others still ask." Icon: a shield with a check. | Value `auto`. | as SP-TH-16 | MO-06, SP-D7 | same | W |
| SP-TH-22 | Option "Full access" | Label: "Full access". Description: "Allow commands and edits without prompts." Icon: a shield with a cross. | Value `full-access`. The default. | as SP-TH-16 | MO-06, SP-D7 | same | W |
| SP-TH-23 | Row "Workspace" | Title: "Workspace". Description, All projects: "Where new threads start. Projects and their Project file can override it." A Project: "Where new threads in this project start." | The same setting shows on the Projects page (SP-PR-24). The reset button shows at the two levels. | `threads.workspace`, default `local`, `machine+Project+Project file` | GI-01, PF-05, PJ-10 | `S/ProjectDefaultsSettings.tsx:222-268` (threads-rows) | W |
| SP-TH-24 | Select of "Workspace" | Aria label: "Default workspace". Options: "Current checkout" (`local`), "New worktree" (`worktree`). | A small select with plain one-line options, no icons (SP-FR-100). | as SP-TH-23 | GI-01 | same (row) | W |

### Usage limits

A usage limit is the limit of a Harness account on how much a person can use it in a period.

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-TH-25 | Section heading | "Usage limits" | The order of the rows: Fallback model, Runs use the fallback model, Resume after usage limits, Snooze until limits reset. | not a setting | HA-22 | `S/SettingsPanels.tsx:2083` | W |
| SP-TH-26 | Row "Fallback model" | Title: "Fallback model". Description: "Used for new threads when the default model's provider is out of usage." | With a Project selected the row stays and is read-only (SP-FR-115). The status line "OpenCode is turned off." shows for the fixture value, as SP-TH-15. | `threads.fallbackModel`, default `none`, `machine` | PJ-17, HA-22 | `S/ProjectDefaultsSettings.tsx:270-349` (threads-rows) | W |
| SP-TH-27 | Model picker and effort control of SP-TH-26 | Trigger: "None" or the model name. Aria label: "Fallback model: {name}". Effort aria label: "Fallback model effort: {level}". | SP-MP-1 to SP-MP-30. With "None" the effort button hides (SP-MP-24). The reset button of the row is the one way back to "None" (SP-MP-10). | model as SP-TH-26. Effort: `threads.fallbackModelEffort`, default `medium`, `machine` (SP-TH-120) | PJ-17, SP-D6 | same (model-picker) | W |
| SP-TH-28 | Row "Runs use the fallback model" | Title: "Runs use the fallback model". Description: "Start a Run on the fallback model when the model of the Run is out of usage." A Run is one start of an agent for a Work item, with no person present. | A Project can override it, so it works with a Project selected while its neighbours are read-only. | `threads.runsUseFallbackModel`, default off, `machine+Project` | HA-29, PJ-17 | Cogwork (threads-data) | W |
| SP-TH-29 | Switch of SP-TH-28 | Aria label: "Runs use the fallback model" | Off by default. It does not depend on "Fallback model": it can be on while the model is "None". | as SP-TH-28 | HA-29 | Cogwork | W |
| SP-TH-30 | Row "Resume after usage limits" | Title: "Resume after usage limits". Description: "Automatically resume threads when their usage limits reset. You can cancel auto-resume in each thread." | Read-only with a Project selected. | `threads.autoResumeLimited`, default off, `machine` | TC-14, HA-24, HA-28 | `S/SettingsPanels.tsx:2083-2098` (threads-data) | W |
| SP-TH-31 | Switch of SP-TH-30 | Aria label: "Resume after usage limits" | Off by default. | as SP-TH-30 | TC-14 | same | W |
| SP-TH-32 | Row "Snooze until limits reset" | Title: "Snooze until limits reset". Description: "Snooze threads until their usage limits reset. Enable auto-resume to continue the agent after the reset." | Read-only with a Project selected. | `threads.snoozeLimited`, default off, `machine` | TC-14, TH-16, HA-24 | `S/SettingsPanels.tsx:2099-2114` (threads-data) | W |
| SP-TH-33 | Switch of SP-TH-32 | Aria label: "Snooze until limits reset" | Off by default. It does not turn SP-TH-31 on, and it is not disabled when SP-TH-31 is off. | as SP-TH-32 | TC-14 | same | W |

### Restarts

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-TH-34 | Section heading | "Restarts" | One row. The section is between "Usage limits" and "Auto-settle". | not a setting | TC-09 | Cogwork (threads-data) | W |
| SP-TH-35 | Row "Continue threads after restarts" | Title: "Continue threads after restarts". Description: "Automatically resume interrupted threads after an update, crash, or machine restart." | A Project can override it. | `threads.continueAfterRestart`, default on, `machine+Project` | TC-09 | `S/SettingsPanels.tsx:2387-2526` (the Maintenance page of t3code) (threads-data) | W |
| SP-TH-36 | Switch of SP-TH-35 | Aria label: "Continue threads after restarts" | On by default. | as SP-TH-35 | TC-09 | same | W |
