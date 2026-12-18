# Settings pages catalog: Harnesses

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

This file has the account list, the on and off switch, and the version advisory. The words and short forms are in `settings-pages-catalog-harnesses.md`.

## Harnesses

### Section "Accounts": the list row of one account

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-HA-17 | Order of the rows | none | For each Harness in the order Codex, Claude, Cursor: the first account, then the other accounts of that Harness in the order in which a person added them. | Record | PS-05, HA-02 | `PSP` (accounts) | W |
| SP-HA-18 | List row | none | Minimum height 4.5rem. From left to right: the icon, the text block, the reset button (when it applies), the switch. A selected row has a background of 6 % of the text colour. A row that is not selected gets a light muted background on hover. | Page | PS-01, PS-05 | `PIC` (list) | W |
| SP-HA-19 | Click area of the row | aria-label "Select {name}" | The full row is one button below the other controls. It has `aria-pressed` for the selection. A click selects the account and shows it in the editor. Keyboard focus shows a ring inside the row. The advisory icon, the reset button and the switch stay their own click targets. | Page | PS-05 | `PIC` (list) | W |
| SP-HA-20 | Harness icon | none | The mark of the Harness (OpenAI for Codex, Claude, Cursor), 1rem in a box of 1.25rem. | Record: the Harness | PS-01 | `PIC` (list) | W |
| SP-HA-21 | Accent colour dot on the icon | none | Shows when the account has an accent colour. A dot of 0.5rem at the bottom right of the icon, with a ring in the background colour. | Record: colour | PS-06 | `PIC` (list) | W |
| SP-HA-22 | Name | "{name}". Fixture: "Codex", "Claude", "Claude · Work", "Cursor" | Medium weight, 0.875rem. One line, cut with "…". | Record: label | PS-05, HA-01 | `PIC`; the form with " · " is Cogwork (list, accounts) | W |
| SP-HA-23 | Version, after the name | "v{version}". Fixture: "v0.178.0", "v2.1.347" | Code style, muted, maximum width 6rem, cut with "…". It does not show when no version is known (Cursor has none). A new account of Claude or Codex shows the version of the first account of the Harness. | Live | PS-14 | `PIC` (list) | W |
| SP-HA-24 | Version advisory icon, after the version | See the section "Version advisory" | Shows only when an update is available. | Live | PS-07, PS-14 | `PIC` (list) | W |
| SP-HA-25 | Status line: the form | "{headline}", or "{headline} · {detail}" | Below the name. 0.75rem, muted. At most two lines, and a long word can break. The region is `aria-live="polite"`. A dot of 0.375rem shows before the text only for a warning (yellow) or an error (red). The detail shows only for a warning or an error. The first state that applies in the order of the next five rows is the one that shows. | Live | PS-01 | `PIC`, `PST` (list, accounts) | W |
| SP-HA-26 | Status line: the account is off | "Disabled" | No dot. It applies when the switch is off for the selected level, before each other state. | Live | PS-01, PS-05 | `PIC`, `PST` (accounts) | W |
| SP-HA-27 | Status line: the CLI is not installed | "Not installed · CLI not detected on PATH." | Red dot. | Live | PS-01, HA-15 | `PST` ("Not found") (accounts) | S: no fixture has this state. |
| SP-HA-28 | Status line: no sign-in and no key | "Signed out" | Yellow dot. No detail. | Live | PS-01, HA-15 | `PST` ("Not authenticated") (accounts) | W |
| SP-HA-29 | Status line: a pasted Cursor key and no browser sign-in | "Authenticated · API key" | No dot. | Live | PS-01, HA-09 | `PST` (accounts) | W |
| SP-HA-30 | Status line: signed in | "Authenticated · {plan}". Fixture plans: "ChatGPT Pro" (Codex), "Claude Max" (Claude), "Cursor Pro" (Cursor) | No dot. The plan is the name that the Harness reports for the sign-in. | Live | PS-01 | `PST` (accounts, data) | W; the plan names are fixture text. |
| SP-HA-31 | Expiry line (HA-14) | "Sign-in expires on {day} {month}". Fixture: "Sign-in expires on 22 Dec" | A third line, in the warning colour, with a yellow dot. It shows when the account is on, is signed in, and the end date of the sign-in is 7 days away or less. The date has the day number and the short month name. The list line has no button: "Sign in again" is in the row "Status" of the editor. | Live | HA-14 | Cogwork (additions, accounts) | W |
| SP-HA-32 | Usage line (HA-18) | "No usage left until {time}", or "No usage left" when no reset time is known. With more than one group of models: "{models}: No usage left until {time}". Fixture: "No usage left until 14:05"; "Claude Opus 4.5: No usage left until Mon 09:00" | A line after the expiry line, muted. It shows only when the account is on and one or more groups of models have no usage left. One line for each such group. "Has usage" and "Not known" never show in the list. It does not show when "Usage access" is off or the account is signed out. | Live | HA-18, HA-19 | Cogwork (additions, accounts) | S: fixture data. The build must read the limits (HA-16, HA-17). |
| SP-HA-33 | Opacity of a row that is off | none | The icon and the text block have 60 % opacity when the account is off and the row is not selected. On hover of the row they have 100 %. The switch and the reset button keep 100 %. | Page | PS-05 | `PIC` (list) | W |
| SP-HA-34 | Last entry of the list | "Add account" | A ghost button with a plus icon, full width, text at the left, in a box with 0.5rem padding. It is in the scroll area, after the last account. It opens the dialog "Add account". | Page | PS-05, HA-01 | `PSP` ("Add provider") (page) | W |

### Section "Accounts": the on and off switch of an account

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-HA-35 | Switch at the right of each list row | aria-label "Enable {name}" | Default on. With "All projects" selected, it shows and writes the value of the machine. With a Project selected, it shows the value that applies to that Project (the Project value, or else the machine value, or else the default), and a change writes the Project value of the person. | `harnesses.accounts.<id>.enabled`, default `true`, `machine+Project`. The Project file cannot hold it. A key with an identity (SP-FR-193). | PS-05, SET-06, HA-04 | `PIC` (list, data) | W |
| SP-HA-36 | What an account that is off changes on the page | none | The status line is "Disabled". The expiry line and the usage line of the list hide. The row "Status" of the editor shows "Disabled" and not the email. "Sign in again" and the start button of the sign-in are disabled. The row "Usage", the update button, "Sign out" and each record field stay usable. | same | PS-05 | `PIC` (list, editor, sign-in) | W |
| SP-HA-37 | Reset button, left of the switch (SP-FR-109 to SP-FR-113) | aria-label "Reset {name} enablement to default". Tooltip "Reset to default" ("All projects") or "Reset to inherited value" (a Project) | A small ghost icon button (1.25rem, a "go back" arrow). It shows only when the selected level holds a value of its own for the key. A click removes that value, and the row gets focus. | same | PS-05, SET-06, SP-D15 | `PIC` (list, frame) | W |
| SP-HA-38 | What a Project shows, with no source mark (SP-D1, SP-FR-201) | none | No icon, no tooltip and no popover says where the value comes from. A person sees that a Project has its own value only because the reset button shows. A value that comes from the machine looks the same as the default. Fixture: with "docs-site" selected, Cursor is off and has the reset button. | same | SP-D1 | Cogwork; t3code has a marker "Overridden for this project" (list) | W |
| SP-HA-39 | Read-only switch (SP-FR-116, SP-FR-117, SP-FR-119) | Tooltip "{path} does not parse. Repair the file to change this setting." | When the settings file of the selected level does not parse: the switch has 50 % opacity and takes no input. A wrapper takes keyboard focus and shows the tooltip. The reset button hides. | same | SET-24 | Cogwork (frame, list) | W |
| SP-HA-40 | Switch of an account that a person added in the prototype | aria-label "Enable {name}" | It has page state only: no Project value, no reset button. This is a limit of the prototype. In the build, the switch of each account is the setting above. | Page (prototype limit) | PS-05 | Cogwork (list) | S |

### Version advisory

It shows in the list row and in the editor header of an account that has an update.

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-HA-41 | Advisory icon button | aria-label "Update available, view details"; tooltip "Update available" | A small ghost icon button with an "arrow up in a circle" icon (0.875rem). In the list it is 1.25rem. A click opens the popover and does not select the row. The tooltip is above. | Live | PS-07, PS-14 | `PIC` (list) | W |
| SP-HA-42 | Advisory popover | aria-label "Update available" | Opens below the icon, with its right edge at the right edge of the icon. Width 20rem. Escape or a click outside closes it. | Page | PS-07, PS-14 | `PIC` (list) | W |
| SP-HA-43 | Popover title | "Update available" | Semibold, 0.875rem. | Live | PS-14 | `PST` (list) | W |
| SP-HA-44 | Popover detail | "Update available: install v{version}." Fixture: "Update available: install v0.180.0." | Muted, 0.75rem. A long word can break. | Live | PS-07 | `PST` (list) | W |
| SP-HA-45 | Popover button | "Install v{version}" | Outline, small, full width, with a download icon. A click updates the CLI. Then the account has no update, and the icon and the popover go. | Live | PS-07, ST-14a | `PIC` (list, state) | S: the version changes at once. The build must run the update, show the busy state, and show a failure. |
| SP-HA-46 | Divider | "or, update manually using" | Shown in capitals (a style), 0.625rem, with a line at each side. | Page | PS-07 | `PIC` (list) | W |
| SP-HA-47 | Command box | Codex: "npm install -g @openai/codex@latest". Claude: "claude update" | Monospace, one line, cut with "…". Cursor has no command and no advisory. | Live: the update command of the Harness | PS-07 | `PIC` (list, data) | W; the build must confirm each command. |
| SP-HA-48 | Copy button in the command box | aria-label "Copy update command"; tooltip "Copy command" | A small ghost icon button. It copies the command to the clipboard. The prototype shows no confirmation. | Page | PS-07 | `PIC` (list) | W |
