# Settings pages catalog: the frame, words and the model of the data

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

This file continues `settings-pages-catalog-frame.md`, which explains the terms and the columns. A name in parentheses is a prototype file without the prefix `settings-prototype-`.

## The words

The words for the two levels, the resets, the files and the problems are in one table, `settings-prototype-words.ts`. They are the words of t3code with the smallest change. The maintainer picked them on 2026-12-18 (SP-D15, "set A"). The two other sets of the prototype are in "Rejected variants" at the end of this file, and the code does not have them now. The words of the source mark and of the chain view are gone (SP-D1).

| ID | Place | Words |
| --- | --- | --- |
| SP-FR-161 | Sentence before the Project picker | Applying settings for |
| SP-FR-162 | The machine level in the picker | All projects |
| SP-FR-163 | Name of the picker in its aria label | Project scope |
| SP-FR-164 | Tooltip of the reset, machine | Reset to default |
| SP-FR-165 | Tooltip of the reset, Project | Reset to inherited value |
| SP-FR-166 | Aria label of the reset | Reset &lt;title&gt; to default |
| SP-FR-167 | Page action of General | Restore machine defaults |
| SP-FR-168 | Tooltip of a read-only control: a Project cannot override | Saved on this machine. Select All projects to change it. |
| SP-FR-169 | Name of the machine Settings file | Settings file |
| SP-FR-170 | Name of the Project file | Project file |
| SP-FR-171 | Name of the Settings file of the Project in the Data folder | Project settings |
| SP-FR-172 | Tooltip of a read-only control: the file does not parse | &lt;path&gt; does not parse. Repair the file to change this setting. |
| SP-FR-173 | Aria label and tooltip of an open button | Open &lt;path&gt; |
| SP-FR-174 | Status of a file row with no file | This file does not exist. |
| SP-FR-175 | Notice after "Open" | Opened &lt;path&gt; |
| SP-FR-177 | Count of problems (the title of the banner) | 1 problem / &lt;n&gt; problems |
| SP-FR-178 | Kind names | The file does not parse (no place shows it) / Unknown key / Key not permitted in this file / Value not valid |
| SP-FR-179 | Parse problem | &lt;path&gt; does not parse (line &lt;n&gt;). With no line: (line ?) |
| SP-FR-180 | Second sentence of a parse problem | Cogwork uses the last values that it read, and does not write to the file until it is repaired. |
| SP-FR-181 | Link to the row | Show the setting |

The words that are in the components, not in the table of words: "Back to app", "Search", "Search settings", "Clear settings search", "Settings search results", "No settings found", "Settings sections", "Settings" (the aria label of the main view), "Preferences", "Agents", "Code", "More", the 13 page labels (SP-FR-64), "Advanced", "Open", "Off", "day", "Resize sidebar", "Drag to resize · double-click to reset". The words of a value outside a control (`settings-prototype-definitions.ts`): "On", "Off", "Empty". The three messages of a key problem and the words for the expected value (`settings-prototype-resolve.ts`, `settings-prototype-definitions.ts`): see SP-FR-132 to SP-FR-134.

## The model of the data

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-FR-183 | Setting definition: `key` | none | The one name of the setting, with dots: `worktrees.cleanup.afterDays`. It is the key in each Settings file. The search matches it. | (itself) | SET-01 | Cogwork: ADR 0062 (definitions) | W |
| SP-FR-184 | Setting definition: `title`, `description` | (the words of the row) | The text of the row and of the search result. | (itself) | SET-01 | Cogwork (definitions) | W |
| SP-FR-185 | Setting definition: `descriptionByValue`, `statusByValue` | (see `settings-pages-catalog-frame-rows.md`) | Optional. A description or a status line for one value. The key of the map is the value as text. | (itself) | SET-01 | Cogwork (definitions) | W |
| SP-FR-186 | Setting definition: `ariaLabel` | (see `settings-pages-catalog-frame-rows.md`) | Optional. The name of the control for a screen reader, when the title is not sufficient. | (itself) | SET-01 | Cogwork (definitions) | W |
| SP-FR-187 | Setting definition: `control` | none | One of four kinds. `switch`. `select`: the options, each with a value, a label, an optional description and an optional icon, and an optional width of the trigger. `number`: the unit, the minimum, the maximum, the value when turned on. `text`: the placeholder. The kind also gives the rule for a valid value. | (itself) | SET-01 | Cogwork (definitions: `SettingControl`) | W |
| SP-FR-188 | Setting definition: `default` | none | A boolean, a number, a text, or `null`. Each setting always has a value, because the default is in the definition. | (itself) | SET-01 | Cogwork: ADR 0062 (definitions) | W |
| SP-FR-189 | Setting definition: `projectCanOverride` | none | `false`: the scope is `machine`. Only the machine file can hold the key, and the row is read-only for a Project. `true`: a Project can have its own value. | (itself) | SET-19, SET-20 | Cogwork: ADR 0062 (definitions) | W |
| SP-FR-190 | Setting definition: `projectFileCannotHold` | none | Optional, only with `projectCanOverride: true`. With the mark the scope is `machine+Project`: the Project file cannot hold the key. Without it the scope is `machine+Project+Project file`. | (itself) | PF-16, SET-20 | Cogwork (definitions) | W |
| SP-FR-191 | Setting definition: `page`, `section` | none | The place of the row: the id of a page and the id of a section of its layout. | (itself) | SET-09 | Cogwork (definitions) | W |
| SP-FR-192 | Setting definition: `searchTerms`, `searchTargetId` | none | Optional. Hidden words for the search, in one text with spaces. The id of a different row for the jump. | (itself) | SET-09 | Cogwork (definitions) | W |
| SP-FR-193 | A key with an identity | none | A switch for a thing that a person adds is a setting whose key has the identity of the thing as a part. The prototype makes these definitions from its lists: `harnesses.accounts.<accountId>.enabled` and `repository.<path>.ignored`. | (itself) | SET-01 | Cogwork: ADR 0062 (page-harnesses-data, page-projects-data) | W |
| SP-FR-194 | Page layout | none | For each page: the label, the icon, a mark for the Project picker, and the list of its sections. For each section: an id, a title, and the optional list of rows with no definition for the search. | not a setting | SET-09 | Cogwork (pages) | W |
| SP-FR-195 | Machine Settings file | Path: "settings.jsonc" | A flat object of setting keys, with only the values that a person set. It always exists. A set and a reset at the machine level write it. | a file | SET-18, SET-15 | Cogwork: ADR 0062 (resolve, data) | W in memory. The build must make the file in the Data folder. |
| SP-FR-196 | Project file | Path: ".cogwork/settings.jsonc" | The same form, in the Project folder. A Project can have none. Cogwork never writes it. | a file | PF-16, PF-17 | Cogwork: ADR 0050, ADR 0062 (resolve, data) | W in memory |
| SP-FR-197 | Settings file of a Project in the Data folder | Path: "projects/&lt;ProjectId&gt;/settings.jsonc" | The same form. It holds the values that a person set for the Project in the app. A Project with no value has an empty one. A set and a reset for a Project write it. | a file | SET-18, PJ-10 | Cogwork: ADR 0062 (resolve, data) | W in memory |
| SP-FR-198 | Fixture values of the three files | none | Machine: `notifications.threads: "notifications"`, `worktrees.submodules: "recursive"`, `worktrees.branchPrefix: "ts"`, `worktrees.cleanup.onMerge: false`. Project file of "cogwork": `worktrees.startFromRemote: false`, `worktrees.submodules: "none"`, `worktrees.branchNaming: "semantic"`. Project file of "billing-api": `worktrees.branchNaming: "custom"` and the bad entries. "docs-site" has no Project file. The ids of the Projects are in SP-FR-262. Values set in the app: "cogwork" `worktrees.submodules: "top-level"`; "docs-site" `worktrees.cleanup.afterDays: 14`, `harnesses.accounts.cursor.enabled: false`. | fixtures | none | Cogwork (data) | W, not product |
| SP-FR-199 | Order of the sources, for a Project | none | From high to low: the value in the Settings file of the Project in the Data folder; the value in the Project file (only when the Project has the file and the file can hold the key); the value in the machine file; the default. The first source that has the key with no problem gives the full value. Nothing merges by field. | not a setting | SET-20 | Cogwork: ADR 0062 (resolve: `resolveSetting`) | W |
| SP-FR-200 | Order of the sources, for the machine | none | The machine file, then the default. The same order applies for a Project to a setting that a Project cannot override: the files of the Project are not read for it. | not a setting | SET-20, SET-19 | Cogwork (resolve) | W |
| SP-FR-201 | The source of a value is not shown | none | The code still knows the source of each value (`project`, `projectFile`, `machine`, `default`), but no row shows it. A value from the Project file looks the same as a default. | not a setting | SP-D1 | Cogwork (resolve: `SettingSource`) | W |
| SP-FR-202 | What a set writes | none | The key and the value go into the writable file of the level: the machine file, or the Settings file of the Project. The other keys stay. The value is written also when it is equal to the default or to the inherited value. Nothing is written when the file does not parse. | (the key) | SET-18, SET-24 | Cogwork (resolve: `writeSetting`) | W in memory |
| SP-FR-203 | What a reset writes | none | The key goes out of the writable file of the level. The other keys stay. Nothing is written when the file does not parse. | (the key) | SET-10, SET-24 | Cogwork (resolve: `removeSetting`) | W in memory |
| SP-FR-204 | What the page action of General writes | none | Each key of a definition of General goes out of the machine file, in one step. | (the keys of General) | SET-10 | Cogwork (provider: `restorePageDefaults`) | W in memory |
| SP-FR-205 | Life of the values in the prototype | none | The three files are in memory, in an atom. A reload gives the fixture values again. The atom has no keep-alive mark, so the values can also go back when Settings closes (not run). | fixtures | none | Cogwork (`store/settings-prototype.ts`) | S: the build must read and write the real files through the daemon, and watch them. |

## Rejected variants

The maintainer rejected these on 2026-12-18. The branch does not have them now. The words that are not in a cell were the same as in set A.

| Variant | What it was | Rejected by |
| --- | --- | --- |
| Word set B, "This machine, this Project" | It named the two levels. Sentence: "Settings for". Machine level: "This machine". Name of the picker: "Level of the settings". Reset, Project: "Reset to inherited" (the words of ADR 0062). Aria label of the reset: "Reset &lt;title&gt;". Page action of General: "Reset this machine to defaults". Read-only tooltip: "A Project cannot change this setting. Select This machine to change it." Machine file: "Settings file of this machine". Settings file of the Project: "Settings file of this Project". | SP-D15 |
| Word set C, "Settings file, Project file" | It named the files. Sentence: "Showing the settings of". Machine level: "Every Project". Name of the picker: "Project". Reset, machine: "Remove from your Settings file". Reset, Project: "Remove your value for this Project". Aria label of the reset: "Remove your value of &lt;title&gt;". Page action of General: "Remove all values of this page". Read-only tooltip: "This setting has one value for every Project. Select Every Project to change it." Settings file of the Project: "Settings file of the Project". | SP-D15 |
| The name of each set in the prototype bar (SP-FR-160) | "t3code words", "This machine, this Project", "Settings file, Project file", in the cycler "Words". The cycler and the `words` param of the route are gone. | SP-D15 |
| The words of the problems page of display C (SP-FR-176, SP-FR-182) | Title of the page and of its sidebar entry: "Problems". Empty text: "No problems". | SP-D16 |
