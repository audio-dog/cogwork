# Settings pages catalog: Source control & issues

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

This file has the page facts and the sections "Repositories" and "Version Control". The other files of this part:

- [GitHub host](./settings-pages-catalog-source-control-github-host.md): section "Source control providers" (SP-SC-17 to SP-SC-42).
- [Issue trackers](./settings-pages-catalog-source-control-issue-trackers.md): section "Issue trackers" (SP-SC-43 to SP-SC-60).
- [Commits and pull requests](./settings-pages-catalog-source-control-commits-and-pull-requests.md): section "Commits & pull requests" (SP-SC-61 to SP-SC-75).
- [Build notes](./settings-pages-catalog-source-control-build-notes.md): what the build must also make, the differences from t3code, the rows left out, the accepted questions (SP-SC-76 to SP-SC-116).
- [Audit additions](./settings-pages-catalog-source-control-audit-additions.md): rows that an audit of 2026-12-18 added to each of these tables (SP-SC-117 and up). Read it with the build notes.

## How to read the rows

- **Fixture:** data that is written in the prototype code and is not real.
- **Fold:** a line that a click opens and closes.
- **Level:** the thing that the Project picker at the top of the page selects. "All projects" is the machine level. A Project is the Project level.
- **Details:** the part of a row that the arrow button of the row opens.
- **Source column.** A t3code path starts at `.repos/t3code/apps/web/src/components/`. A prototype file name in parentheses has no prefix: `(source-control-hosts.tsx)` is `apps/desktop/src/renderer/src/components/settings-prototype-page-source-control-hosts.tsx`.
- **Words.** The rows give the words of set A (the t3code words). The maintainer picked set A on 2026-12-18 (SP-D15). Sets B and C are rejected; the catalog of the frame lists them.
- **State.** W = works in the prototype. S = shown only.

## Facts for each setting row of this part

A row with a key in the column "Setting" is a shared row part (`settings-prototype-row.tsx`, `settings-prototype-layout.tsx`). The catalog of the frame has its rows (prefix `SP-FR-`); each fact below gives the IDs. The model picker has the prefix `SP-MP-`. The facts that a build of this page needs:

- **Layout (SP-FR-84 to SP-FR-93).** The title is 14 px, medium weight. The description is 12 px, muted, with a maximum width of 42rem. The control is at the right. When the row is narrower than 32rem, the control goes below the text and takes the full width.
- **Reset button (SP-FR-109 to SP-FR-114).** A small back-arrow button shows after the title only when the file of the selected level has the key. Tooltip at the machine level: "Reset to default". Tooltip for a Project: "Reset to inherited value". Aria label: "Reset ${title} to default". It removes the key from the file. No other mark shows the source of a value (SP-D1).
- **Read-only, cause 1 (SP-FR-115, SP-FR-117).** A Project is selected and the setting is machine only. The control shows at 50 % opacity and does not react. A focus or a hover on it shows the tooltip "Saved on this machine. Select All projects to change it." The row has no reset button.
- **Read-only, cause 2 (SP-FR-116).** The Settings file of the selected level does not parse. The same look. Tooltip: "${path} does not parse. Repair the file to change this setting."
- **Problem (SP-D16: display A).** When a file of the selected level has a problem, a warning banner shows at the top of the page, below the Project picker sentence and above "Repositories" (SP-FR-144, SP-FR-145). A row whose key has the problem shows a warning line below its description: the path of the file and the message (SP-FR-146). The row has no warning icon after the title: that was display B, which is rejected. The kinds and the words: SP-FR-131 to SP-FR-143.
- **Search (SP-FR-58 to SP-FR-62).** A result of the settings search opens the page, scrolls the row to the middle, gives it the focus and shows a ring. A row in a closed fold opens the fold first.

## Source control & issues

### Page

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-SC-1 | Page entry in the settings sidebar, and the page heading (h1) | "Source control & issues" | The entry is in the sidebar group "Code", after "Projects" and before "Worktrees". Its icon is a git branch. The heading is the first line of the page (SP-D8). The page has five sections in this order: "Repositories", "Version Control", "Source control providers", "Issue trackers", "Commits & pull requests". Shared rows: SP-FR-30 (the entry), SP-FR-64 (the heading). | not a setting: a page | ST-01, SP-D8 | `settings/SourceControlSettings.tsx` (`settings-prototype-pages.ts`, `source-control.tsx`) | W |
| SP-SC-2 | Project picker sentence below the heading | "Applying settings for", then a button with "All projects" or the name of a Project | The page shows the sentence. A Project selection changes only the rows that are settings: SP-SC-4, SP-SC-6 to SP-SC-11 and the section "Commits & pull requests". The sections "Version Control", "Source control providers" and "Issue trackers" show the same content and stay active at each level. Shared rows: SP-FR-67 to SP-FR-75. | not a setting: the selected level (a search parameter `project`) | PJ-10, SET-18, SP-D15 | `settings/SettingsScopeSentence.tsx` (`settings-prototype-project-selector.tsx`) | W |

### Repositories

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-SC-3 | Section heading | "Repositories" | An h2, 16 px, semibold. The rows are in one card with a border and a line between rows. Section id `source-control-repositories`. | not a setting | GI-13, GI-25 | `settings/SourceControlSettings.tsx` (`source-control-data.ts`) | W |
| SP-SC-4 | Row with a switch | Title: "Automatically pull". Description: "Keeps the default branch current when the checkout has no local changes or commits." Aria label of the switch: "Default automatic pull". | Default: off. A click changes the value at the selected level. The description is the same at the machine level and for a Project. For a Project the switch shows the value that applies to the Project. Reset button as in "Facts for each setting row". Hidden search words: "automatic pull default branch current fetch update checkout". | `sourceControl.autoPull`, default `false`, machine+Project+Project file (the Project file part is open: SP-SC-115) | GI-13, GC-A1, SET-01 | `settings/ProjectDefaultsSettings.tsx` (`source-control-data.ts`) | W for the value. S for the effect: the build must make the pull real. |
| SP-SC-5 | Row | Title: "Git fetch interval". Description: "Refresh remote branch status in the background." | The second row of "Repositories". The control has three parts when the value is on (SP-SC-6, SP-SC-7, SP-SC-9) and two parts when it is off (SP-SC-8, SP-SC-9), in one line with a gap of 12 px. Hidden search words: "automatic remote branch refresh background credentials security keys seconds off". | `sourceControl.gitFetchIntervalSeconds`, default `30`, machine. The value is a whole number from 5 to 3600, or `null` for off. | GI-25, GC-44, GC-A1, SET-01 | `settings/BackgroundActivitySettings.tsx` (`source-control-data.ts`, `settings-prototype-row.tsx` `NumberControl`) | W for the value. S for the effect: the build must make the fetch timer real. |
| SP-SC-6 | Number field in the row "Git fetch interval" | Aria label: "Git fetch interval in seconds" | Shows only when the value is a number. Height 28 px, width 5rem, text at the right. Minimum 5, maximum 3600, step 1. The value saves when the cursor leaves the field. Enter moves the cursor out of the field, which saves. A value below 5 becomes 5. A value above 3600 becomes 3600. A fraction rounds to the nearest whole number. An empty field becomes 5. A text that is not a number changes nothing. The shared control: SP-FR-102 to SP-FR-105. | the same key | GI-25 | `settings/BackgroundActivitySettings.tsx` (`settings-prototype-row.tsx`) | W |
| SP-SC-7 | Unit text after the number field | "seconds" | 12 px. It is hidden from a screen reader, because the aria label of the field has the unit. | not a setting | GI-25 | Cogwork (`settings-prototype-row.tsx`) | W |
| SP-SC-8 | Text in place of the number field | "Off" | Shows when the value is `null`. 12 px, muted. | not a setting | GI-25 | `settings/StorageSettings.tsx` (`RetentionControl`) (`settings-prototype-row.tsx`) | W |
| SP-SC-9 | Switch in the row "Git fetch interval" | Aria label: "Git fetch interval" | On when the value is a number. A turn off writes `null`. A turn on writes 30. | the same key | GI-25 | Cogwork (`settings-prototype-row.tsx`) | W |
| SP-SC-10 | Read-only state of the row "Git fetch interval" for a Project | Tooltip: "Saved on this machine. Select All projects to change it." | With a Project selected, the number field, the unit and the switch show the machine value at 50 % opacity and do not react. The row stays visible. It has no reset button. Shared rows: SP-FR-115, SP-FR-117, SP-FR-168. | the same key | SET-19, SP-D15 | `settings/settingsLayout.tsx` (`settings-prototype-row.tsx`, `settings-prototype-layout.tsx`) | W |
| SP-SC-11 | Reset button on the two rows | Tooltip: "Reset to default" (machine), "Reset to inherited value" (Project). Aria label: "Reset Automatically pull to default", "Reset Git fetch interval to default". | Shows only when the file of the selected level has the key. "Git fetch interval" can have it only at the machine level. Shared rows: SP-FR-109 to SP-FR-112. | the key of the row | SET-10, SP-D15 | `settings/settingsLayout.tsx` (`settings-prototype-row.tsx`) | W |

### Version Control

"Version Control" lists each version control system that a scan of the machine finds. Cogwork has one: Git.

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-SC-12 | Section heading | "Version Control" | Section id `source-control`. The settings search has an entry for the section with the title "Source control" and the hidden words "version control git github hosting integrations credentials scan". | not a setting | GI-05, GI-06 | `settings/SourceControlSettings.tsx` (`source-control.tsx`, `source-control-data.ts`) | W |
| SP-SC-13 | Icon button at the right of the section heading | Aria label and tooltip (above the button): "Rescan Git and hosting integrations" | A small ghost button with a refresh icon. In the prototype a click does nothing. The build must make it scan Git and `gh` again, and update the rows "Git" and "GitHub". | not a setting: an action | GI-05, GI-06 | `settings/SourceControlSettings.tsx` (`source-control-hosts.tsx` `RescanButton`) | S |
| SP-SC-14 | Row "Git" | Label: "Git". Version text: "2.47.1" (fixture). Summary: "Available". | The row has a git branch icon (18 px), the label (14 px, medium), the version in a code font (12 px, muted), and the summary line below (12 px, muted). The row has no arrow button, because it has no details. The row background changes on hover. The version and the summary come from the scan. | not a setting: a scan result | GI-05, GI-06 | `settings/SourceControlSettings.tsx` (`source-control-hosts.tsx` `GitRow`, `source-control-row.tsx` `DiscoveryRow`) | S: the build must show the real version and state. |
| SP-SC-15 | Status dot on the Git icon | none | A dot of 8 px at the top left of the icon, with a ring in the background colour. Green (success colour) when Git is available. It is hidden from a screen reader. | not a setting | GI-05 | `settings/SourceControlSettings.tsx` (`source-control-row.tsx`) | S |
| SP-SC-16 | Switch at the right of the row "Git" | Aria label: "Git availability" | Always on and always disabled. A person cannot change it. It shows that Git is found. | not a setting | GI-05 | `settings/SourceControlSettings.tsx` (`source-control-hosts.tsx`) | S |
