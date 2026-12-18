# Settings pages catalog: Harnesses

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

This file has the editor of one account: the frame, the header, the confirm dialogs, and the rows "Status", "Usage", "Display name" and "Usage access". The words and short forms are in `settings-pages-catalog-harnesses.md`.

## Harnesses

### Editor: frame

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-HA-49 | Editor column | none | It scrolls on its own in the two-column layout. It has 1rem of space above and below, and 1.5rem between its sections. | Page | PS-01 | `PIC` (page, editor) | W |
| SP-HA-50 | Order of the editor sections | "{name}", "Setup", "Runtime", "Environment", "Models" | "Runtime" shows only for a Harness that has runtime fields (Codex, Claude). Cursor has four sections. | Page | PS-01, PS-06 | `PIC` (editor) | W |
| SP-HA-51 | Editor section | none | A heading (h2, 1rem, semibold), then the rows. The rows have a line above the first, below the last and between them. The section has no card of its own. | Page | PS-01 | `PIC` (editor) | W |
| SP-HA-52 | Change of the selected account | none | The editor starts again for the new account: the model filter, an open "Add custom model" form, an open custom model editor, the "Sign-in method" select and the text of the paste form are cleared. | Page | PS-05 | Cogwork (page) | W |
| SP-HA-53 | Empty state of the editor | "No accounts configured." | Shows when the list has no account. Muted, 0.875rem, 1.5rem padding. | Page | PS-05 | `PSP` ("No providers configured.") (page) | S: a person cannot reach it, because a first account cannot be removed. |

### Editor: header of the first section

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-HA-54 | Heading | The Harness icon (with the colour dot), then "{name}" | One line, cut with "…". | Record | PS-01, HA-01 | `PIC` (editor) | W |
| SP-HA-55 | Version, at the right | "v{version}" | Code style, muted, 0.75rem. Hides when no version is known. | Live | PS-14 | `PIC` (editor) | W |
| SP-HA-56 | Version advisory icon | See "Version advisory" in the list file | Shows when an update is available. | Live | PS-07, PS-14 | `PIC` (editor) | W |
| SP-HA-57 | Reset button | aria-label "Reset {name} account settings to default"; tooltip "Reset to default" | A small ghost icon button. It shows only for a first account that has saved fields: a label, a colour, a variable, or a runtime field that is not empty. A click opens the confirm dialog. | Record | PS-06 | `PSP` (editor, accounts) | W |
| SP-HA-58 | Delete button | aria-label "Delete account {id}". Fixture: "Delete account claude-work" | A small ghost icon button with a red bin icon. No tooltip. It shows only for an account that is not the first. A click opens the confirm dialog. | Record | PS-05, HA-02 | `PIC`, `PSP` (editor) | W |

### Confirm dialogs of an account

One alert dialog serves the three confirmations. Escape, "Cancel" or a click outside closes it with no change.

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-HA-59 | Confirm dialog of the reset: title and text | "Reset the {name} account to its defaults?" / "Its saved settings, including any custom binary path, will be removed." | Opens from the reset button of the header. | Page | PS-06 | `PSP` (a native confirm in t3code) (editor, page) | W |
| SP-HA-60 | Button "Reset" in that dialog | "Reset" | Destructive style. It clears the label, the colour, each runtime field and each variable. It does not change the switch, the sign-in, "Usage access" or the model choices. Then the dialog closes, and the reset button of the header goes. | Record | PS-06 | `PSP` (accounts) | W |
| SP-HA-61 | Confirm dialog of the delete: title and text | "Remove the {name} account?" / "Its saved settings, including any custom binary path, will be removed." | Opens from the delete button of the header. | Page | PS-05 | `PSP` (editor, page) | W |
| SP-HA-62 | Button "Remove" in that dialog | "Remove" | Destructive style. The account goes from the list, and the first row becomes the selection. | Record | PS-05, HA-02 | `PSP` (state) | S: the build must also remove the secret, the folder that Cogwork made, and the values of the switch. See the notes file. |
| SP-HA-63 | Confirm dialog of the sign-out: title and text | "Sign out of {name}?" / "This stops running threads that share this sign-in. Thread history is kept." | Opens from "Sign out" in the row "Account". | Page | PS-03 | `PAS` (sign-in, page) | W |
| SP-HA-64 | Button "Sign out" in that dialog | "Sign out" | Destructive style. The account is signed out and its expiry date is cleared. The status is "Signed out". | Live | PS-03 | `PAS` (sign-in) | S: the build must sign out the CLI and stop the threads. |
| SP-HA-65 | Button "Cancel" in each confirm dialog | "Cancel" | Closes the dialog with no change. | Page | PS-05 | `PSP` (page) | W |

### Editor: row "Status"

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-HA-66 | Row title | "Status" | The row has no control at the right. Its content is below the title, 0.75rem, muted. | Live | PS-01 | `PIC` (editor) | W |
| SP-HA-67 | Content: signed in, with an email | "Authenticated as {email} · {plan}". Fixture: "Authenticated as taylor@example.com · ChatGPT Pro" | Shows when the account is on, the CLI is installed, the account is signed in, and an email is known. The email is plain text: no blur and no reveal button (SP-D12). No dot. | Live | PS-01, SP-D12 | `PIC` (which hides the email) (editor) | W |
| SP-HA-68 | Content: each other state | "Disabled"; "Not installed · CLI not detected on PATH."; "Signed out"; "Authenticated · API key"; "Authenticated · {plan}" (signed in, no email known) | The same state rules as the status line of the list. The dot (yellow or red) shows before the headline. The detail shows after " · ". | Live | PS-01, HA-15 | `PIC`, `PST` (editor, accounts) | W |
| SP-HA-69 | Update button in the row | "Install v{version}" | Outline, small, with a download icon, below the status text. It shows when an update is available, also for an account that is off. Same action as the button of the advisory popover. | Live | PS-07, ST-14a | `PIC` (editor, list) | S: as the popover button. |
| SP-HA-70 | Expiry notice in the row (HA-14) | "Sign-in expires on {day} {month}" | Warning colour with a yellow dot, below the status text. It shows when the account is signed in and the end date is 7 days away or less, also for an account that is off. | Live | HA-14 | Cogwork (additions) | W |
| SP-HA-71 | Button "Sign in again", next to the expiry notice | "Sign in again" | Outline, small. A click starts the sign-in: the row "Account" in "Setup" shows the waiting state. It is the same flow as "Change account". Disabled when the account is off, and while a sign-in waits. After the sign-in completes, a Claude or Codex account has no end date, and the notice goes. | Live | HA-14, PS-03 | Cogwork (additions, state) | S: the sign-in is not real. |

### Editor: row "Usage"

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-HA-72 | Row title | "Usage" | The row has no control. It always shows, for each Harness. | Live | HA-18, HA-05 | Cogwork (additions) | W |
| SP-HA-73 | Usage line: one group of models | "Has usage"; "No usage left until {time}"; "No usage left" (no reset time is known); "Not known" | One line. A line with no usage left has the normal text colour, and each other line is muted. | Live | HA-18, HA-19, HA-20 | Cogwork (additions, accounts) | S: fixture data. |
| SP-HA-74 | Usage lines: more than one group of models | "{models}: {state}". Fixture: "Claude Opus 4.5: No usage left until Mon 09:00" and "Other models: Has usage" | One line for each group, in a list. A group is the set of models that one limit window applies to. | Live | HA-18 | Cogwork (additions) | S |
| SP-HA-75 | State "Not known" | "Not known" | Shows when "Usage access" is off, or the account is signed out, or no usage is known. HA-18: for the product, "not known" counts as "has usage". | Live | HA-18, US-02 | Cogwork (accounts) | W |
| SP-HA-76 | Form of the reset time | Fixture: "14:05", "Mon 09:00" | The fixture shows a time for a reset on the same day, and the short weekday with the time for a later day. The code has only these two texts. | Live | HA-18 | Cogwork (accounts) | S: the build must format a real time. |

### Editor: row "Display name"

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-HA-77 | Row title | "Display name" | No description. The controls are the colour button, then the text field. | Record: label | PS-06 | `PIC` (editor) | W |
| SP-HA-78 | Text field | aria-label "Display name"; placeholder: the Harness label ("Codex", "Claude", "Cursor") | Height 1.75rem, width 14rem when the row is 32rem wide or more, full width below. No spell check. It saves when the field loses focus, and Enter makes it lose focus. The text is trimmed. An empty text is permitted: the name is then the Harness label only. A change shows at once in the list, in the heading and in each aria-label. The id of the account does not change. | Record: label | PS-06, HA-01, HA-02 | `PIC` (editor) | W |
| SP-HA-79 | Accent colour button, no colour set | aria-label "Add accent color for {name}" | A ghost icon button (small) with a plus icon. It opens the colour popover. | Record: colour | PS-06 | `ACP` (color) | W |
| SP-HA-80 | Accent colour button, colour set | aria-label "Change accent color for {name}"; text for screen readers "Change accent color" | The button is filled with the colour and has no icon. It opens the colour popover. | Record: colour | PS-06 | `ACP` (color) | W |
| SP-HA-81 | Colour popover | none | Opens below the button, left edges aligned, 6px away. Width 14rem. Escape or a click outside closes it. It stays open after "Add color" and "Clear color". | Page | PS-06 | `ACP` (color) | W |
| SP-HA-82 | Preview bar in the popover | none | A bar, 2rem high, in the colour of the draft. The draft starts as the colour of the account, or "#3b82f6" when it has none. | Page | PS-06 | `ACP` (color) | W |
| SP-HA-83 | Hue slider | aria-label "Accent color hue" | Range 0 to 359, step 1, start 217. The track shows the rainbow. A move sets the draft to the colour of that hue at 70 % saturation and 50 % lightness. The slider does not follow a hex text that a person types. | Page | PS-06 | `ACP` (color) | W; a raw range input. The build uses the Slider of `@cogwork/ui` (SP-D13). |
| SP-HA-84 | Hex field | aria-label "Custom hex accent color" | Monospace, height 1.75rem, no spell check. It shows the draft. Valid form: "#" and six hex digits, upper or lower case. Text that is not valid is not saved, and no error text shows. | Record: colour | PS-06 | `ACP` (color) | W |
| SP-HA-85 | Live save, when the account has a colour | none | Each valid change of the slider or of the hex field saves at once. The dot on the icon and the fill of the button follow. | Record: colour | PS-06 | `ACP` (color) | W |
| SP-HA-86 | Button "Add color" | "Add color" | Shows only when the account has no colour. Disabled while the draft is not a valid hex colour. A click saves the draft. | Record: colour | PS-06 | `ACP` (color) | W |
| SP-HA-87 | Button "Clear color" | "Clear color" | Shows only when the account has a colour, in a footer of the popover with a line above. A ghost button with an "x" icon, full width, text at the left. A click removes the colour. | Record: colour | PS-06 | `ACP` (color) | W |

### Editor: row "Usage access"

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-HA-88 | Row title and description, Codex | "Usage access" / "Reads its session history." | The description says what Cogwork reads to get the usage of the account. | Record | US-02, HA-16 | `PIC`, `usage/UsageAccessReads.tsx` (editor, data) | W |
| SP-HA-89 | Description, Claude | "Reads its session history, and its sign-in to match limits to your account." | No words about reset credits (US-06 is Later). | Record | US-02, HA-16 | `usage/UsageAccessReads.tsx` (data) | W |
| SP-HA-90 | Description, Cursor | "Asks Cursor for your account's usage, using the API key you gave Cogwork." |  | Record | US-02, HA-17 | `usage/UsageAccessReads.tsx` (data) | W |
| SP-HA-91 | Switch | aria-label "Usage access for {name}" | Off: the row "Usage" shows "Not known" and the usage line of the list hides. Fixture: on for Codex, Claude and Claude · Work; off for Cursor. A new account has it off. | Record: usage access. Off for a new account. | US-02, HA-18 | `PIC` (editor, accounts) | S: the build must start and stop the usage read. |
