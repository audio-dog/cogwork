# Prototype states with no picture: the Settings pages, part 2

This file is one part of [Prototype states with no picture](./prototype-states-with-no-picture.md). That file explains the kinds of reason and the mark "(part)".

The prototype is the Settings pages ([#1739](https://github.com/audio-dog/cogwork/issues/1739)). Its address is `/settings-prototype`. Its catalog is [settings-pages-catalog.md](../research/settings-pages-catalog.md).

Words of this file:

- The machine file is the Settings file of the machine, `settings.jsonc`. The Project file is the Settings file in the folder of a Project, `.cogwork/settings.jsonc`. The settings of the Project are a third file, `projects/<id>/settings.jsonc`.
- A file does not parse when the app cannot read its text. The page then shows rows of that file read-only.
- A fixture is a fixed sample of the prototype: a Project, a file, a bad value in a file.
- A jump is the scroll to a row or a section that a search result starts. The pulse is the ring that shows on the target of a jump.

The other Settings file is [the frame, General, Chat, Diffs & pull requests, About, Appearance, the model picker, Keybindings, Tools](./prototype-states-with-no-picture-settings-frame-appearance-keybindings.md).

## Harnesses and Worktrees

| Rows                                              | State with no picture                                                                                                   | Reason                                                                             |
| ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| SP-HA-27, SP-HA-95, part of SP-HA-68 and SP-HA-94 | The CLI is not installed: "Not installed · CLI not detected on PATH.", "Not installed.", the button "Install {Harness}" | **No data**: no fixture and no act sets `installed` to false.                      |
| SP-WT-19 (part)                                   | The "Branch naming instructions" text area read-only because the file does not parse                                    | **No data**: the text area shows only for "Custom instructions".                   |
| SP-HA-53                                          | The empty state of the editor: "No accounts configured."                                                                | **Other**: a first account has no delete button. The catalog says so.              |
| SP-HA-100, part of SP-HA-68                       | "Signed in." (no email); the status "Authenticated · {plan}" with no email                                              | **No data**: each sign-in of the prototype sets an email.                          |
| SP-HA-168                                         | "No models reported for this account yet."                                                                              | **No data**: each fixture Harness has models.                                      |
| part of SP-HA-32 and SP-HA-73                     | The usage "No usage left" with no reset time                                                                            | **No data**: no fixture, no act.                                                   |
| SP-WT-38                                          | "Cleanup hasn't run yet.", with no fold "Last run"                                                                      | **No data**: the report is never null. The catalog says so.                        |
| part of SP-HA-5, SP-WT-8, SP-WT-41, SP-WT-88      | The pulse of a search jump (2 times, 650 ms); the turn of a fold arrow                                                  | **Motion**: the end state is in the pictures.                                      |
| SP-HA-240, SP-HA-321, SP-HA-329                   | A Cursor account with a saved key and a browser sign-in                                                                 | **Other**: left out on purpose. The catalog says "Do not copy the prototype here". |

- SP-WT-19: the machine value is "Static prefix", and the select is read-only then. The Project that has "Custom instructions" writes the settings of the Project, and no fixture breaks that file.
- SP-HA-240, SP-HA-321, SP-HA-329: decision HA-09 wins. A picture would be a wrong target.

## Projects and Archive

| Rows                          | State with no picture                                                                                                     | Reason                                                                                   |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| SP-PR-130, SP-PR-250          | The settings of the Project do not parse: the read-only ignore switch, the read-only "Model" and "Workspace", the tooltip | **No data**: no fixture breaks the settings of the Project.                              |
| SP-PR-251                     | The warning text at the row "Model" or "Workspace"                                                                        | **No data**: no fixture file holds a bad value for a key of this page.                   |
| SP-PR-22 (a part)             | The status line "OpenCode is turned off." below "Model"                                                                   | **No data**: the picker does not offer that model, and no fixture sets it for a Project. |
| SP-PR-122 (a part)            | "Add folder" disabled at 128 Repositories                                                                                 | **No data**: the prototype has no such fixture.                                          |
| SP-PR-73 (a part)             | The edit button of an action row that always shows on a touch device                                                      | **Other**: it needs a coarse pointer. The hover state has a picture.                     |
| SP-PR-163, SP-PR-177 (a part) | The command box at its largest height, with a scroll                                                                      | **No data**: the prototype has no command that long.                                     |
| SP-PR-186, SP-AR-23 (a part)  | The notice that fades in; the scroll, the focus and the pulse of a jump                                                   | **Motion**: the notice and the search result each have a picture.                        |

## Threads and Source control & issues

| Rows                                                                  | State with no picture                                                                         | Reason                                                                                          |
| --------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| SP-SC-69 (part)                                                       | The "Custom instructions" text area of the writing row read-only                              | **No data**: the text area shows only for "Custom instructions".                                |
| SP-TH-15, SP-TH-124 (also the last sentence of SP-TH-26 and SP-TH-68) | The status line "OpenCode is turned off." on a model row, and its order before a problem text | **No data**: no fixture file has `opencode:big-pickle`, and the picker cannot pick it.          |
| SP-TH-5 (second half), SP-TH-16                                       | The warning text at a row of the Threads page for a problem of its key                        | **No data**: no fixture problem has a Threads key.                                              |
| The fact "Problem" of the part, SP-SC-125                             | The warning line at a row of Source control & issues                                          | **No data**: no fixture problem has a key of this page.                                         |
| SP-TH-47 (2 of its forms), SP-TH-125 (its example)                    | The Snooze preview labels "This morning" and "This afternoon"; the default list after 18:00   | **Other**: it needs a clock at a different hour.                                                |
| SP-SC-59 (last sentence)                                              | A binding button that shows the key of a team that Linear no longer has                       | **No data**: each fixture binding names a fixture team.                                         |
| SP-SC-14, SP-SC-18, SP-SC-44, SP-TH-70, SP-SC-70                      | The row background on hover; the text colour and the focus ring of "Advanced"                 | **Other**: left out on purpose. They are hover and focus looks with no control.                 |
| SP-SC-27, SP-SC-54                                                    | A click on one of the two external links                                                      | **Other**: left out on purpose. The click opens the browser, and nothing changes in the window. |
| SP-TH-135                                                             | A jump to "Snooze options" with a Project selected                                            | **Other**: left out on purpose. The prototype does nothing.                                     |

- SP-SC-69: the select at 50 % and its tooltip have pictures.
- SP-TH-5, SP-TH-16: the warning also includes "This file cannot hold this setting" for `threads.permissions`. The banner half of SP-TH-5 has a picture (`settings-threads-project-file-problems-banner`).
- SP-SC-125: the banner has a picture (`settings-source-control-project-file-problems-banner`).
- SP-TH-47, SP-TH-125: after 18:00 the list has "Today at 18:00" last, with "Passed for today". The other forms have pictures: "This evening", "Tomorrow", "Next week", "Next {Weekday}", a weekday name, "Passed for today".
