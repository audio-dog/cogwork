#### Sign-in (row "Account")

One row with the title "Account". [S] `PAS:180-181`. The row shows in the section "Setup" when the server reports `canAuthenticate`. [S] `PSP:1458-1470`.

Description of the row, by state:

| State                    | Exact words                                                                 | Source                |
| ------------------------ | --------------------------------------------------------------------------- | --------------------- |
| Signed in, with an email | "Signed in as {email}" (the email is hidden until a click)                  | `PAS:183-196`         |
| Signed in, no email      | "Signed in."                                                                | `PAS:99`              |
| Signed out               | "Sign in on {environment}."                                                 | `PAS:106`             |
| Starting                 | the server message, or "Starting sign-in…"                                  | `PAS:88`              |
| Waiting, browser         | "Finish signing in in your browser."                                        | `PAS:97`              |
| Waiting, terminal        | "Complete sign-in in the terminal below."                                   | `PAS:94`              |
| Waiting, credentials     | "Enter your credentials below."                                             | `PAS:96`              |
| Verifying                | "Checking your account…"                                                    | `PAS:92`              |
| No in-app sign-in        | "No in-app sign-in advertised. Follow the provider's docs to finish setup." | `PAS:103`             |
| Failed                   | The server message shows as a status line below the description.            | `PAS:107`, `:201-207` |

Controls of the row, by state:

| Control     | Exact words                                                                                       | Condition                                                   | Source        |
| ----------- | ------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- | ------------- |
| Select      | aria-label "Sign-in method"; first option "Provider default"; then the method names of the server | not active, and more than one method                        | `PAS:210-233` |
| Button      | "Sign in"                                                                                         | signed out                                                  | `PAS:334`     |
| Button      | "Retry sign-in"                                                                                   | the last flow failed or was cancelled                       | `PAS:331`     |
| Button      | "Change account"                                                                                  | signed in                                                   | `PAS:327`     |
| Button      | "Sign out"                                                                                        | signed in and the provider can sign out                     | `PAS:337-354` |
| Button      | "Cancel" (aria-label "Cancel sign-in")                                                            | a flow is active                                            | `PAS:292-305` |
| Button      | "Open browser"                                                                                    | the flow has a URL                                          | `PAS:234-243` |
| Icon button | aria-label and tooltip "Copy sign-in link"                                                        | the flow has a URL                                          | `PAS:244-278` |
| Button      | "Open docs"                                                                                       | no in-app sign-in, and the server gives a documentation URL | `PAS:282-291` |

- "Sign in" is disabled when the instance is off or the CLI is not installed. [S] `PAS:310`.
- Sign-out confirm: "Sign out of {provider} on {environment}? This stops running threads that share this sign-in. Thread history is kept." [S] `PAS:345`.

Content below the row, by interaction type:

| Type                 | Exact words                                                                                                     | Source                                       |
| -------------------- | --------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| Device code          | "Enter code {code} in your browser."                                                                            | `PAS:366-376`                                |
| Terminal             | A terminal of 16rem height, aria-label "Provider sign-in terminal". While it loads: "Loading sign-in terminal…" | `PAS:377-432`; `ProviderAuthTerminal.tsx:72` |
| Credentials          | One input for each field of the server, with the label of the server, then the button "Connect"                 | `PAS:504-545`                                |
| Paste, Claude        | Label "Paste the code", a password input, the button "Continue"                                                 | `PAS:459-483`                                |
| Paste, other drivers | Label "If the final localhost page does not load, paste its full URL here.", a URL input, the button "Continue" | `PAS:462-483`                                |

Error texts of the sign-in (red, below the row):

- "Provider sign-in failed. Try again." [S] `PAS:130`, `:134`
- "This sign-in link is not a web address, so it was not opened." [S] `PAS:154`
- "Could not open the sign-in page. Copy the link and open it in your browser." [S] `PAS:171`
- "Could not copy the sign-in link." [S] `PAS:267`
- "The provider sign-in terminal is no longer available." [S] `PAS:416`
- "Could not send input to the provider sign-in terminal." [S] `PAS:423`
- "Could not open the provider link." [S] `ProviderAuthTerminal.tsx:49`
- "Could not load the sign-in terminal. Cancel and retry sign-in." [S] `ProviderAuthTerminal.tsx:61`

Feature ID: PS-03. Answer: In. Proposal: Add. Cogwork change: HA-08. Cogwork starts the sign-in of the CLI itself, with the folder of the account. It does not read, store or send a credential. Cogwork change: HA-09. For Cursor, the two methods are a browser sign-in and a paste of the key. Cogwork change: HA-14. "Sign in again" is a new action, with the end date. Could not confirm which interaction type (browser, terminal, device code, paste) each of the three drivers uses. The server decides it.
