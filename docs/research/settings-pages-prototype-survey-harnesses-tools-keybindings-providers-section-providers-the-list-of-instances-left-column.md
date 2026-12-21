#### The list of instances (left column)

Each list row shows: the icon of the driver (with a colour badge when the instance has an accent colour), the display name, the version (for example "v1.2.3"), the version advisory icon, one status line, the Project override marker, and the on and off switch. [S] `PIC:1228-1314`.

- The display name is the label, or the driver label, or the driver id. [S] `PIC:932-933`.
- A row that is off has 60 % opacity when it is not selected. [S] `PIC:1240`.
- A click on the row selects it. aria-label "Select {provider}". [S] `PIC:1243-1249`.
- The last entry of the list is a button "Add provider" with a plus icon. [S] `PSP:1128-1137`.
- Order: for each driver in registry order (Codex, Claude, Cursor), the default instance, then the other instances of that driver. [S] `PSP:772-807`.

Status line of a list row (and of the "Status" row in the editor). The headline comes from `getProviderSummary`. [S] `PST:59-127`.

| State                            | Headline (exact)                                                                 | Detail (exact; the server message has priority)                             | Dot              | Source                      |
| -------------------------------- | -------------------------------------------------------------------------------- | --------------------------------------------------------------------------- | ---------------- | --------------------------- |
| The switch is off                | "Disabled"                                                                       | none in the card                                                            | none             | `PIC:877-879`               |
| No server report yet             | "Checking provider status"                                                       | "Waiting for the server to report installation and authentication details." | warning          | `PST:63-69`, `:56`          |
| Disabled, reported by the server | "Disabled"                                                                       | "This provider is installed but disabled for new sessions in T3 Code."      | none             | `PST:71-77`                 |
| CLI not installed                | "Not found"                                                                      | "CLI not detected on PATH."                                                 | by server status | `PST:79-83`                 |
| Signed out                       | "Not authenticated" or "Not authenticated · {method}"                            | server message or none                                                      | by server status | `PST:85-92`                 |
| Warning                          | "Needs attention"                                                                | "The provider is installed, but the server could not fully verify it."      | yellow           | `PST:100-106`               |
| Error                            | "Unavailable"                                                                    | "The provider failed its startup checks."                                   | red              | `PST:108-112`               |
| Signed in                        | "Authenticated" or "Authenticated · {method}"                                    | server message or none                                                      | none             | `PST:114-121`               |
| Ready, sign-in state not known   | "Available"                                                                      | server message or none                                                      | none             | `PST:123-126`               |
| Update runs                      | "Updating · {progress}"; the progress is the server message or "Starting update" | —                                                                           | none             | `PIC:909-913`, `:1271-1272` |

- "{method}" is the auth label of the server (a product or plan name), or "Custom API endpoint" for the type `customEndpoint`. [S] `PST:31-37`.
- The dot shows only for a warning or an error. [S] `PIC:1096-1099`.
- In the list, the detail shows after " · " only for a warning or an error. [S] `PIC:1276`.
- With a compatibility warning, the detail is one of "Incompatible", "Unsupported", "Limited support", and the full message is a tooltip. [S] `PIC:1101-1108`.

Cogwork change: HA-14. Add the state "the sign-in expires on {date}" with the action "Sign in again", from 7 days before. At the date the state is "signed out". t3code has no such state. Cogwork change: HA-15. The words of Cogwork for the state are "signed out" and "not installed" ("Claude · Work is signed out."). t3code uses "Not authenticated" and "Not found". Cogwork change: HA-18, HA-21. The usage state of an account (no usage left until a time) is not a state of this card in t3code. [S] no usage text in `PIC`. Could not confirm where Cogwork shows it on this page.

Version advisory (icon in the list row and in the editor header; a click opens a popover). [S] `PIC:1135-1226`, `PST:139-209`.

| Part                  | Exact words                                                                                                                                 | Source              |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| Title: update         | "Update available"                                                                                                                          | `PST:199`           |
| Detail: update        | server message, or "Update available: install {version}." or "Update available: install the latest provider version."                       | `PST:200-204`       |
| Title: compatibility  | "Limited support", "Unsupported version", "Known broken version"                                                                            | `PST:139-143`       |
| Detail: compatibility | server message, or "Use {version} for full support." or "Update for full support."                                                          | `PST:173-177`       |
| Title: reinstall      | "Reinstall needed"                                                                                                                          | `PIC:900`           |
| Detail: reinstall     | "This installation is missing files it needs to start. Reinstall it to fix it."                                                             | `PIC:901`           |
| Button                | "Update now", "Install {version}", "Reinstall"; busy "Updating"                                                                             | `PIC:278-284`       |
| Divider               | "or, update manually using"                                                                                                                 | `PIC:1193`          |
| Command line          | the update command in a code box; copy button aria-label "Copy update command", tooltip "Copy command"                                      | `PIC:1197-1221`     |
| Trigger               | aria-label "{status}, view details"; tooltip the title or "Updating"                                                                        | `PIC:1146`, `:1162` |
| Copy toast            | "{provider} update command copied" / "Run it in a terminal when you are ready to update." Error: "Could not copy {provider} update command" | `PIC:945-957`       |
| Problem line          | The server message when the update state is failed or unchanged                                                                             | `PIC:914-917`       |

Feature ID: PS-07, PS-14, ST-14a. Answer: In. Proposal: Add.
