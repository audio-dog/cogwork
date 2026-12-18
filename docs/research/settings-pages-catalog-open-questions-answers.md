# Settings pages catalog: the answers to the open questions (part 1)

Final. Wayfinder ticket [#1764](https://github.com/audio-dog/cogwork/issues/1764), 2026-12-18. This file and [part 2](./settings-pages-catalog-open-questions-answers-2.md) give one answer for each question of a table "Still open" of the catalog. An answer here has priority over the row "what the prototype does" of its question.

**Who decided.** "Agent" means that the agent decided a technical question from a decision, an ADR or t3code, and the maintainer reviewed the table. "Maintainer" means that the maintainer answered a product question. Each fact about t3code is read in source at the vendored commit, not run.

## The frame

| ID | Question | Answer | Source | Who |
| --- | --- | --- | --- | --- |
| SP-FR-256 | A value from the Project file looks the same as a default. | See part 2, QG-1. | — | Maintainer |
| SP-FR-257 | Does the Project picker show the icon of the Project? | Yes. Each option and the trigger show the icon of the Project. An archived Project is in the list, with a second line "Archived · {folder}". The order is by name. A Project has a pin button, as in the Projects menu of the chat (LP-25). | t3code `settings/SettingsScopeSentence.tsx:614-653`, `useSettingsProjectGroups.ts:23`. This answers SP-PR-248 also. | Agent |
| SP-FR-258 | Which page opens, and is the selected Project kept? | Settings opens on General with "All projects". "Project settings" of a Project (LP-25, LP-85) opens the Projects page with that Project selected. The selected Project stays while a person moves between the pages. It is not kept after Settings closes. | t3code `routes/_chat.settings.tsx:224-226`, `settingsScopeNavigation.ts:24-31`. The selection is in the URL, so it needs no stored state. | Agent |

## General and Appearance

| ID | Question | Answer | Source | Who |
| --- | --- | --- | --- | --- |
| SP-Q107 | Which process reads "Keep awake while agents work"? | The daemon reads it and keeps the machine awake. It is a machine setting (Sys S). | AU-16 is "Daemon with no window; keep awake": the behaviour must work with no window, so the window cannot own it. **Put the decision where the information is.** | Agent |
| SP-Q106 (second part) | Are the color scheme, the theme of each mode, the thread details items and the layout of a sidebar row settings? | Yes. Each is a Setting definition for the machine. A Project cannot override them. | ADR 0062: "The daemon holds the theme", and the theme in `localStorage` goes. SET-07: a value with a default and a reset is a setting, and each of the four has the two. | Agent |
| SP-AP-196 | Does "Add a theme" have the search of community themes (Open VSX)? | Not decided here. The look and the features of the theme editor and of "Add a theme" belong to the prototype of custom themes (the map, "Not yet specified", "Custom themes"). The catalog rows SP-AP-198 to SP-AP-229 list the t3code features for that prototype. | The question is about a surface that this prototype did not make. | Deferred |
| SP-AP-237 | Does the composer show the effort as bars when "Effort display" is "Bars"? | Yes. The model button of the composer shows the effort as bars. The effort control of a Settings row always shows the word. The description of the setting says "in the composer". | MO-15 is In. t3code `chat/ComposerModelEffort.tsx:87-166` (`EffortGlyph`); `chat/TraitsPicker.tsx` has no bars. | Agent |
| SP-AP-197 | With "Separate fonts" off, which font does the terminal use, and what does a jump to "Terminal font" do? | The terminal uses the monospace font and its size. The keys of the terminal font stay in the file with no effect. A search for "Terminal font" or "Code font" gives the row "Monospace font" while "Separate fonts" is off. | t3code `settings/TypographySettings.tsx`. A result must go to a row that shows (SP-AP-183). | Agent |

## Archive

| ID | Question | Answer | Source | Who |
| --- | --- | --- | --- | --- |
| SP-AR-40 | In what order are the rows of a section? | The thread that was archived last is first. The sections are in the order in which the Projects were made. | t3code `settings/ArchivedThreadsPanel.tsx:189-193`. | Agent |
| SP-AR-35 | Does a thread of an archived or removed Project show? | A thread of an archived Project shows, below the name of its Project. A removed Project has no threads, because "Remove project" deletes them (PJ-13). | t3code `ArchivedThreadsPanel.tsx:157-163`. | Agent |

## Harnesses

| ID | Question | Answer | Source | Who |
| --- | --- | --- | --- | --- |
| SP-Q412 | Which sign-in methods does "Sign-in method" show? | The methods that the sign-in of the CLI offers for that Harness, given by its adapter. Cogwork keeps no list of its own. A Harness with one method has no select. | HA-08: Cogwork starts the sign-in of the CLI itself. **Name the authority; derive the rest.** The words in the prototype are fixture text. | Agent |
| SP-Q409 (second part) | Does Cogwork fetch a model catalog? | No. The models of an account come from its Harness. The description of "Harness update checks" names only the versions of the CLIs. | The adapters give the models. No decision gives Cogwork a model catalog of its own. This is an inference. | Agent |
| SP-HA-300 | Where are the model choices of an account (hidden, order, custom models)? | They are settings for the machine, with the identity of the account in the key (for example `harnesses.accounts.<id>.models.hidden`). A Project cannot override them. The favourites are one list for the machine, shared with the composer. | MO-09 has the mark (S): it is a setting. HA-04 lists the fields of the record, and the model choices are not in it. | Agent |
| SP-HA-301 | Is an update a thing of one account or of one Harness? | Of one CLI binary. Accounts with the same binary path have one version, one notice and one update. An account with a different binary path has its own. "Update all" updates each binary one time. | The version is a fact of the binary. **Name the authority; derive the rest.** | Agent |
| SP-HA-302 | What is the default of "Usage access"? | Off. No value means "not asked yet": the Usage page asks one time for each account, and the switch records the answer. | t3code `contracts/src/providerInstance.ts:74-85`, `usage/UsageService.ts:703-704`. **Explicit over ambient.** The limits of HA-16 do not need this switch. | Agent |
| SP-HA-303 | Where can a person read the id of an account? | The editor of an account shows the id as text that a person can copy, below "Display name". | SET-06 puts the id in a key that a person can write by hand. | Agent |
| SP-HA-329 | For a Cursor account with a pasted key, does the end date of the browser sign-in show? | No. The pasted key has priority, so the status is that of the key and no expiry line shows. "Sign in again" shows only when the browser sign-in is the one in use. | HA-09: a pasted key has priority. HA-14 is about the sign-in in use. | Agent |

## Keybindings

| ID | Question | Answer | Source | Who |
| --- | --- | --- | --- | --- |
| SP-Q511 | Which editor opens `keybindings.jsonc`, and what if the file does not exist? | The preferred editor of the person: the editor that the person used last, else the first editor that the machine has. When the file does not exist, the daemon makes it with an empty list, then opens it. A failure shows "Unable to open keybindings file". The same rule applies to each "Open" row of the "Files" sections. | t3code `settings/KeybindingsSettings.tsx:1563-1583`, `editorPreferences.ts:54-72`. In Cogwork the file holds only the rules of the person, so the new file is empty. | Agent |
| SP-KB-Q1 | Which Project actions does the page list, and is `script.test.run` one command for two Projects? | One command for each action id, for the machine. The id of an action is unique on the machine: a new action whose id is in use gets a suffix (`test-2`). Two Projects that have an action with the same id share the command and its row, and the key runs the action of the Project of the active thread. A `script.*` command has a row only when it has a binding. The "Command" menu of "Add keybinding" lists each action id of the machine list and of each Project. | t3code `projectScripts.ts:88-99`, `KeybindingsSettings.logic.ts:476-486`. This replaces the fixed fixture commands. | Agent |
| SP-KB-Q2 | Four default rows show a conflict warning on macOS. | No default shows a warning. Two rules whose `when` conditions cannot be true at the same time (`terminalFocus` and `!terminalFocus`) are not a conflict. A check in the tests fails when two defaults conflict on a platform. | **Fix the class, not the instance.** A default that warns teaches a person to ignore the warning. | Agent |
| SP-KB-Q3 | A sequence of two chords? | No. One chord for each rule. | t3code has none. **The ask bounds the design.** | Agent |
| SP-KB-Q4 | `ignoreInputs` of the library at dispatch? | Set to `false`. The `when` condition decides alone, with `editableFocus` and `terminalFocus`. | Two rules for one thing give two answers. **Name the authority; derive the rest.** | Agent |
| SP-KB-Q5 | Which key does a desktop menu item show for a command with two rules? | The key of the last rule of that command that has no condition. With none, the key of its last rule. | The menu is not in a context, so a rule that always applies is the true one. This is an inference. | Agent |
| SP-KB-Q6 | Where do the context keys go? | Into one store of Cogwork. It gives `enabled` for each chord from the `when` of its rules. Cogwork does not use the scopes of the library. | One place evaluates `when`. **Name the authority; derive the rest.** | Agent |
| SP-KB-Q7 | The agent skills of the two packages wait for approval in pnpm. | The build ticket that adds the dependency to `main` asks the maintainer, as `docs/agents/dependency-updates.md` says. The prototype branch does not change the permission. | A permission of the workspace is the maintainer's to give. | Maintainer, at the build |
| SP-KB-Q8 | A "Cancel" for a draft, and a warning before a draft is lost? | Escape discards the full draft of a row: the key and the "When". No more control, and no warning. A Project change does not lose a draft, because it does not make the page again (SP-KB-202). | t3code has no control. The gap was that Escape kept a "When" draft that nothing could discard. | Agent |
| SP-KB-Q9 | The limits? | 64 characters for a key, 256 for a `when`, 64 levels of `when` nesting, 256 rules, and 24 characters for an action id with the pattern `^[a-z0-9][a-z0-9-]*$`. A rule past a limit is a problem of the file. | t3code `contracts/src/keybindings.ts:4-8`. **Bound the resource, not the axis.** | Agent |
