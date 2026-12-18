# Settings pages catalog: Harnesses

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

This file has the differences from t3code, the rows left out, the accepted answers, and the questions that are still open. The words and short forms are in `settings-pages-catalog-harnesses.md`.

## Different from t3code, on purpose

| ID | What | Reason |
| --- | --- | --- |
| SP-HA-271 | The word is "account": "Add account", "Refresh account status", "Delete account {id}", "Reset {name} account settings to default", "per-account". t3code says "provider" and "instance". | HA-01 |
| SP-HA-272 | The section title is "Accounts", and the page is "Harnesses". t3code says "Providers" for the two. | HA-01 |
| SP-HA-273 | The Cursor Harness has the label "Cursor". The vendored t3code says "Grok Build". | A difference of the vendored copy |
| SP-HA-274 | Only the switch of an account is a setting. The label, the colour, the folder, the binary path, the launch arguments and the variables are a record. In t3code each is a settings key. | SET-06, SET-07, HA-04 |
| SP-HA-275 | The switch has no marker "Overridden for this project" and no popover with the layers "Project" and "Device". Only the reset button shows that a Project has its own value. | SP-D1 |
| SP-HA-276 | The reset tooltip of the switch for a Project is "Reset to inherited value". t3code says "Reset to the device setting". | SP-D15 (word set A of the frame, SP-FR-165) |
| SP-HA-277 | The Project file cannot hold the switch of an account. | An account id belongs to one machine. Accepted with the prototype (SP-Q402) |
| SP-HA-278 | An email is plain text in the row "Status" and in the row "Account". t3code hides it until a click. | SP-D12 |
| SP-HA-279 | The name of an account is "{Harness} · {label}". t3code shows the label only. | The example in HA-01 |
| SP-HA-280 | The dialog has no field "Instance ID". The id comes from the Harness and the label. | HA-02 |
| SP-HA-281 | A new account gets the default label "Account {n}". t3code uses the name of the driver. | The name of the driver gives "Claude · Claude" |
| SP-HA-282 | The status words are "Signed out" and "Not installed". t3code says "Not authenticated" and "Not found". | HA-15 |
| SP-HA-283 | "Provider default" is "Harness default". "Sign in on {environment}." is "Sign in.". The sign-out confirm has no "on {environment}". The dialog description is "Add an account of a Harness.". | Cogwork has one machine; "provider" is not a Cogwork word |
| SP-HA-284 | The Cursor switch is on by default. In t3code it is off. | Accepted with the prototype (SP-Q403) |
| SP-HA-285 | The Cursor key is a field of the account and a secret in the Credential store. It is not the variable `CURSOR_API_KEY`. The row "Cursor account" has new words. | HA-09 |
| SP-HA-286 | A Cursor account has no version, no row "Runtime", no update and no section "Runtime". | Cogwork uses the Cursor SDK, not a CLI |
| SP-HA-287 | For Cursor, the step "Config" of the dialog is the API key, and "Add account" with no key goes to the sign-in step. In t3code the step says "This driver has no required configuration.". | HA-09 |
| SP-HA-288 | The dialog does not ask for a folder. The folder field of an account that is not the first shows the folder of Cogwork as the placeholder. No field "Shadow home path". | HA-07 |
| SP-HA-289 | New line "Sign-in expires on {date}" in the list and in "Status", with "Sign in again". | HA-14 |
| SP-HA-290 | New usage line in the list and new row "Usage" in the editor. | HA-18 |
| SP-HA-291 | "Usage access" for Claude has no words about reset credits. | US-06 is Later |
| SP-HA-292 | "Launch arguments" for Claude has no placeholder. t3code shows "e.g. --chrome". | PS-10b is Later |
| SP-HA-293 | "Compact idle threads" has no option "Before the cache expires (beta)", and the two descriptions do not name the cache. The account description says "Harnesses > Advanced". | R3: beta is Later |
| SP-HA-294 | "Harness update checks" is on this page, in "Advanced". In t3code "Provider update checks" is on the page Maintenance. | The page Maintenance (ST-15) is Later; PS-07 is In |
| SP-HA-295 | "Advanced" has no row "Health check interval". | HA-13 |
| SP-HA-296 | The confirm of a delete, a reset and a sign-out is a dialog of the app. t3code uses a native confirm. | One look for each confirm in Cogwork |
| SP-HA-297 | The section "Models" has no intro text on the selected environment. | Remote is Out |
| SP-HA-298 | The step header of the dialog does not show in the sign-in step, and a done step shows no summary text. | The account exists at that step |
| SP-HA-299 | The page takes the full window and has no header bar. | SP-D8 |

## Left out

| Row of t3code | Answer (Defer / Reject) | Reason or feature ID |
| --- | --- | --- |
| Note "We do not recommend managing multiple … accounts" | Reject | D5, HA-01: many accounts are In |
| Field "Instance ID" and its four error texts | Reject | HA-02 |
| "Shadow home path" (Codex) | Reject | HA-07 |
| Row "Environment" in "Setup" (the device that runs the provider), "Enable {name}" | Reject | Remote is Out |
| Device tabs, "Device unavailable", "No connected devices", "Loading provider settings", "Limited permissions", managed policy locks, "Setup unavailable", "Update required" | Reject | Remote and multi-user are Out |
| Marker "Overridden for this project" and its popover | Reject | SP-D1 |
| Hidden email with "Click to reveal email" | Reject | SP-D12 |
| Section "Text generators" | Reject | MO-11b is Out |
| Row "Health check interval" | Reject | HA-13 |
| Text "Model preferences and custom models are saved on the selected environment…" | Reject | Remote is Out |
| Section "Usage providers" | Defer | US-07 |
| Other drivers (OpenCode, Antigravity, Muse Code, Pi, fx, Kiro, ACP Registry), "Show more", the driver badge, the row "Driver" for an unknown driver | Defer | R4, PS-08, PS-09 |
| "Connect a ChatGPT account instead", dialog "Add ChatGPT account", Codex managed runtime | Defer | PS-03b |
| "Continue authentication" (URL sign-in block), "Install managed runtime", "Remove downloaded runtime" | Defer | PS-08, R4 |
| Option "Before the cache expires (beta)" | Defer | R3 |
| Secret source menu on a variable and on the API key | Defer | SE-02, SE-03 |
| Restart notice in the row "Status" | Defer | No decision asks for it |
| Text "It will also be turned off." in the reset confirm | Defer | Not in the accepted prototype |
| "Fallback model", "Resume after usage limits", "Snooze until limits reset", "Runs use the fallback model" | On the page Threads | Not this part. The decisions are HA-22, HA-24, HA-28, HA-29 and HA-A2: the catalog of Threads must have them. |

Items that are In and that the prototype left out for cost are not in this table. They are in `settings-pages-catalog-harnesses-notes.md`.

## Accepted with the prototype

| ID | Question | Answer (what the prototype does) |
| --- | --- | --- |
| SP-Q400 | What is the title of the section that lists the accounts? | "Accounts". |
| SP-Q401 | What is the name of an account, and what is the default label of a new account? | "{Harness} · {label}", for example "Claude · Work". The default label is "Account {n}". |
| SP-Q402 | Can the Project file hold the switch of an account? | No. Only the machine and the Project value of the person hold it. |
| SP-Q403 | Is the Cursor account on or off by default? | On, as each account. |
| SP-Q404 | Which words for the folder field? | The t3code titles and descriptions: "CODEX_HOME path", "CLAUDE_CONFIG_DIR path". Note: the Claude description ("Keeps .claude.json and .claude separate") is not true for a folder that Cogwork makes (HA-07). |
| SP-Q405 | "Authenticated" or "Signed in" next to "Signed out"? | "Authenticated · {plan}" and "Authenticated as {email}" in the status; "Signed in as {email}" in the row "Account"; "Signed out". |
| SP-Q406 | Where does the expiry notice of HA-14 show, and which words? | "Sign-in expires on {date}" in the list and in the row "Status". "Sign in again" is in "Status" only, and it starts the same flow as "Change account". |
| SP-Q407 | Where does the usage state of HA-18 show, and which words? | The list shows only "No usage left…". The row "Usage" shows each state, one line for each group of models. |
| SP-Q408 | Does the usage state depend on "Usage access"? Does Cogwork keep that switch? | The switch stays. Off gives "Not known". |
| SP-Q409 | Where is "Harness update checks"? | In the section "Advanced" of this page, with the t3code description. The second part of the question is in "Still open". |
| SP-Q410 | What is the default of "Compact idle threads" for the machine? | "When you return". |
| SP-Q411 | Does a Claude account get a sign-in step in the dialog? | No. Claude closes after "Add account". Codex ("Sign in to Codex") and Cursor with no key go to the sign-in step. |
| SP-Q413 | Can a person change the id of an account after it is made? | No. A new label does not change the id. |
| SP-Q414 | Does a Cursor account show a version or an update of the SDK? | No. |
| SP-D15 | Which words does this page use for the two levels? | Set A: "Applying settings for", "All projects", "Reset to default", "Reset to inherited value", "Saved on this machine. Select All projects to change it.". |
| SP-D16 | How does this page show a problem in a Settings file? | A banner at the top of the page (SP-FR-144), and warning text at the row. The list row of an account has no place for that text: see SP-HA-322. |
| SP-492 (old row) | When do the source mark and the reset button of the switch show? | Gone: SP-D1 for the mark. The reset button shows only when the selected level has its own value. |

## Answered: the questions that were open

Each question of this table has an answer in [the answers to the open questions](./settings-pages-catalog-open-questions-answers.md) ([part 2](./settings-pages-catalog-open-questions-answers-2.md)). That answer has priority over the last column of the row.

| ID | Question | What the prototype shows |
| --- | --- | --- |
| SP-Q412 | Which sign-in methods does the select "Sign-in method" show for each Harness? | Claude: "Claude subscription", "Anthropic Console". These are made-up fixture text. Tickets 1747 and 1748 give the facts. |
| SP-Q409 (second part) | Does Cogwork fetch a model catalog, as the description of "Harness update checks" says? | The t3code description. No code shows an answer. |
| SP-HA-300 | Where does Cogwork keep the model choices of an account (hidden models, favourites, order, custom models): in the record or in settings keys? Can a Project change them? | They are on the account, for the machine. HA-04 does not list them in the record. |
| SP-HA-301 | Is an update a thing of one account or of one Harness? | Each account has its own version and update. Two accounts of one Harness share one CLI unless a binary path differs. |
| SP-HA-302 | What is the default of "Usage access" for a first account? | The fixture has it on for three accounts. A new account has it off. |
| SP-HA-303 | Where can a person read the id of an account, to write the settings key by hand (SET-06)? | Only the aria-label of the delete button has the id. |
