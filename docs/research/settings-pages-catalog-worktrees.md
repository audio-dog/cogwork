# Settings pages catalog: Worktrees

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

This file has the page facts and the sections "Creation" and "Branches". The other files of this part:

- [Cleanup](./settings-pages-catalog-worktrees-cleanup.md): section "Cleanup" (SP-WT-25 to SP-WT-54).
- [Build notes](./settings-pages-catalog-worktrees-build-notes.md): what the build must also make, the differences from t3code, the rows left out, the accepted questions (SP-WT-55 to SP-WT-85).
- [Audit additions](./settings-pages-catalog-worktrees-audit-additions.md): rows that an audit of 2026-12-18 added (SP-WT-86 and up): item rows, build rows for the Git decisions, questions that are still open.

## How to read the rows

- **Worktree:** a second working folder of a repository, on its own branch. Cogwork makes one for a thread.
- **Fixture:** data that is written in the prototype code and is not real.
- **Fold:** a line that a click opens and closes.
- **Level:** the thing that the Project picker at the top of the page selects. "All projects" is the machine level. A Project is the Project level.
- **Project file:** the settings file in the folder of the Project (`.cogwork/settings.jsonc` in the prototype). The people who commit to the Project write it. The page never writes it.
- **Source column.** A t3code path starts at `.repos/t3code/apps/web/src/components/`. A prototype file name in parentheses has no prefix: `(worktrees.tsx)` is `apps/desktop/src/renderer/src/components/settings-prototype-page-worktrees.tsx`.
- **Words.** The rows give the words of set A (the t3code words). The maintainer picked set A on 2026-12-18 (SP-D15). Sets B and C are rejected; the catalog of the frame lists them.
- **State.** W = works in the prototype. S = shown only. For each setting row, "W" is for the value: the build must make the effect on a real worktree (see the build notes).

## Scope of each setting of the page

The order of the sources of a value, from low to high: the default, the machine Settings file, the Project file, the value that a person set for the Project in the app (ADR 0062).

| Key                                  | Default                 | Scope                        |
| ------------------------------------ | ----------------------- | ---------------------------- |
| `worktrees.location`                 | `""`                    | machine                      |
| `worktrees.startFromRemote`          | `true`                  | machine+Project+Project file |
| `worktrees.submodules`               | `"recursive"`           | machine+Project+Project file |
| `worktrees.branchNaming`             | `"static"`              | machine+Project+Project file |
| `worktrees.branchPrefix`             | `"cogwork"`             | machine+Project+Project file |
| `worktrees.branchInstructions`       | `""`                    | machine+Project+Project file |
| `worktrees.cleanup.onThreadDelete`   | `false`                 | machine+Project              |
| `worktrees.cleanup.onMerge`          | `true`                  | machine+Project              |
| `worktrees.cleanup.afterDays`        | `30`                    | machine+Project              |
| `worktrees.cleanup.settledAfterDays` | `null`                  | machine+Project              |
| `worktrees.cleanup.unchanged`        | `false`                 | machine+Project              |
| `worktrees.cleanup.keepWhen`         | `"uncommitted-changes"` | machine+Project              |

The part "Project file" is decided only for `worktrees.submodules` (PF-05). For the other four keys it is open: SP-WT-101.

## Facts for each setting row of this part

A row with a key is a shared row part (`settings-prototype-row.tsx`, `settings-prototype-layout.tsx`). The catalog of the frame has its rows (prefix `SP-FR-`). The facts that a build of this page needs:

- **Layout (SP-FR-84 to SP-FR-93).** Title 14 px, medium. Description 12 px, muted, maximum width 42rem. The control is at the right; in a row narrower than 32rem it goes below the text at full width.
- **Value for a Project.** With a Project selected, a row shows the value that applies to that Project. A change saves for that Project in the app. It never changes the Project file.
- **Reset button (SP-FR-109 to SP-FR-114).** A small back-arrow button after the title, only when the file of the selected level has the key. Tooltip: "Reset to default" (machine), "Reset to inherited value" (Project). Aria label: "Reset ${title} to default". It removes the key. A value that comes from the Project file shows no reset button and no mark (SP-D1): it looks the same as a default.
- **Read-only (SP-FR-115 to SP-FR-118).** A machine-only setting with a Project selected, or a Settings file that does not parse: the control is at 50 % opacity and does not react. Tooltips: "Saved on this machine. Select All projects to change it." and "${path} does not parse. Repair the file to change this setting."
- **Problem (SP-D16: display A).** A file of the selected level with a problem gives a warning banner at the top of the page (SP-FR-144, SP-FR-145). The row of the key shows a warning line below its description: the path and the message (SP-FR-146). No warning icon shows after the title (that was display B, rejected).
- **Select (SP-FR-98 to SP-FR-100).** Small size. The button shows the label of the value. The menu opens below, aligned to the right edge of the button. The options are in one `SelectGroup` (SP-D5). A pick saves at once.
- **Text field (SP-FR-106).** No automatic capitals, no spell check. It saves when the cursor leaves the field, without the spaces at the ends. A text that did not change saves nothing.

## Worktrees

### Page

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-WT-1 | Page entry in the settings sidebar, and the page heading (h1) | "Worktrees" | The entry is the last of the sidebar group "Code", after "Source control & issues". Its icon is a node tree. The heading is the first line of the page (SP-D8). Three sections in this order: "Creation", "Branches", "Cleanup". | not a setting: a page | ST-01, SP-D8 | `settings/WorktreesSettings.tsx` (`settings-prototype-pages.ts`, `worktrees.tsx`) | W |
| SP-WT-2 | Project picker sentence below the heading | "Applying settings for", then a button with "All projects" or the name of a Project | The page shows the sentence. Each row of the page is a setting, except "Delete now" and "Last run" (SP-WT-35 to SP-WT-47), which are the same at each level. | not a setting: the selected level | PJ-10, SET-18, SP-D15 | `settings/SettingsScopeSentence.tsx` (`settings-prototype-project-selector.tsx`) | W |

### Creation

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-WT-3 | Section heading | "Creation" | Section id `worktree-creation`. The card has "Worktree location", "Start from remote", then the fold "Advanced". | not a setting | GI-08, GI-16 | `settings/WorktreesSettings.tsx` (`worktrees-data.ts`) | W |
| SP-WT-4 | Row "Worktree location" | Title: "Worktree location". Description: "Folder where new worktrees are created, on any drive, such as D:\worktrees or ~/worktrees. Existing worktrees stay where they are. Leave empty to use the Cogwork Data folder." | The first row. Hidden search words: "worktree location folder directory path drive external disk". | `worktrees.location`, default `""`, machine | GI-08, GC-10 | `settings/StorageSettings.tsx` (`worktrees-data.ts`) | W |
| SP-WT-5 | Text field of "Worktree location" | Aria label: "Worktree location". Placeholder: "Default". | A text field (see "Text field" above). An empty text means the default place in the Data folder. The prototype does no check of the path. | the same key | GI-08, GC-10 | `settings/StorageSettings.tsx` (`settings-prototype-row.tsx` `TextControl`) | W |
| SP-WT-6 | Read-only state of "Worktree location" for a Project | Tooltip: "Saved on this machine. Select All projects to change it." | With a Project selected the row stays visible. The field shows the machine value at 50 % opacity and does not react. No reset button. | the same key | SET-19 | `settings/settingsLayout.tsx` (`settings-prototype-row.tsx`) | W |
| SP-WT-7 | Row "Start from remote" with a switch | Title: "Start from remote". Description: "Uses the latest commit of the base branch’s tracked remote branch, even if its name differs. Otherwise uses the same-named branch on origin. Uses your local branch if that remote branch is missing." Aria label of the switch: "Start new worktrees from remote by default". | Default: on. Hidden search words: "new worktrees start remote origin latest fetched branch local". Fixture: the Project file of "cogwork" sets it to off, so the switch is off for that Project with no reset button. | `worktrees.startFromRemote`, default `true`, machine+Project+Project file | GI-16, GC-13, SET-20 | `settings/WorktreesSettings.tsx` (`worktrees-data.ts`) | W |
| SP-WT-8 | Fold "Advanced", the last line of the card | "Advanced" | A line of 40 px with a right arrow and the word, 12 px, medium, muted; normal colour on hover. A click, or Enter or Space with the focus on it, opens or closes it. The arrow turns 90° when open. Closed by default. A search result for "Submodules" opens it first. It holds one row: SP-WT-9. | not a setting: view state, not kept | GI-08, SET-09 | `settings/AdvancedSettings.tsx` (`settings-prototype-layout.tsx` `AdvancedSettings`) | W |
| SP-WT-9 | Row "Submodules" in the fold | Title: "Submodules". Description: "How new worktrees populate git submodules." | Hidden search words: "git submodule init recursive top-level none worktree project file". Fixture: the machine file has "Recursive" (a reset button shows at the machine level, though the value is the default). For "cogwork", the Project file has "Skip" and the person set "Top level only" in the app, so the row shows "Top level only" with a reset button; a reset then shows "Skip". | `worktrees.submodules`, default `"recursive"`, machine+Project+Project file | GI-08, PF-05, SET-20 | `settings/ProjectDefaultsSettings.tsx` (`worktrees-data.ts`) | W |
| SP-WT-10 | Select of "Submodules" | Aria label: "Worktree submodules". Options: "Recursive", "Top level only", "Skip". | Values: `"recursive"`, `"top-level"`, `"none"`. | the same key | GI-08 | `settings/ProjectDefaultsSettings.tsx` (`settings-prototype-row.tsx` `SelectControl`) | W |

### Branches

The section has one row that always shows ("Worktree branch naming"), and one row below it that depends on the value.

| Value of "Worktree branch naming" | Row below it                            | Extra text               |
| --------------------------------- | --------------------------------------- | ------------------------ |
| "Static prefix" (default)         | "Branch prefix" (SP-WT-15)              | none                     |
| "Semantic prefix"                 | none                                    | the status line SP-WT-14 |
| "Custom instructions"             | "Branch naming instructions" (SP-WT-18) | none                     |

The value is the value that applies at the selected level. Fixture: for the Project "cogwork" the Project file gives "Semantic prefix"; for "billing-api" it gives "Custom instructions".

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-WT-11 | Section heading | "Branches" | Section id `worktree-branches`. | not a setting | GI-04 | `settings/BranchNamingSettings.tsx` (`worktrees-data.ts`) | W |
| SP-WT-12 | Row "Worktree branch naming" | Title: "Worktree branch naming". Description: "Choose how new worktree branches are named from your first message." | The first row of the section. Hidden search words: "static semantic prefix custom prompt instructions feat fix refactor chore". | `worktrees.branchNaming`, default `"static"`, machine+Project+Project file | GI-04, GC-14, SET-01 | `settings/BranchNamingSettings.tsx` (`worktrees.tsx` `BranchNamingRows`) | W |
| SP-WT-13 | Select of "Worktree branch naming" | Aria label: "Worktree branch naming". Options: "Static prefix", "Semantic prefix", "Custom instructions". | Values: `"static"`, `"semantic"`, `"custom"`. A pick changes the row below at once (see the table above). The values of the hidden rows stay saved. | the same key | GI-04 | `settings/BranchNamingSettings.tsx` (`settings-prototype-row.tsx`) | W |
| SP-WT-14 | Status line of the naming row | "The model chooses a prefix that describes the work, such as feat/add-search, fix/login-timeout, or refactor/auth." | Shows below the description only when the value is "Semantic prefix". 12 px, muted. | the same key | GI-04 | `settings/BranchNamingSettings.tsx` (`worktrees-data.ts` `statusByValue`) | W |
| SP-WT-15 | Row "Branch prefix" | Title: "Branch prefix". Description: "For example, cogwork or cogwork/ produces cogwork/add-search. Leave empty for no prefix." | Shows only when the naming value is "Static prefix". It is a full setting row with its own reset button. Fixture: the machine file has "ts". | `worktrees.branchPrefix`, default `"cogwork"`, machine+Project+Project file | GI-04 | `settings/BranchNamingSettings.tsx` (`worktrees.tsx` `BranchPrefixRow`) | W |
| SP-WT-16 | Text field of "Branch prefix" | Aria label: "Branch prefix". Placeholder: "No prefix". | A text field (see "Text field" above). An empty text is a value: no prefix. The prototype does no check of the characters. | the same key | GI-04 | `settings/BranchNamingSettings.tsx` (`settings-prototype-row.tsx` `TextControl`) | W |
| SP-WT-17 | Search entry "Branch prefix" | Title: "Branch prefix" | The result goes to the row "Worktree branch naming" (SP-WT-12), because the prefix row can be hidden. | `worktrees.branchPrefix` | SET-09 | Cogwork (`worktrees-data.ts` `searchTargetId`) | W |
| SP-WT-18 | Row "Branch naming instructions" | Title: "Branch naming instructions". Description: "Appended to the naming prompt. The model returns the complete branch name; no prefix or suffix is added." | Shows only when the naming value is "Custom instructions". The row has no control at the right. The text area SP-WT-19 is below the description, inside the row. It is a full setting row with its own reset button. | `worktrees.branchInstructions`, default `""`, machine+Project+Project file | GI-04 | `settings/BranchNamingSettings.tsx` (`worktrees.tsx` `BranchInstructionsRow`) | W |
| SP-WT-19 | Text area of "Branch naming instructions" | Aria label: "Branch naming instructions". Placeholder: "Use julius/ followed by the issue ID and a short description." | 4 lines high, maximum width 42rem, 12 px above it and 14 px below it. It saves when the cursor leaves the field, without the spaces at the ends. In a read-only state it is at 50 % opacity and does not react. | the same key | GI-04 | `settings/BranchNamingSettings.tsx` (`worktrees.tsx`) | W |
| SP-WT-20 | Search entry "Branch naming instructions" | Title: "Branch naming instructions" | The result goes to the row "Worktree branch naming" (SP-WT-12). | `worktrees.branchInstructions` | SET-09 | Cogwork (`worktrees-data.ts`) | W |
| SP-WT-21 | Reset button of the naming row | Tooltip: "Reset to default" or "Reset to inherited value". Aria label: "Reset Worktree branch naming to default". | It removes only `worktrees.branchNaming`. The prefix and the instructions keep their values. | `worktrees.branchNaming` | SET-10 | `settings/settingsLayout.tsx` (`settings-prototype-row.tsx`) | W |
| SP-WT-22 | Reset button of "Branch prefix" | Aria label: "Reset Branch prefix to default" | Shows when the file of the selected level has the key. At the machine level a reset gives "cogwork". | `worktrees.branchPrefix` | SET-10 | the same | W |
| SP-WT-23 | Reset button of "Branch naming instructions" | Aria label: "Reset Branch naming instructions to default" | Shows when the file of the selected level has the key. | `worktrees.branchInstructions` | SET-10 | the same | W |
| SP-WT-24 | Problem state of a row, from the fixture | Problem kinds: "Value not valid", "Unknown key". Messages: `"all" is not valid. Expected "recursive", "top-level", "none". The value is ignored.` and "Cogwork has no setting with this key. The key is ignored." | The fixture for the Project file of "billing-api" has `worktrees.submodules: "all"` (a bad value) and `worktrees.branchNamingMode` (a key that does not exist). This fixture is always there. With "billing-api" selected, the banner shows, and the row "Submodules" shows the warning line and the value of the next source. The unknown key shows only in the banner. Shared rows: SP-FR-132, SP-FR-133, SP-FR-144 to SP-FR-146. | `worktrees.submodules` | SET-08, PF-16 | Cogwork (`settings-prototype-data.ts`, `settings-prototype-resolve.ts`) | W |
