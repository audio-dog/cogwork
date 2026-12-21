# Prototype states with no picture: the Settings pages, part 1

This file is one part of [Prototype states with no picture](./prototype-states-with-no-picture.md). That file explains the kinds of reason and the mark "(part)".

The prototype is the Settings pages ([#1739](https://github.com/audio-dog/cogwork/issues/1739)). Its address is `/settings-prototype`. Its catalog is [settings-pages-catalog.md](../research/settings-pages-catalog.md).

Words of this file:

- The machine file is the Settings file of the machine, `settings.jsonc`. The Project file is the Settings file in the folder of a Project, `.cogwork/settings.jsonc`. The settings of the Project are a third file, `projects/<id>/settings.jsonc`.
- A file does not parse when the app cannot read its text. The page then shows rows of that file read-only.
- A fixture is a fixed sample of the prototype: a Project, a file, a bad value in a file.
- A jump is the scroll to a row or a section that a search result starts. The pulse is the ring that shows on the target of a jump.

The other Settings file is [Harnesses, Worktrees, Projects, Archive, Threads, Source control & issues](./prototype-states-with-no-picture-settings-harnesses-projects-threads.md).

## The frame, General, Chat, Diffs & pull requests, About

| Rows                             | State with no picture                                                                          | Reason                                                                  |
| -------------------------------- | ---------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| SP-FR-137 (part)                 | A row with two problems, one from each file                                                    | **No data**: no key is bad in the machine file and in the Project file. |
| SP-DI-6 (part)                   | "Diff colors" with a value that is not one of the two (no dots)                                | **No data**: the bad entries of the machine file have no key of Diffs.  |
| SP-FR-179                        | A parse problem with no line: "(line ?)"                                                       | **No data**: the prototype has no such fixture.                         |
| SP-FR-56, SP-FR-157 to SP-FR-159 | The prototype bar of Settings: "Files", "What this decides", "Exit"                            | **Not product**: the built app hides the bar.                           |
| SP-FR-61                         | The pulse ring of a jump                                                                       | **Motion**: the pictures show the scroll position and the open fold.    |
| SP-GE-33                         | "This file does not exist." on General                                                         | **No data**: the machine file always exists.                            |
| SP-FR-83                         | A page made only from the definitions ("Secrets")                                              | **Other**: no person can open it. `?page=secrets` opens General.        |
| SP-FR-80                         | A section with a description line                                                              | **Other**: no page of the prototype uses it.                            |
| no ID                            | The notice that goes after 4 seconds; the turn of the fold arrow; the drag of the sidebar edge | **Motion**                                                              |

- SP-FR-137: the banner with two file groups has a picture (`settings-frame-problems-of-two-files`).
- SP-GE-33: the same row state shows on Projects (`settings-frame-file-row-no-file`).

## Appearance and the model picker

| Rows                                                          | State with no picture                                                                                          | Reason                                                                              |
| ------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| SP-AP-182 (part)                                              | A font row with a bad value (no problem line)                                                                  | **No data**: the bad entries of the machine file have no key of Appearance.         |
| SP-MP-3, SP-MP-22, SP-MP-24 (third case)                      | A model value that the picker does not have ("OpenCode · big-pickle", status "OpenCode is turned off.")        | **No data**: no control sets the value, and no fixture file holds it.               |
| SP-MP-54                                                      | The effort button "Effort" with no checked item                                                                | **No data**: Claude and Codex each have the four levels.                            |
| SP-AP-155, SP-AP-231                                          | The "Advanced" fold of Typography with one row, on a system that is not macOS                                  | **Other**: it needs a different system.                                             |
| SP-AP-1, SP-AP-58, SP-AP-128, SP-AP-131, SP-AP-138, SP-AP-144 | A search jump: the pulse on the target, the fold that a jump opens, the jump of a size setting to its font row | **Motion**: the pulse is motion. The open fold has a picture (opened with a click). |
| SP-AP-183                                                     | A jump to "Terminal font" while "Separate fonts" is off: two rows show for a moment                            | **Motion**: the page at rest is the default Typography picture.                     |
| SP-AP-60, SP-AP-81                                            | The panel animation between open and closed; a drag of the width handle                                        | **Motion**: the end positions have pictures.                                        |
| SP-AP-27                                                      | The keyboard focus ring on a slider thumb                                                                      | **Other**: the focus is on the hidden input, and the ring class is on the thumb.    |
| SP-MP-61 (first sentence)                                     | A trigger of the model picker that is narrower than its text                                                   | **Other**: at 320 wide the longest name still fits.                                 |
| SP-AP-161 to SP-AP-166, SP-AP-198 to SP-AP-229                | The theme editor, the theme import, a card of a custom theme                                                   | **Not in the merged prototype**: the two placeholder dialogs have pictures.         |

- SP-AP-27: the hover ring has a picture.
- SP-MP-61: the same picture shows the effort button on a second line.

## Keybindings and Tools

| Rows                                                   | State with no picture                                                             | Reason                                                                             |
| ------------------------------------------------------ | --------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| SP-KB-15                                               | Loading: two skeleton blocks                                                      | **Short time**: it shows for the first paint only. No address holds it.            |
| SP-KB-40 (and SP-KB-70, "no warning on other systems") | The key caps on Windows and Linux                                                 | **Other**: the key caps come from the system. The pictures are macOS.              |
| SP-KB-97                                               | A `when` text in the file that is not correct                                     | **No data**: no fixture, and the rules are in the memory of the page.              |
| SP-KB-326                                              | A rule whose command is not in the list                                           | **No data**: such a rule comes only from the file.                                 |
| SP-KB-105                                              | The tooltip of a key cap in the "Command" menu                                    | **Other**: it is the `title` of the element. The system draws it.                  |
| SP-KB-36 (part)                                        | The row menu button that shows "always on a touch device"                         | **Other**: a picture cannot show it.                                               |
| SP-KB-37 (part)                                        | The pulse after a jump                                                            | **Motion**                                                                         |
| SP-KB-87 (part)                                        | "Unknown conditions: a, b"                                                        | **Other**: the words are only an aria-label. The picture is that of one condition. |
| SP-TO-108                                              | "No MCP servers found"                                                            | **No data**: no fixture reaches it. The catalog says so.                           |
| SP-TO-45 (second part), SP-TO-6                        | "No MCP servers" with a Project selected, with the notice above                   | **Other**: a remove works only for "All projects".                                 |
| SP-TO-92 (part)                                        | No filter when one agent has servers; the filter goes back to "All agents"        | **No data**: the fixture has three agents, and it cannot change.                   |
| SP-TO-25                                               | The disabled "Sign in" button                                                     | **Not in the merged prototype**: the text of SP-D20 is in its place.               |
| SP-TO-16, SP-TO-99, SP-TO-100                          | The tooltip of a server name; the tooltip of an address in "Found in your agents" | **Other**: left out, because they repeat text that shows.                          |

- SP-TO-45, SP-TO-6: the page is made again when the Project changes, so the list is full again. `settings-tools-no-servers` shows the empty list for "All projects".
- SP-TO-25: the text is "Sign in from a thread when an agent uses this server." `settings-tools` shows it. The row SP-TO-25 is older than SP-D20.
- SP-TO-17: one address tooltip has a picture (`settings-tools-address-tooltip`), because the text of the cell is cut.
