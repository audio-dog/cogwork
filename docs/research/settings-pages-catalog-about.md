# Settings pages catalog: About

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

## How to read the rows

- **Fixture:** data that is written in the prototype code and is not real.
- **Source column.** A t3code path starts at `.repos/t3code/apps/web/src/components/`. A prototype file name in parentheses has no prefix: `(about.tsx)` is `apps/desktop/src/renderer/src/components/settings-prototype-page-about.tsx`.
- **State.** W = works in the prototype. S = shown only.

The page has no setting. No row has a reset button, a read-only state or a problem line. The page has no Project picker: it is the same for each Project. The rows use the shared row part of the frame (SP-FR-84 to SP-FR-93); a search result jumps to a row as in SP-FR-58 to SP-FR-61.

## About

### Page

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-AB-1 | Page entry in the settings sidebar, and the page heading (h1) | "About" | The entry is in the last sidebar group (its heading "More" is hidden), before "Archive". Its icon is an "i" in a circle. The heading is the first line of the page (SP-D8). The page has one section. Shared rows: SP-FR-32 (the entry), SP-FR-64 (the heading). | not a setting: a page | ST-01, SP-D8 | `settings/SettingsPanels.tsx:2528-2617` (`AboutSettingsPanel`) (`settings-prototype-pages.ts`, `about.tsx`) | W |
| SP-AB-2 | No Project picker sentence | none | The sentence "Applying settings for" does not show on this page. A Project that is selected on a different page changes nothing here. Shared row: SP-FR-69. | not a setting | SET-19 | `settings/SettingsScopeSentence.tsx` (`settings-prototype-pages.ts` `hasProjectSelector: false`) | W |

### App

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-AB-3 | Section heading | "App" | An h2, 16 px, semibold. Section id `about`. The three rows are in one card with a border and a line between rows. | not a setting | ST-29, PS-02 | `settings/SettingsPanels.tsx` (`about-data.ts`) | W |
| SP-AB-4 | Row "Version" | Title: "Version", then the version number (SP-AB-5). Description: "Current version of the application." | The first row. It has no control at the right. The title is 14 px, medium; the word and the number are on one baseline with a gap of 8 px. The description is 12 px, muted. | not a setting: a fact of the app | none (an About page needs it) | `settings/SettingsPanels.tsx:182-376`, `settings/AboutVersionTitle.tsx` (`about.tsx` `AboutVersionTitle`) | W |
| SP-AB-5 | Version number, a button in the title of the row | The number, such as "0.1.0" (fixture). Aria label: "Copy version ${version}". | A text button in a code font, 10 px, medium weight, muted. On hover it has the normal text colour and an underline, and the pointer is a hand. With the keyboard focus it shows a focus ring. A click, or Enter or Space with the focus on it, copies the number to the clipboard. Nothing on the page changes after the copy. | not a setting | none | `settings/AboutVersionTitle.tsx` (`about.tsx`) | W (the number is a fixture) |
| SP-AB-6 | Tooltip of the version number | "Copy version" | Shows above the number on hover and on keyboard focus. | not a setting | none | `settings/AboutVersionTitle.tsx` (`about.tsx`) | W |
| SP-AB-7 | Search entry "Version" | Title: "Version". Hidden words: "about release". | The result opens the page, scrolls to the row "Version", gives it the focus and shows a ring. | not a setting | SET-09 | `settings/settingsSearch.ts` (`about-data.ts`) | W |
| SP-AB-8 | Row "cogwork command" | Title: "cogwork command" (lower case). The description and the button follow the state (SP-AB-9, SP-AB-10). | The second row. "cogwork command" is the command line tool of Cogwork: a person types `cogwork` in a terminal. The row installs or removes a link to it in a folder of the system (fixture: `/usr/local/bin/cogwork`). The row has two states in the prototype: not installed (the start state) and installed. | not a setting: a desktop action and a fact of the machine | ST-29 | `settings/CliCommandSettingsRow.tsx:56-110` (`about.tsx` `CliCommandRow`) | W (page state only: nothing is installed) |
| SP-AB-9 | State "not installed" of the row | Description: "Run Cogwork's CLI as \`cogwork\` from any terminal." Button: "Install". | The back-ticks show as plain characters in the description, as in t3code. A click on "Install" goes to the state "installed" at once. | not a setting | ST-29 | `settings/CliCommandSettingsRow.tsx:66` (`about.tsx` `cliCommandStates`) | S: the build must install the command. |
| SP-AB-10 | State "installed" of the row | Description: "Installed at ${path}. Open a new terminal to use it." Fixture path: "/usr/local/bin/cogwork". Button: "Remove". | A click on "Remove" goes to the state "not installed" at once, with no confirmation. | not a setting | ST-29 | `settings/CliCommandSettingsRow.tsx:68-70` (`about.tsx`) | S: the build must remove the command. |
| SP-AB-11 | Button of the row "cogwork command" | "Install" or "Remove" | A small outline button at the right of the row. One button shows at a time. The button is in a line with a gap of 8 px, which is the place of the second button of SP-AB-22. | not a setting: an action | ST-29 | `settings/CliCommandSettingsRow.tsx:97-107` (`about.tsx`) | W (fake) |
| SP-AB-12 | Search entry "cogwork command" | Title: "cogwork command". Hidden words: "cli terminal shell path install command line". | The result goes to the row SP-AB-8. | not a setting | SET-09 | `settings/settingsSearch.ts` (`about-data.ts`) | W |
| SP-AB-13 | Row "Welcome page" | Title: "Welcome page". Description: "See your agents and import projects." | The third and last row. | not a setting: a link to a page of the app | PS-02 | `settings/SettingsPanels.tsx:2570-2580` (`about.tsx`) | W |
| SP-AB-14 | Button of the row "Welcome page" | "Open" | A small outline button at the right. In the prototype a click does nothing. The build must make it leave Settings and open the Welcome page of the app (in t3code: the route `/welcome`). | not a setting: an action | PS-02 | `settings/SettingsPanels.tsx:2570-2580` (`about.tsx`) | S |
| SP-AB-15 | Search entry "Welcome page" | Title: "Welcome page". Hidden words: "onboarding setup first run getting started agents import projects". | The result goes to the row SP-AB-13. | not a setting | SET-09 | `settings/settingsSearch.ts` (`about-data.ts`) | W |

### Problem banner

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-AB-32 | Problem banner at the top of the page | Title: "1 problem" or "${n} problems", then the file "settings.jsonc" and its problems | The banner of the frame (SP-FR-144, SP-FR-145) shows on each page, also on About, below the heading and above "App". This page has no Project picker, so the banner has only the problems of the machine Settings file. No row of this page has a warning line, because no row is a setting. In the prototype it shows when a "Files" item of the prototype bar breaks `settings.jsonc`. | not a setting | SET-08, SET-24, SP-D16 | Cogwork (`settings-prototype-layout.tsx` `SettingsPageContainer`, `settings-prototype-problems.tsx`) | W |

## The build must also make (not in the prototype)

| ID | What | Why it is not in the prototype | Source |
| --- | --- | --- | --- |
| SP-AB-16 | The real version of the app in SP-AB-5. | The fixture is "0.1.0". | `settings/AboutVersionTitle.tsx` (`APP_VERSION`) |
| SP-AB-17 | The error toast when the copy of the version fails: title "Could not copy version", with the error text. t3code shows no sign of a copy that works; the prototype shows none. | The prototype frame has no toast. The prototype ignores a failed copy. | `settings/AboutVersionTitle.tsx:17-25` |
| SP-AB-18 | A real install and a real remove of the `cogwork` command, through the desktop shell. The state of the row comes from the machine when the page opens: installed or not, and the path. | Page state only. | `settings/CliCommandSettingsRow.tsx`; ST-29 |
| SP-AB-19 | The busy state of the row: each button is disabled while an install, a remove or the first read of the state runs. | No step that takes time. | `settings/CliCommandSettingsRow.tsx:50-52`, `:92-100` |
| SP-AB-20 | The state "a different command runs first": "Another cogwork at ${path} runs first in a new terminal. Remove it to use Cogwork's." The button "Install" is disabled in this state when the command is not installed. | No fixture. In (ST-29). | `settings/CliCommandSettingsRow.tsx:62-65`, `:100` |
| SP-AB-21 | The state "installed and added to PATH": "Installed at ${path} and added to PATH in ${file}. Open a new terminal to use it." (PATH: the list of folders where a terminal looks for a command.) | No fixture. In (ST-29). | `settings/CliCommandSettingsRow.tsx:71-74` |
| SP-AB-22 | The state "installed, not on PATH, Cogwork can add it": "Installed at ${path}, which is not on your PATH yet." with a second button "Add to PATH" before "Remove". | No fixture. In (ST-29). | `settings/CliCommandSettingsRow.tsx:75-78`, `:92-96` |
| SP-AB-23 | The state "installed, not on PATH, Cogwork cannot add it": "Installed at ${path}, which is not on your PATH yet. Add its folder to your PATH to run \`cogwork\`." | No fixture. In (ST-29). | `settings/CliCommandSettingsRow.tsx:79-81` |
| SP-AB-24 | The error toasts of the command row: titles "Could not install cogwork", "Could not remove cogwork", "Could not add cogwork to PATH", with the error text or "Something went wrong." | The prototype frame has no toast. | `settings/CliCommandSettingsRow.tsx:20-46`; survey page 6 |
| SP-AB-25 | The row "cogwork command" does not show on a platform that does not support the install. | The prototype always shows it. | `settings/CliCommandSettingsRow.tsx:61` |
| SP-AB-26 | A working "Open" for the Welcome page (SP-AB-14). | The button has no action. The Welcome page is not a part of this prototype. | `settings/SettingsPanels.tsx:2570-2580`; PS-02 |
| SP-AB-33 | The state of the command row must update when the link changes outside the app (a person removes the file, or a new version moves the app), at the latest when the page opens again. | Page state only. | Cogwork; ST-29 |
| SP-AB-34 | A decision if the copy of the version shows a sign that it worked (a changed tooltip or a notice). t3code shows none, and the prototype shows none. | The prototype copies t3code. | `settings/AboutVersionTitle.tsx` |

## Different from t3code, on purpose

| ID | What | Reason |
| --- | --- | --- |
| SP-AB-27 | The command row is "cogwork command", and the texts say "Cogwork's CLI" and `cogwork` (t3code: "t3 command", "T3 Code's CLI", `t3`). | ST-29. Product name. |
| SP-AB-28 | The Welcome page text is "See your agents and import projects." t3code adds ", and set up your phone". | Mobile is out of scope. |
| SP-AB-29 | The row "Version" has no button for updates. Its description is always "Current version of the application." | ST-14b is Later. |
| SP-AB-30 | The page has no section "Legal". | The two rows are deferred (see "Left out"). |
| SP-AB-31 | The page has three rows. It has no rows "Organization", "Update track" and "Mobile app". | ST-13 and RM-13 are out. ST-14b is Later. |

## Left out

| Row of t3code | Answer (Defer / Reject) | Reason or feature ID |
| --- | --- | --- |
| The update button on "Version" ("Check for Updates", "Checking…", "Downloading…", "Download", "Install", "Up to Date"), the text "Update available.", and the four update toasts | Defer | ST-14b |
| Update track ("Stable", "Nightly", button "Review") | Defer | ST-14b |
| Organization ("This environment is managed by …", button "Get help") | Reject | ST-13 |
| Mobile app (QR codes for the stores) | Reject | RM-13 |
| Privacy policy ("View policy") | Defer | The text is about telemetry (near ST-17). |
| Open source licenses ("View licenses") | Defer | XX-6 |
| The hosted app forms: "Switches the hosted app release channel.", the option "Latest", and "Version" with no control in a browser | Reject | Cogwork is a desktop app only. |
| The managed policy form of "Privacy policy" ("How we handle your data. ${telemetryOff}") | Reject | ST-13 |

## Accepted with the prototype

| ID | Question | Answer (what the prototype does) |
| --- | --- | --- |
| SP-Q312 | Does About keep the "Welcome page" row? | Yes. The row shows with the button "Open". SP-AB-26 makes the button work. |
| SP-D16 | How does a problem of a Settings file show on this page? | Display A: the banner (SP-AB-32). |
