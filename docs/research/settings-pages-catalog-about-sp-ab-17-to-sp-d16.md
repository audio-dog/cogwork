# Settings pages catalog: About: part 2 of 2

Part of [Settings pages catalog: About](./settings-pages-catalog-about.md).

## The build must also make (not in the prototype)

| ID       | What                                                                                                                                                                                                                 | Why it is not in the prototype                                              | Source                                                    |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- | --------------------------------------------------------- |
| SP-AB-17 | The error toast when the copy of the version fails: title "Could not copy version", with the error text. t3code shows no sign of a copy that works; the prototype shows none.                                        | The prototype frame has no toast. The prototype ignores a failed copy.      | `settings/AboutVersionTitle.tsx:17-25`                    |
| SP-AB-18 | A real install and a real remove of the `cogwork` command, through the desktop shell. The state of the row comes from the machine when the page opens: installed or not, and the path.                               | Page state only.                                                            | `settings/CliCommandSettingsRow.tsx`; ST-29               |
| SP-AB-19 | The busy state of the row: each button is disabled while an install, a remove or the first read of the state runs.                                                                                                   | No step that takes time.                                                    | `settings/CliCommandSettingsRow.tsx:50-52`, `:92-100`     |
| SP-AB-20 | The state "a different command runs first": "Another cogwork at ${path} runs first in a new terminal. Remove it to use Cogwork's." The button "Install" is disabled in this state when the command is not installed. | No fixture. In (ST-29).                                                     | `settings/CliCommandSettingsRow.tsx:62-65`, `:100`        |
| SP-AB-21 | The state "installed and added to PATH": "Installed at ${path} and added to PATH in ${file}. Open a new terminal to use it." (PATH: the list of folders where a terminal looks for a command.)                       | No fixture. In (ST-29).                                                     | `settings/CliCommandSettingsRow.tsx:71-74`                |
| SP-AB-22 | The state "installed, not on PATH, Cogwork can add it": "Installed at ${path}, which is not on your PATH yet." with a second button "Add to PATH" before "Remove".                                                   | No fixture. In (ST-29).                                                     | `settings/CliCommandSettingsRow.tsx:75-78`, `:92-96`      |
| SP-AB-23 | The state "installed, not on PATH, Cogwork cannot add it": "Installed at ${path}, which is not on your PATH yet. Add its folder to your PATH to run \`cogwork\`."                                                    | No fixture. In (ST-29).                                                     | `settings/CliCommandSettingsRow.tsx:79-81`                |
| SP-AB-24 | The error toasts of the command row: titles "Could not install cogwork", "Could not remove cogwork", "Could not add cogwork to PATH", with the error text or "Something went wrong."                                 | The prototype frame has no toast.                                           | `settings/CliCommandSettingsRow.tsx:20-46`; survey page 6 |
| SP-AB-25 | The row "cogwork command" does not show on a platform that does not support the install.                                                                                                                             | The prototype always shows it.                                              | `settings/CliCommandSettingsRow.tsx:61`                   |
| SP-AB-26 | A working "Open" for the Welcome page (SP-AB-14).                                                                                                                                                                    | The button has no action. The Welcome page is not a part of this prototype. | `settings/SettingsPanels.tsx:2570-2580`; PS-02            |
| SP-AB-33 | The state of the command row must update when the link changes outside the app (a person removes the file, or a new version moves the app), at the latest when the page opens again.                                 | Page state only.                                                            | Cogwork; ST-29                                            |
| SP-AB-34 | A decision if the copy of the version shows a sign that it worked (a changed tooltip or a notice). t3code shows none, and the prototype shows none.                                                                  | The prototype copies t3code.                                                | `settings/AboutVersionTitle.tsx`                          |

## Different from t3code, on purpose

| ID       | What                                                                                                                                 | Reason                                      |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------- |
| SP-AB-27 | The command row is "cogwork command", and the texts say "Cogwork's CLI" and `cogwork` (t3code: "t3 command", "T3 Code's CLI", `t3`). | ST-29. Product name.                        |
| SP-AB-28 | The Welcome page text is "See your agents and import projects." t3code adds ", and set up your phone".                               | Mobile is out of scope.                     |
| SP-AB-29 | The row "Version" has no button for updates. Its description is always "Current version of the application."                         | ST-14b is Later.                            |
| SP-AB-30 | The page has no section "Legal".                                                                                                     | The two rows are deferred (see "Left out"). |
| SP-AB-31 | The page has three rows. It has no rows "Organization", "Update track" and "Mobile app".                                             | ST-13 and RM-13 are out. ST-14b is Later.   |

## Left out

| Row of t3code                                                                                                                                                                    | Answer (Defer / Reject) | Reason or feature ID                      |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------- | ----------------------------------------- |
| The update button on "Version" ("Check for Updates", "Checking…", "Downloading…", "Download", "Install", "Up to Date"), the text "Update available.", and the four update toasts | Defer                   | ST-14b                                    |
| Update track ("Stable", "Nightly", button "Review")                                                                                                                              | Defer                   | ST-14b                                    |
| Organization ("This environment is managed by …", button "Get help")                                                                                                             | Reject                  | ST-13                                     |
| Mobile app (QR codes for the stores)                                                                                                                                             | Reject                  | RM-13                                     |
| Privacy policy ("View policy")                                                                                                                                                   | Defer                   | The text is about telemetry (near ST-17). |
| Open source licenses ("View licenses")                                                                                                                                           | Defer                   | XX-6                                      |
| The hosted app forms: "Switches the hosted app release channel.", the option "Latest", and "Version" with no control in a browser                                                | Reject                  | Cogwork is a desktop app only.            |
| The managed policy form of "Privacy policy" ("How we handle your data. ${telemetryOff}")                                                                                         | Reject                  | ST-13                                     |

## Accepted with the prototype

| ID      | Question                                                 | Answer (what the prototype does)                                           |
| ------- | -------------------------------------------------------- | -------------------------------------------------------------------------- |
| SP-Q312 | Does About keep the "Welcome page" row?                  | Yes. The row shows with the button "Open". SP-AB-26 makes the button work. |
| SP-D16  | How does a problem of a Settings file show on this page? | Display A: the banner (SP-AB-32).                                          |
