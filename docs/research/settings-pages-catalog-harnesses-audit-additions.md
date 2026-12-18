# Settings pages catalog: Harnesses

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

This file has the rows that the audit of 2026-12-18 added. The words and short forms are in `settings-pages-catalog-harnesses.md`. The audit read each source file of the page again, compared each row of the t3code survey, and compared each decision HA-01 to HA-33.

## Harnesses

### Item rows that the audit added

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-HA-304 | Fixture emails | "taylor@example.com" (Codex, Claude); "taylor@work.example.com" (Claude · Work) | The row "Status" and the row "Account" show them. Cursor has none. After a sign-in completes in the prototype, an account with no email gets "taylor@example.com". | Live | PS-01, SP-D12 | Cogwork (accounts, state) | S: fixture text. The build shows the email that the Harness reports, or none. |
| SP-HA-305 | Fixture sign-in addresses | Codex: "https://auth.openai.com/oauth/authorize?client_id=codex". Claude: "https://claude.ai/oauth/authorize?code=true". Cursor: "https://cursor.com/loginDeepControl?mode=login" | "Copy sign-in link" (SP-HA-108) copies this text. | Live | PS-03 | Cogwork (data) | S: made-up addresses. The build uses the address that the CLI or the SDK gives. |
| SP-HA-306 | A sign-in that waits is a state of the account | none | The waiting state does not belong to the editor or to the dialog. It stays when a person selects a different account and comes back. It stays when the dialog "Add account" closes with the close button, Escape or a click outside during the sign-in step: the editor then shows the same waiting row. Only "Open browser", "Continue" or "Cancel" ends it. The text of the paste form is state of the row, and it is lost on each of these moves. | Live | PS-03 | Cogwork (accounts, sign-in, add-dialog) | W |
| SP-HA-307 | "Sign in again" (SP-HA-71) and "Sign in" (SP-HA-103): when each is disabled | none | "Sign in", "Retry sign-in" and "Change account" are disabled when the account is off or the CLI is not installed. "Sign in again" is disabled when the account is off or a sign-in waits; it is not disabled for a CLI that is not installed. The build gives the two buttons one rule. | Live | PS-03, HA-14 | Cogwork (additions, sign-in) | W |
| SP-HA-308 | What a sign-out changes on the page | none | After the confirm (SP-HA-64): the list status is "Signed out" with the yellow dot; the row "Status" shows "Signed out" and no email; the expiry line and "Sign in again" go; the row "Usage" shows "Not known" and the usage line of the list goes; the description of the row "Account" is "Sign in."; "Sign out" hides; the start button is "Sign in" (or "Retry sign-in" when a sign-in was cancelled before). The switch, the record and the model choices do not change. | Live | PS-03, HA-18 | Cogwork (accounts, sign-in) | W |
| SP-HA-309 | Lock button on a plain variable that has a saved value | (the words of SP-HA-140) | A click makes the variable sensitive at once. The value field becomes a password field, empty, with the placeholder "Saved". The lock button is then disabled. To make the variable plain again, a person types a new value. The footer text changes to the long form (SP-HA-142). No confirm shows. | Record | SE-04 | `PIC` (runtime) | W |
| SP-HA-310 | Dialog "Add account": the default label follows the Harness | "Account {n}" | Until the person types in the field "Label", the label is the default of the selected Harness, and it changes when the person selects a different Harness card. After the first key press in the field, the text of the person stays, also when it is empty. | Record: label | PS-05 | Cogwork (add-dialog) | W |
| SP-HA-311 | Dialog "Add account", step "Config": the keys of a field | none | A text field saves to the draft when it loses focus, so a click on "Add account" takes the text that the person typed last. Enter in a text field only makes it lose focus: it does not add the account and does not change the step. Enter in the Cursor key field does nothing. A value of "Auto-compact after" that is not valid shows the error text and is not in the draft: "Add account" then makes the account without it, with no stop. | Record | PS-05, PS-10a | `APD` (add-dialog, runtime) | W |
| SP-HA-312 | Section "Models": a custom model in the list | none | A custom model can be a favourite, and a person can move it up and down in its group. "Disable all" and "Enable all" do not change it, and the choice between the two labels looks only at the built-in models. A custom model is found by the filter with its name and its slug. The custom model editor stays open while the filter text changes, as long as the row shows. | Models | MO-08, MO-09, MO-12 | `PMS` (models) | W |

## The build must also make (not in the prototype)

| ID | What | Why it is not in the prototype | Source |
| --- | --- | --- | --- |
| SP-HA-313 | The forms of the refresh text: "Checked {time} ago", "Checked {time}" and "Checked unavailable" (no check ran yet, or the time is not known). The busy text for a screen reader while a check runs: t3code "Refreshing providers" (Cogwork word needed: "accounts"). | The text is one of two fixed strings. | `PSP:189-221`, `:1071-1098` |
| SP-HA-314 | "Update all": the busy text "Updating…" on the button while the updates run. Toast "Could not update {name}" with the error, or "The provider update command could not be started." Toast "Could not check provider updates" with the error, or "Refresh failed." Cogwork words are needed for "provider". | The update is instant and cannot fail. | `ProviderUpdatesAction.tsx:49-58`, `:129-160`; `PSP:724-733` |
| SP-HA-315 | Failure messages of a delete and of a reset: t3code toasts "Could not delete provider instance" and "Could not reset provider instance", each with the error or "The settings update failed." (Cogwork words needed). The account stays in the list when the delete fails. | Page state only. | `PSP:907-914`, `:956-963` |
| SP-HA-316 | The source of "{plan}" in the status: the name that the Harness reports for the sign-in. For an account that uses a different API address (for example the variable `ANTHROPIC_BASE_URL`, HA-A1) t3code shows "Custom API endpoint". A signed-out account can also have the text: "Signed out · {plan}". A message of the Harness has priority over each fixed detail text. | Fixture text. | `PST:31-37`, `:85-92`, `:114-121` |
| SP-HA-317 | Install row: the button "Reinstall {name}" for an installation that is broken (with the advisory "Reinstall needed", SP-HA-222). For Claude and Codex the vendor script cannot reinstall, so t3code shows the install button only when the CLI is not installed: confirm this for each Harness. | No such state. | `PSS:286-313` |
| SP-HA-318 | If a Harness uses a terminal or a credentials form for the sign-in (SP-HA-238), the words: "Complete sign-in in the terminal below."; a terminal 16rem high, aria-label "Provider sign-in terminal", "Loading sign-in terminal…"; "Enter your credentials below." with one field for each credential and the button "Connect"; errors "The provider sign-in terminal is no longer available.", "Could not send input to the provider sign-in terminal.", "Could not open the provider link.", "Could not load the sign-in terminal. Cancel and retry sign-in." (Cogwork words needed). | The type for each Harness is not confirmed (tickets 1747, 1748). | `PAS:92-97`, `:377-432`, `:504-545`; `ProviderAuthTerminal.tsx:49-72` |
| SP-HA-319 | The exact words of the options part of the custom model editor (SP-HA-261): heading "Options shown in the composer"; select "Copy from…" (aria-label "Copy options from a built-in model"); empty text "No custom options. The composer uses the provider's default options." (Cogwork word needed); button "Custom option"; option row "Option {number}", an id select with "Custom…", an id field (placeholder "optionId", aria-label "Option id"), a label field (placeholder "Label", aria-label "Option label"), a type select "Choices", remove aria-label "Remove option {number}"; choice row with a value field (placeholder "value", aria-label "Choice value"), a label field (placeholder "Label", aria-label "Choice label"), aria-label "Default choice", aria-label "Remove choice", button "Add choice". | For cost. MO-08 is In. | `CME:150-405` |
| SP-HA-320 | A Model selection holds the account, the model and the model options (HA-03). Each model setting of Settings (SP-MP-3, SP-MP-31) and the favourites of this page must store the account id, not the Harness. A model of "Claude · Work" and the same model of "Claude" are two selections. | The model picker of the prototype lists Harnesses, not accounts. | HA-03 |
| SP-HA-321 | A Cursor account with a saved key and a browser sign-in: the key is used (HA-09). The build must define what the page shows for the browser sign-in that is not used. In the prototype the row "Account" hides while a key is saved, so "Sign in again" (SP-HA-71) starts a sign-in that has no visible controls. | The prototype does not model the priority. | HA-09, HA-14 |
| SP-HA-322 | The problem display for the switch of an account (SP-D16). The banner of the page shows a problem of a key `harnesses.accounts.<id>.enabled` (SP-FR-144). The list row has no place for the warning text of the row (SP-FR-146) and no problem mark: the build must add the text to the list row, for example as a line below the status line. "Show the setting" (SP-FR-142) must jump to the list row. | The list row is a part of the page, not the row of the frame. | SP-D16, SET-08 |
| SP-HA-323 | A key `harnesses.accounts.<id>.enabled` whose account does not exist (deleted, or typed by hand, or in a file of a Project). The build must report it as a problem "Unknown key" (SP-FR-133), and it must not make an account. | The prototype has a fixed list of definitions. | SET-08, HA-02, SP-FR-193 |
| SP-HA-324 | What an account that is off changes outside this page (HA-22): its models are not selectable for that level; the default model, the fallback model, the model of a Project and a thread that select it show the state of SP-MP-32. For a Project value, this applies only in that Project. | Not on this page. | HA-22, SET-06 |
| SP-HA-325 | A check after each change of the record (HA-13, "on a change of the account"): a new folder, binary path, launch arguments, variable or key starts a check, and the status line shows the result. A binary path that does not exist gives the state of SP-HA-232. | No daemon. | HA-13 |
| SP-HA-326 | An account that an agent adds with the `harness-accounts` Tool (HA-12) shows signed out. The sign-in is an act of the person: the person signs in from the row "Account" of the editor. | No daemon. | HA-12, HA-08 |
| SP-HA-327 | A rule for a variable whose name Cogwork owns for the account (for example `CODEX_HOME`, `CLAUDE_CONFIG_DIR`, `CURSOR_API_KEY`): the field of the account has priority, and the variable row shows an error or does not save. In t3code a name that has a field of its own does not show in "Variables". | No check. | `PIC:1039-1044`; HA-07, HA-09 |
| SP-HA-328 | The words "Signed out" and "Not installed" are the same words as the notification and the entry in "Needs you" of HA-15 ("Claude · Work is signed out. 3 Workflows wait for it.", action "Sign in"). The action opens this page with the account selected (SP-HA-246). | Not on this page. | HA-15 |

## Left out (added by the audit)

| Row of t3code | Answer (Defer / Reject) | Reason or feature ID |
| --- | --- | --- |
| The Limits view, `/usage-limits`, the stop message, "% used" and "% left" | Not this part | HA-21, US-04, US-05, US-08, US-09. The row "Usage" of this page shows only the usage state. The Usage page is "Not yet specified" in the map. |
| Status detail "This provider is installed but disabled for new sessions in T3 Code." | Reject | The status "Disabled" has no detail (SP-HA-26). |
| Rows "Setup unavailable" / "Provider setup is read-only." and "Update required" / "Update this environment to manage {name}." | Reject | Remote and multi-user are Out. |
| The tooltip of "Update all" with one line for each machine | Reject | Cogwork has one machine. The tooltip lists the Harness labels (SP-HA-14). |

## The decisions HA-01 to HA-33 and their rows

| Decision | Where a person meets it on this page | Rows |
| --- | --- | --- |
| HA-01 | The word "account", "Add account", "Claude · Work" | SP-HA-11, 12, 22, 183, 271, 272, 279 |
| HA-02 | The first account has no delete button; the id comes from the label | SP-HA-17, 58, 204, 258, 280, 303 |
| HA-03 | A model selection has the account | SP-HA-320 (build) |
| HA-04 | Record fields, secrets, the switch as a setting | SP-HA-35, 122 to 139, 251, 252, 274 |
| HA-05 | Usage belongs to the account | SP-HA-72 |
| HA-06, HA-07 | The folder rows and their placeholders; no folder field in the dialog | SP-HA-124, 125, 198, 268, 288 |
| HA-08 | Cogwork starts the sign-in of the CLI | SP-HA-103, 110, 111, 233 (build) |
| HA-09 | The Cursor key, the browser sign-in, the priority of the key | SP-HA-113, 115 to 119, 200 to 203, 240 (build; the decision wins), 241, 321 |
| HA-11 | A deleted account in a thread, a Workflow, a model setting | SP-HA-254 (build) |
| HA-12 | An agent adds or removes an account | SP-HA-255, 326 (build) |
| HA-13 | The refresh button, the times of a check, no interval setting | SP-HA-15, 217, 218, 295, 313, 325 |
| HA-14 | The expiry line, "Sign in again", signed out at the date | SP-HA-31, 70, 71, 114, 243, 244 (build; the decision wins), 245 |
| HA-15 | The words "Signed out" and "Not installed"; the way in from "Needs you" | SP-HA-27, 28, 246, 282, 328 |
| HA-16, HA-17 | The usage read of each Harness; the words of "Usage access" | SP-HA-88 to 91, 247, 250 |
| HA-18, HA-19, HA-20 | The usage line, the row "Usage", "Not known" | SP-HA-32, 72 to 76, 248, 249 |
| HA-22 | An account that is off makes its models not usable | SP-HA-324 (build). The setting "Fallback model" is on the page Threads. |
| HA-A1 | An account with its own API address | SP-HA-144, 316 |
| HA-10, HA-21, HA-23 to HA-33, HA-A2 | Not on this page: the chat, the AFK system, the Usage page, and the page Threads | "Left out" in this file and in the decisions file |

## Answered: the questions that were open

Each question of this table has an answer in [the answers to the open questions](./settings-pages-catalog-open-questions-answers.md) ([part 2](./settings-pages-catalog-open-questions-answers-2.md)). That answer has priority over the last column of the row.

| ID | Question | What the prototype shows |
| --- | --- | --- |
| SP-HA-329 | For a Cursor account with a saved key, does the page show the end date of a browser sign-in that the key overrides (SP-HA-321)? | The expiry line shows from the fixture date with no look at the key. HA-09 and HA-14 do not say. |
