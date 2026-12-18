# Settings pages catalog: Harnesses

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

This file has the editor section "Setup": the row "Runtime", the row "Account" with each sign-in state, and the Cursor rows. The words and short forms are in `settings-pages-catalog-harnesses.md`.

Rows of "Setup" for each Harness:

- Codex and Claude: "Runtime", then "Account".
- Cursor, no key saved: "Account", then "Cursor API key".
- Cursor, a key saved: "Cursor account", then "Cursor API key".

## Harnesses

### Editor: section "Setup", row "Runtime" (Codex and Claude)

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-HA-92 | Section heading | "Setup" |  | Page | PS-03 | `PIC` (editor) | W |
| SP-HA-93 | Row title and description | "Runtime" / "Install and manage {Harness label}." Example: "Install and manage Codex." | Cursor has no such row: Cogwork uses the Cursor SDK, not a CLI. | Live | PS-03 | `PSS` (runtime) | W |
| SP-HA-94 | Install status, at the right | "Installed." or "Not installed." | 0.75rem, muted, `role="status"`. The right block is 14rem wide and its text is at the right when the row is 32rem wide or more. | Live | PS-03 | `PSS` (runtime) | S: each fixture account is installed. |
| SP-HA-95 | Button "Install {Harness label}" | "Install Codex", "Install Claude" | Outline, small, below the status. It shows only when the CLI is not installed and the account has no custom binary path. A click installs the CLI. | Live | PS-03 | `PSS` (runtime) | S: the state changes at once. The build must run the install, show progress, and show a failure. |
| SP-HA-96 | Note for a custom binary path | "Uses the custom binary path below. Installation keeps that path." | Shows below the description when the field "Binary path" of the account is not empty. | Record: binary path | PS-03, PS-06 | `PSS` (runtime) | W |

### Editor: section "Setup", row "Account"

The row shows for Codex and Claude always, and for Cursor when no key is saved. The dialog "Add account" uses the same row in its sign-in step.

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-HA-97 | Row title | "Account" | The controls are at the right, in one line that can wrap, with 0.375rem between them. | Live | PS-03 | `PAS` (sign-in) | W |
| SP-HA-98 | Description: signed out | "Sign in." | `role="status"`. Also shows after "Cancel" when the account is signed out. | Live | PS-03 | `PAS` ("Sign in on {environment}.") (sign-in) | W |
| SP-HA-99 | Description: signed in, with an email | "Signed in as {email}" | The email is plain text (SP-D12). | Live | PS-03, SP-D12 | `PAS` (sign-in) | W |
| SP-HA-100 | Description: signed in, no email known | "Signed in." | `role="status"`. | Live | PS-03 | `PAS` (sign-in) | S: no fixture has this state. |
| SP-HA-101 | Description: a sign-in waits | "Finish signing in in your browser." | `role="status"`. It has priority over the other three descriptions. | Live | PS-03 | `PAS` (sign-in) | W |
| SP-HA-102 | Select "Sign-in method" | aria-label "Sign-in method"; options "Harness default", "Claude subscription", "Anthropic Console" | Shows only when no sign-in waits and the Harness has two or more methods. In the fixture only Claude has it. Small, 11rem wide. The default is "Harness default". The menu opens with its right edge at the right edge of the select, and it is as wide as the select or wider. The choice is page state: it starts again when the account changes. | Page | PS-03 | `PAS` ("Provider default") (sign-in, data) | S: the methods are fixture text and the choice has no effect. The build must list the real methods and start the sign-in with the one selected. |
| SP-HA-103 | Start button: signed out | "Sign in" | Outline, small. A click starts the sign-in, and the row shows the waiting state. Disabled when the account is off or the CLI is not installed. | Live | PS-03, HA-08 | `PAS` (sign-in) | S: no CLI sign-in starts. |
| SP-HA-104 | Start button: after a cancel, signed out | "Retry sign-in" | Same button and action. It shows after "Cancel" until the next sign-in. | Live | PS-03 | `PAS` (sign-in) | S |
| SP-HA-105 | Start button: signed in | "Change account" | Same button and action. It has priority over "Retry sign-in". | Live | PS-03 | `PAS` (sign-in) | S |
| SP-HA-106 | Button "Sign out" | "Sign out" | Ghost, small. Shows only when the account is signed in and no sign-in waits. It is not disabled for an account that is off. A click opens the confirm dialog of the sign-out (see the editor file). | Live | PS-03 | `PAS` (sign-in) | S |
| SP-HA-107 | Waiting: button "Open browser" | "Open browser" | Outline, small. It replaces the select and the start button while a sign-in waits. | Live | PS-03 | `PAS` (sign-in) | S: a click completes the sign-in. The build must open the sign-in address in the browser and wait for the CLI. |
| SP-HA-108 | Waiting: copy button | aria-label "Copy sign-in link"; tooltip "Copy sign-in link" | A ghost icon button (small) with a copy icon. It copies the sign-in address to the clipboard. No confirmation shows. | Live | PS-03 | `PAS` (sign-in) | W; the address is fixture text. |
| SP-HA-109 | Waiting: button "Cancel" | "Cancel"; aria-label "Cancel sign-in" | Ghost, small, muted. It stops the sign-in. The start button then says "Retry sign-in" (or "Change account" when the account is signed in). | Live | PS-03 | `PAS` (sign-in) | S |
| SP-HA-110 | Paste form of Claude, below the row while a sign-in waits | Label "Paste the code" | A password field, height 1.75rem, full width, no autocomplete, at most 16,384 characters. | Live | PS-03, HA-08 | `PAS` (sign-in, data) | S |
| SP-HA-111 | Paste form of Codex, below the row while a sign-in waits | Label "If the final localhost page does not load, paste its full URL here." | A URL field with the same size and limits. | Live | PS-03, HA-08 | `PAS` (sign-in, data) | S |
| SP-HA-112 | Button "Continue" of the paste form | "Continue" | Outline, small, as wide as its text. Disabled while the field is empty or has only spaces. A click, or Enter in the field, completes the sign-in. | Live | PS-03 | `PAS` (sign-in) | S: each text is accepted. The build must give the text to the CLI and show a failure. |
| SP-HA-113 | Cursor: no paste form | none | A Cursor browser sign-in shows only "Open browser", the copy button and "Cancel". | Live | PS-03, HA-09 | Cogwork (data) | W |
| SP-HA-114 | A sign-in that completes | none | The account is signed in. The description is "Signed in as {email}". The start button is "Change account", and "Sign out" shows. The list status is "Authenticated · {plan}". A Cursor account gets an end date 90 days later (fixture: 2027-03-17). A Claude or Codex account gets no end date. | Live | PS-03, HA-14 | Cogwork (state) | S |

### Editor: section "Setup", the Cursor rows

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-HA-115 | Row "Cursor API key": title and description | "Cursor API key" / "Optional. Overrides browser sign-in for this account." | The title is the label of the field. The row shows always for a Cursor account, as the last row of "Setup". | Not a setting: a secret in the Credential store (HA-09) | PS-03, SE-04, HA-09 | `PIC` ("Grok Build API key") (sign-in) | W |
| SP-HA-116 | Key field | Placeholder "Paste API key" (no key saved) or "Saved" (a key is saved) | A password field, height 1.75rem, 14rem wide when the row is 32rem wide or more. No autocomplete, no spell check. A text that is not empty saves when the field loses focus. Then the field is empty again with the placeholder "Saved". A saved key never shows. Enter does not save. | same | PS-03, SE-04, HA-09 | `PIC` (sign-in) | S: nothing is stored. The build must write the key to the Credential store and check it. |
| SP-HA-117 | Clear button of the key | aria-label "Clear Cursor API key" | A ghost icon button (small) with a red "x" icon, right of the field. Shows only when a key is saved. A click removes the key at once, with no confirm. The row "Account" shows again. | same | PS-03, HA-09 | `PIC` (sign-in) | S |
| SP-HA-118 | Row "Cursor account" | "Cursor account" / "Using the Cursor API key. Remove it from this account to use browser sign-in." | Read only, no control. It replaces the row "Account" while a key is saved. | Live | PS-03, HA-09 | `PSP` ("Grok Build account"), new words (sign-in) | W |
| SP-HA-119 | Status of a Cursor account with a saved key | "Authenticated · API key" | In the list and in the row "Status", when the account has no browser sign-in. | Live | HA-09 | `PST` (accounts) | W |
