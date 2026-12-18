# Settings pages catalog: Harnesses

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

This file lists what the build must make and the prototype does not have. The words and short forms are in `settings-pages-catalog-harnesses.md`. "Survey" is the file set `settings-pages-prototype-survey-harnesses-tools-keybindings-providers-*.md`.

## The build must also make (not in the prototype)

### Checks, status and versions

| ID | What | Why it is not in the prototype | Source |
| --- | --- | --- | --- |
| SP-HA-217 | The check of HA-13 behind the refresh button and on its own schedule: at the start of the daemon, each 5 minutes, on a change of the account, on request, after a turn that ends with a sign-in error or a limit, and at a reset time. | No daemon. The text is fixed. | HA-13; `PSP` |
| SP-HA-218 | A busy state of the refresh button while a check runs, and a "Checked {time}" text that stays correct as time passes. | For cost. | `PSP` |
| SP-HA-219 | Status state "no report yet". t3code: "Checking provider status" / "Waiting for the server to report installation and authentication details.", yellow dot. The words need "account" for "provider". | No fixture. | `PST:63-69` |
| SP-HA-220 | Status states "Needs attention" / "The provider is installed, but the server could not fully verify it." (yellow), "Unavailable" / "The provider failed its startup checks." (red), and "Available" (ready, sign-in state not known). A message of the Harness has priority over the fixed detail. | No fixture. | `PST:100-126` |
| SP-HA-221 | Status state "Updating · {progress}" while an update runs (the progress is the message of the update, or "Starting update"). | The update is instant. | `PIC:909-913` |
| SP-HA-222 | Advisory kinds other than the update: "Limited support", "Unsupported version", "Known broken version" (detail "Use {version} for full support." or "Update for full support."), and "Reinstall needed" / "This installation is missing files it needs to start. Reinstall it to fix it.". The aria-label of the icon is "{title}, view details". | PS-14 is In. No fixture. | `PST:139-209`, `PIC:900` |
| SP-HA-223 | List detail for a version problem: "Incompatible", "Unsupported" or "Limited support", with the full message as a tooltip. | No fixture. | `PIC:1101-1108` |
| SP-HA-224 | The other texts of the advisory button: "Update now" (no version known), "Reinstall", and the busy text "Updating". Detail with no version: "Update available: install the latest provider version." (needs the Cogwork word). | No fixture. | `PIC:278-284`, `PST:200-204` |
| SP-HA-225 | The real update of a Harness CLI, for one account and for "Update all": progress, success, and a problem line with the message when the update fails or changes nothing. | The version changes at once. | `PIC:914-917`, `ProviderUpdatesAction.tsx` |
| SP-HA-226 | One rule for the version of two accounts of the same Harness. They use one CLI unless an account has its own binary path. In the prototype an update changes one account only. | Fixture data for each account. | HA-04, PS-07 |
| SP-HA-227 | A confirmation after "Copy update command": t3code toast "{name} update command copied" / "Run it in a terminal when you are ready to update.", and the error "Could not copy {name} update command". The same for "Copy sign-in link": error "Could not copy the sign-in link.". | The prototype has no toast. | `PIC:945-957`, `PAS:267` |
| SP-HA-228 | The effect of "Harness update checks": off stops the version checks, and no advisory and no "Update all" shows. | The switch has no effect. | PS-07, ST-14a |
| SP-HA-229 | The effect of "Compact idle threads", for the machine and for one Claude account. | No effect. | PS-10a |

### Install and sign-in

| ID | What | Why it is not in the prototype | Source |
| --- | --- | --- | --- |
| SP-HA-230 | The install row states: "Checking {name}.", "Downloading {n} MB.", "Downloading {n} MB of {total} MB." with a progress bar (aria-label "{name} download"), "Extracting {name}.", "{size} MB download.". | The install is instant. | `PSS:154-173`, `:250-259` |
| SP-HA-231 | The install buttons "Retry installation", "Update {name}", "Cancel installation", and the errors "Provider setup failed. Try again." and "Retry setup status" (Cogwork words needed). | For cost. | `PSS:187-197`, `:284-313`, `:356-367` |
| SP-HA-232 | Custom binary states: "The configured {name} binary is unavailable." and "The configured {name} binary has not been checked.". No install possible: "Automatic installation unavailable. Set a binary path or use another environment." (without the words on an environment). | The path is not checked. | `PSS:167-170`, `:234-236` |
| SP-HA-233 | The real sign-in: Cogwork starts the sign-in of the CLI with the folder of the account, and never reads or stores a credential (HA-08). "Open browser" opens the address, and the row waits for the CLI. | "Open browser" completes the sign-in. | HA-08; `PAS` |
| SP-HA-234 | Sign-in descriptions "Starting sign-in…" and "Checking your account…", and a failure message as a status line below the description. | No such state. | `PAS:88-107`, `:201-207` |
| SP-HA-235 | Sign-in error texts: "Provider sign-in failed. Try again." (Cogwork word needed), "This sign-in link is not a web address, so it was not opened.", "Could not open the sign-in page. Copy the link and open it in your browser.". | No failure state. | `PAS:130-171` |
| SP-HA-236 | The check of a pasted code or URL, and its failure. | Each text is accepted. | `PAS:459-483` |
| SP-HA-237 | The real list of sign-in methods for each Harness, and a start that uses the selected method. | Fixture text. Tickets 1747 and 1748 decide. | `PAS:210-233` |
| SP-HA-238 | The sign-in types that a Harness can need and the prototype does not show: a device code ("Enter code {code} in your browser."), a terminal, a credentials form; and "No in-app sign-in advertised…" with "Open docs". Build only those that the three Harnesses use. | The type for each Harness is not confirmed. | `PAS:366-545` |
| SP-HA-239 | The real sign-out: sign out the CLI in the folder of the account and stop the threads that share the sign-in. | Page state only. | `PAS:337-354` |
| SP-HA-240 | The Cursor key: write it to the Credential store, check it, give it to the SDK explicitly, and show a failure. **Conflict; the decision wins.** A pasted key has priority over a browser sign-in (HA-09): an account with both must use the key and show "Authenticated · API key". The prototype shows the browser sign-in in that case ("Authenticated · Cursor Pro", "Authenticated as {email}"). Do not copy the prototype here. See also SP-HA-321. | Nothing is stored. | HA-09 |
| SP-HA-241 | The Cursor browser sign-in, and its end date of 90 days from the SDK. | Fixture date. | HA-09, HA-14 |
| SP-HA-242 | In the sign-in step of the dialog: the install row when the CLI is missing; "Discovering sign-in methods…" with a disabled "Sign in" while the methods load. | No such state. | `ProviderWizardAuthenticationStep.tsx:42-115` |

### The expiry and the usage (HA-14 to HA-20)

| ID | What | Why it is not in the prototype | Source |
| --- | --- | --- | --- |
| SP-HA-243 | The end date from each Harness that reports one, and the 7 day rule on the real clock. | The date and "today" are fixed. | HA-14 |
| SP-HA-244 | **Conflict; the decision wins.** At the end date the account is signed out (HA-14): the status is "Signed out" with the yellow dot, the expiry line and "Sign in again" go, and the start button of the row "Account" is "Sign in". The prototype keeps "Authenticated" and the expiry line also after the date. Do not copy the prototype here. | No clock. | HA-14 |
| SP-HA-245 | The same expiry text with "Sign in again" in the model picker, and one notification when a Workflow that is on selects the account. | Not on this page. | HA-14 |
| SP-HA-246 | A way to open this page with one account selected (from "Sign in" of the entry in "Needs you", from the model picker, from a notification). t3code has the URL parameter `instanceId`. A search result for an account must also select it. | The selection is page state. | HA-15; `PSP:614-616` |
| SP-HA-247 | The usage read for each Harness (HA-16, HA-17), one state for each account and model, and "Not known" when a read fails. | Fixture data. Ticket 1748. | HA-16 to HA-18 |
| SP-HA-248 | The start and the end of "no usage left" (HA-19, HA-20): the line goes at the reset time, after a check that reads usage, or after a turn that completes. | Fixture data. | HA-19, HA-20 |
| SP-HA-249 | The names of the model groups ("All models", "Other models", a model family) from the real limit windows. | Fixture text. | HA-18 |
| SP-HA-250 | The effect of "Usage access": on starts the read, off stops it. A default for a first account (the fixture has it on; a new account has it off; t3code has it off). | Page state only. | US-02; `PIC:1466-1479` |

### The record, the list and the dialog

| ID | What | Why it is not in the prototype | Source |
| --- | --- | --- | --- |
| SP-HA-251 | The record in the Control store, and each secret in the Credential store (HA-04). A save failure shows a message: t3code toast "Could not update provider instance" (Cogwork words needed). | Page state only. | HA-04; `PSP:857-866` |
| SP-HA-252 | The switch of each account as the setting `harnesses.accounts.<id>.enabled`, also for an account that a person adds. | The frame has a fixed list of definitions. | SET-06 |
| SP-HA-253 | What a delete removes: the record, the secrets, the folder that Cogwork made (not a folder of the person), and each value of the switch on the machine and in each Project. | Page state only. | HA-04, HA-07 |
| SP-HA-254 | The results of a delete elsewhere (HA-11): a thread that selects the account shows a banner, and a Workflow that names it gets a Diagnostic. The same for the default model and the fallback model. | Not on this page. | HA-11 |
| SP-HA-255 | Live updates of the list when an agent adds or removes an account with the `harness-accounts` Tool. | No daemon. | HA-12 |
| SP-HA-256 | Editor state "This account is no longer available." when the selected account goes while the page is open. | The prototype selects the first row. | `PSP:1152-1153` |
| SP-HA-257 | Rules for the label: a maximum length, and what happens when two accounts of a Harness get the same name (also the empty label). | No check. | HA-01 |
| SP-HA-258 | A check of the id against the rules of a settings key, and a place where a person can read the id. Today the id shows only in an aria-label. | For cost. | HA-02, SET-06 |
| SP-HA-259 | Environment variables: a name that is not valid stops the save and shows why; a rule for two variables with the same name; a way to clear a plain value. | The prototype saves each name. | `PIC:136-143`, `:464-475` |
| SP-HA-260 | The colour popover with a saturation area, as t3code, and the Slider of `@cogwork/ui` for the hue. | For cost. | `ACP:62-166`; SP-D13 |
| SP-HA-261 | The options of a custom model in its editor: "Options shown in the composer", "Copy from…", "Custom option", the option rows and the choice rows. | For cost. MO-08 is In. | `CME:150-405` |
| SP-HA-262 | The model list from each Harness and each account, with a loading state. | Fixture models. | `PMS` |
| SP-HA-263 | The model choices in the model picker of the composer: hidden models do not show, favourites show first, the order is the order of this page, and the accent colour marks the account. | Not on this page. | MO-09, MO-12 |
| SP-HA-264 | A tooltip on a model name with the full slug. | For cost. | `PMS` |
| SP-HA-265 | Focus: the slug field gets focus when the add form opens; the first field gets focus on each step of the dialog; focus goes back to the opener when a dialog or a popover closes. | Not written, and not run. | — |
| SP-HA-266 | Dialog: a busy text on "Add account" and "Sign in to Codex" ("Adding..."), a success message (t3code toast "Provider instance added") and a failure message ("Could not add provider instance"), with Cogwork words. | The add is instant. | `APD:418-439` |
| SP-HA-267 | Dialog: a check before a later step opens, for each field that has a rule. In the prototype each step opens with no check. | For cost. | `AddProviderInstanceDialog.logic.ts:98-106` |
| SP-HA-268 | Dialog: for a second account of Claude or Codex, the folder that Cogwork makes, with only the sign-in and links to the first folder (HA-07). | No daemon. Ticket 1747. | HA-07 |
| SP-HA-269 | A shared step header part for the dialog. The prototype has hand-made buttons. | `@cogwork/ui` has no such part. | Review 1, "Not corrected" |
| SP-HA-270 | In the one-column layout, a way to see the editor after a selection (the editor is below the list). | Not written. | — |
