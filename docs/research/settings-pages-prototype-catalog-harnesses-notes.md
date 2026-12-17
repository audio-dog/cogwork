# Catalog of the Settings pages prototype: Harnesses (differences, rows left out, open questions)

First pass. The maintainer did not review these rows. Prototype: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

The item tables (SP-400 to SP-487) are in `settings-pages-prototype-catalog-harnesses.md`.

## Different from t3code, on purpose

| ID | What | Reason |
|---|---|---|
| SP-488 | The word is "account": "Add account", "Refresh account status", "Delete account {id}". t3code says "provider" and "instance". | HA-01 |
| SP-489 | The section title is "Accounts". t3code says "Providers". | HA-01; the page is "Harnesses" |
| SP-490 | The Cursor Harness has the label "Cursor". The vendored t3code says "Grok Build". | A difference of the vendored copy |
| SP-491 | Only the on and off switch of an account is a setting. The label, the colour, the folder, the binary path, the launch arguments and the variables are a record with local state. | SET-06, SET-07, HA-04 |
| SP-492 | The source mark and the reset button of the switch follow the prototype frame: the mark shows always when a Project is selected. In t3code they show only when the Project has its own value. | One behaviour for each setting row of the prototype |
| SP-493 | The Project file cannot hold the switch of an account. | An account id belongs to one machine. This is a guess, see SP-Q402 |
| SP-494 | The name of an account is "{Harness} · {label}", for example "Claude · Work". t3code shows the label only. | The example in HA-01 |
| SP-495 | The dialog has no field "Instance ID". The id comes from the Harness and the label, for example `claude-work`. | The brief of the ticket; HA-02 |
| SP-496 | A new account gets the default label "Account 2". t3code uses the name of the driver. | The name of the driver gives "Claude · Claude" |
| SP-497 | The status words are "Signed out" and "Not installed". t3code says "Not authenticated" and "Not found". | HA-15 |
| SP-498 | "Provider default" is "Harness default". "Sign in on {environment}." is "Sign in.". The dialog description is "Add an account of a Harness.". | Cogwork has one machine; "provider" is not a Cogwork word |
| SP-499 | The Cursor switch is on by default. In t3code it is off. | The fixture must show "Signed out", not "Disabled" |
| SP-800 | The Cursor key is its own field of the account. It is not the variable `CURSOR_API_KEY`. The row "Cursor account" has new words. | HA-09 |
| SP-801 | A Cursor account has no version, no row "Runtime" and no update. | Cogwork uses the Cursor SDK, not a CLI |
| SP-802 | For Cursor, the step "Config" of the dialog is the API key, and "Add account" with no key goes to the sign-in step. | HA-09 |
| SP-803 | The dialog does not ask for a folder. A second account shows the folder of Cogwork as the placeholder (`~/.cogwork/harness-accounts/{id}`). | HA-07 |
| SP-804 | "Usage access" for Claude has no words about reset credits. | US-06 is Later |
| SP-805 | "Launch arguments" for Claude has no placeholder. t3code shows "e.g. --chrome". | PS-10b is Later |
| SP-806 | "Compact idle threads" has no option "Before the cache expires (beta)", and the description does not name the cache. | R3: beta is Later |
| SP-807 | The row "Provider update checks" is "Harness update checks", and it is on this page in the section "Advanced". In t3code it is on the page Maintenance. | The page Maintenance (ST-15) is Later; PS-07 is In |
| SP-808 | The confirm of a delete, a reset and a sign-out is a dialog of the app. t3code uses a native confirm. | The prototype has no native confirm |
| SP-809 | The colour popover has a hue slider and a hex field. It has no saturation area. | Cost of a throwaway prototype |
| SP-810 | The editor of a custom model has only "Display name". It has no options. | Cost of a throwaway prototype |
| SP-811 | The step header of the dialog does not show on the sign-in step. | The account exists at that step, so the steps cannot change it |
| SP-812 | An account that a person adds in the prototype has a switch with local state: no source mark and no value for a Project. | The frame has a fixed list of setting definitions. Not a product decision |

## Left out

| Row of t3code | Proposal (Defer/Reject) | Reason or feature ID |
|---|---|---|
| Note "We do not recommend managing multiple … accounts" | Reject | D5, HA-01: many accounts are In |
| Field "Instance ID" | Reject | HA-02: the id comes from the label |
| "Shadow home path" (Codex) | Reject | HA-07: Cogwork makes the folder |
| Row "Environment" (the device that runs the provider) | Reject | Remote is Out |
| Device tabs, "Device unavailable", "No connected devices", "Limited permissions", managed policy locks | Reject | Remote and multi-user are Out |
| Section "Text generators" | Reject | MO-11b is Out |
| Row "Health check interval" | Reject | HA-13: the interval has no setting |
| Section "Usage providers" | Defer | US-07 |
| Other drivers (OpenCode, Antigravity, Muse Code, Pi, fx, Kiro, ACP Registry), "Show more" | Defer | R4, PS-08, PS-09 |
| "Connect a ChatGPT account instead", dialog "Add ChatGPT account", Codex managed runtime | Defer | PS-03b |
| "Continue authentication" (URL sign-in block) | Defer | PS-08 |
| Option "Before the cache expires (beta)" | Defer | R3 |
| Secret source menu on a variable and on the API key | Defer | SE-02, SE-03 |
| Options of a custom model ("Options shown in the composer", "Copy from…", "Custom option") | Defer | MO-08 is In; left out for cost only |
| Sign-in types: device code, terminal, credentials; "Open docs"; "Discovering sign-in methods…" | Defer | The type for each Harness is not confirmed (tickets 1747, 1748) |
| Sign-in error texts | Defer | The prototype has no failure state |
| Install states: download progress, "Retry installation", "Update {name}", "Cancel installation", setup errors | Defer | PS-03 is In; left out for cost only |
| Advisories "Limited support", "Unsupported version", "Known broken version", "Reinstall needed" | Defer | PS-14 is In; the fixture has no such state |
| Status lines "Checking provider status", "Needs attention", "Unavailable", "Available", "Updating · {progress}" | Defer | PS-01 is In; the fixture has no such state |
| Toasts (update failed, save failed, account added, command copied) | Defer | The prototype has no toast |
| Text "Model preferences and custom models are saved on the selected environment…" | Reject | Remote is Out |
| Tooltip of a model name with the slug | Defer | Cost only |
| Text "It will also be turned off." in the reset confirm | Defer | Cost only |
| "Fallback model", "Resume after usage limits", "Snooze until limits reset", "Runs use the fallback model" | (on the page Threads) | Built by the Threads page, not here |

## Open, for the maintainer

| ID | Question | What the prototype does |
|---|---|---|
| SP-Q400 | What is the title of the section that lists the accounts? | "Accounts" |
| SP-Q401 | What is the name of an account in the list and in the picker: "{Harness} · {label}" or the label only? What is the default label of a new account? | "Claude · Work"; the default is "Account 2" |
| SP-Q402 | Can the Project file hold the switch of an account? An account id belongs to one machine. | No: only the machine and the Project value of the person |
| SP-Q403 | Is the Cursor account on or off by default? t3code has it off. | On |
| SP-Q404 | Which words for the folder field? t3code uses "CODEX_HOME path" and "CLAUDE_CONFIG_DIR path". The description of Claude ("Keeps .claude.json and .claude separate") is not true for a folder that Cogwork makes (HA-07). | The t3code titles and descriptions |
| SP-Q405 | Is "Authenticated" correct next to "Signed out" (HA-15)? Or is the word "Signed in"? | "Authenticated · {plan}" and "Signed out" |
| SP-Q406 | Where does the expiry notice of HA-14 show, and which words? Is "Sign in again" the same flow as "Change account"? | A line "Sign-in expires on {date}" in the list and in the row "Status"; the button starts the same flow |
| SP-Q407 | Where does the usage state of HA-18 show, and which words? Does "Has usage" show, or only "No usage left until {time}"? How does a state for one model show? | The list shows only "No usage left…"; the editor row "Usage" shows each state, one line for each group of models |
| SP-Q408 | Does the usage state depend on "Usage access"? HA-16 reads the limits through the interface of the Harness. Does Cogwork keep the switch "Usage access"? | The switch is kept; off gives "Not known" |
| SP-Q409 | Where is "Harness update checks"? Does Cogwork fetch a model catalog, as the description says? | Section "Advanced" of this page, with the t3code description |
| SP-Q410 | What is the default of "Compact idle threads" for the machine? | "When you return" |
| SP-Q411 | Does a Claude account get a sign-in step in the dialog "Add account"? In t3code only Codex has "Sign in to Codex". | Claude closes after "Add account"; Codex and Cursor (with no key) go to the sign-in step |
| SP-Q412 | Which sign-in methods does the select "Sign-in method" show for each Harness? | Claude: "Claude subscription", "Anthropic Console" (made up); Codex and Cursor: no select |
| SP-Q413 | Can a person change the id of an account after it is made? The id is in a settings key (SET-06). | No: a new label does not change the id |
| SP-Q414 | Does a Cursor account show a version or an update of the SDK? | No |
