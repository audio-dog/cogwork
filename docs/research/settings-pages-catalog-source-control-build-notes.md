# Settings pages catalog: Source control & issues, build notes

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

Part of [Source control & issues](./settings-pages-catalog-source-control.md). The item rows SP-SC-1 to SP-SC-75 are in that file and its three other parts. An audit added rows to each table of this file: they are in [Audit additions](./settings-pages-catalog-source-control-audit-additions.md) (SP-SC-117 and up).

A t3code path starts at `.repos/t3code/apps/web/src/components/`. "Survey" is `settings-pages-prototype-survey-projects-page-3-source-control-issues-settings-source-contr.md`.

## The build must also make (not in the prototype)

| ID | What | Why it is not in the prototype | Source |
| --- | --- | --- | --- |
| SP-SC-76 | The real effect of "Automatically pull": the daemon pulls the default branch of a checkout that has no local changes and no local commits, for the machine value and for each Project value. | The prototype keeps only the value. | `settings/ProjectDefaultsSettings.tsx`; GI-13 |
| SP-SC-77 | The real effect of "Git fetch interval": a background fetch timer that uses the new value with no restart, and stops when the value is off. | The prototype keeps only the value. | `settings/BackgroundActivitySettings.tsx`; GI-25 |
| SP-SC-78 | A working "Rescan" (SP-SC-13): it scans Git and `gh` again and updates the rows. A busy state while the scan runs (the button does not react, and it shows that it works). | The button has no action. The prototype has no scan. | `settings/SourceControlSettings.tsx` |
| SP-SC-79 | The first-scan loading state of "Version Control" and "Source control providers": skeleton rows until the scan ends. | No load step. | `settings/SourceControlSettings.tsx`; survey ("While the first scan runs: skeleton rows") |
| SP-SC-80 | The empty state when the scan finds nothing, and the error state when the scan fails. t3code: title "Nothing detected yet" or "Could not scan the server environment", text "Install Git on the server, add optional hosting integrations or credentials your workspace needs, then rescan.", button "Scan". The words "the server" need Cogwork words ("this machine"). | No load step and no fixture. | `settings/SourceControlSettings.tsx` |
| SP-SC-81 | The states of the row "Git" other than "Available": "Available. ${installHint}" and "Not available on this server: ${installHint}", with a dot that is not green and the switch off. The words "on this server" need Cogwork words. | One fixture state. | `settings/SourceControlSettings.tsx:159-266` |
| SP-SC-82 | The states of the row "GitHub" with no fixture: `gh` is not installed (no version, no accounts block); "GitHub is not authenticated on this server. Sign in or configure the gh tool on the server host to enable change request features."; "Could not verify GitHub. ${detail}"; "Available". The words "server" and "change request" need Cogwork words. | One fixture: `gh` is installed with three logins. | `settings/SourceControlSettings.tsx:268-377` |
| SP-SC-83 | The accounts block with no login: "Sign in with `${loginCommand}` on the server host, then rescan to choose accounts here." (for GitHub the command is `gh auth login`; the words "on the server host" need Cogwork words) The block is hidden when `gh` is not available. | No fixture. | `settings/SourceControlAccountSettings.tsx` |
| SP-SC-84 | The four notes of the accounts block: "The chosen login is no longer signed in, so the active gh login is used." with the button "Use active login"; "${account} can't be used: ${error}"; "${account} can't be used: gh reports this login as invalid."; "GH_TOKEN is set on the server, so it overrides the account chosen here until it is unset." | No fixture. The rows are In (SC-01a). | `settings/SourceControlAccountSettings.tsx` |
| SP-SC-85 | A real token save: the token goes to the Credential store for the host; a check that the host is a valid host name; a busy state on "Save" and "Remove"; an error text when the save or the remove fails; the status line and the placeholder come from the store after a restart. | The prototype keeps only the host name in page state. | `settings/SourceControlTokenSettings.tsx`, `settings/SecretInput.tsx`; GC-70, SE-05 |
| SP-SC-86 | A stored value for the switch "Offer when adding or publishing a project" (SP-SC-22), and its effect on the dialogs that add or publish a Project. | Page state with no effect. | `settings/SourceControlSettings.tsx`; t3code key `offeredSourceControlProviders` |
| SP-SC-87 | Stored values for each host: on or off (SP-SC-36) and the picked login (SP-SC-37). The values are for the machine. They change the credential that Cogwork uses (GC-70). | Page state, lost when the page closes. | `settings/SourceControlAccountSettings.tsx`; GC-70 |
| SP-SC-88 | A real Linear connect: the key goes to the Credential store, Cogwork checks it with Linear, and the row shows the account and the workspace that Linear gives. A busy state while the check runs. An error line in red below the key row when the connect fails for a cause other than a rejected key (t3code: "The request failed."). | Fixture states; the text `rejected` fakes a rejected key. | `settings/IssueTrackerSettings.tsx:239-291` |
| SP-SC-89 | The loading state of "Issue trackers", and the load error row: title "Could not load issue trackers", the error text, button "Retry". | No load step. | `settings/IssueTrackerSettings.tsx:74-88` |
| SP-SC-90 | A real disconnect: remove the key from the Credential store. The build must decide what happens to the bindings of the Projects (the prototype keeps them in memory). | Page state. | `settings/IssueTrackerSettings.tsx` |
| SP-SC-91 | Stored bindings of a Project to Linear teams (SP-SC-58), the real list of teams, a loading state for the list, and a state for a workspace with no team. | Fixture teams; page state. | `settings/IssueTrackerSettings.tsx:372-420`; IS-06 |
| SP-SC-92 | The state of the "Projects" part when the app has no Project. The prototype then shows the row "Projects" with no row below it. | The fixture always has three Projects. | Cogwork |
| SP-SC-93 | A search result that goes to the row "Linear" and opens its details, as the result "GitHub" does. Today the result "Issue trackers" goes to the section heading only. | The Linear row has no search id. | Cogwork (`source-control-row.tsx`, `source-control-data.ts`) |
| SP-SC-94 | The real effect of the writing settings: the style, the custom instructions, the pull request template and the writer model change the text that a model writes, for the Project of the thread. | The prototype keeps only the values. | `settings/SourceControlWritingSettings.tsx`; MO-11a, SC-02 |
| SP-SC-95 | A way to remove the custom instructions at a level. Today a person can only make the text empty, and an empty text for a Project replaces the machine text with nothing. The build must decide: a reset for the text area, or the reset of the row removes the two keys. Also a maximum length for the text. | The frame gives one reset to one row. | Cogwork (`source-control.tsx`) |
| SP-SC-96 | Real models in the writer model picker (from the Harness accounts), the state with no model ("No text generation providers available." in t3code), and the state when the saved model no longer exists. | Fixture models. | `settings/SourceControlWritingSettings.tsx:531-645`; the model picker (SP-MP) |
| SP-SC-97 | An error toast when a value does not save. t3code: "Writer model not saved", "Source control writer model not saved". | The prototype has no save step that can fail. | `settings/SourceControlWritingSettings.tsx` |
| SP-SC-98 | A number control whose unit text is right for each unit. The shared control prints "day" for the value 1 with any unit. "Git fetch interval" does not show it, because its minimum is 5. | A shortcut in the shared control. | Cogwork (`settings-prototype-row.tsx`) |
| SP-SC-99 | The links "Create a token" and "Create one" must open in the browser of the system through the desktop shell. | The prototype uses a plain link with a new window. | Cogwork (`source-control-row.tsx`) |
| SP-SC-100 | The values that this page shows must update when a file or a credential changes outside the page (the daemon watches the Settings files: ADR 0062). | Page state. | ADR 0062 |

## Different from t3code, on purpose

| ID | What | Reason |
| --- | --- | --- |
| SP-SC-101 | "Git fetch interval" is a row of "Repositories". In t3code it is in the dialog "Background Activity" on the page Maintenance. | Cogwork has no Maintenance page. The row is near "Automatically pull", which also keeps the remote state current. |
| SP-SC-102 | "Git fetch interval" has a number field and a switch, with a minimum of 5. t3code has a stepper where 0 is off. | The frame has one number control. Off is the value `null`. |
| SP-SC-103 | "Automatically pull" has one description. t3code has a machine text ("… Projects can override it.") and a Project text. | The frame gives one description to a setting. No mark shows the source (SP-D1). |
| SP-SC-104 | "Repositories" has two rows. t3code has "Remove agent credits when merging" and "Default merge method" there. | SC-15 and SC-22 are out. |
| SP-SC-105 | No account name is hidden. No eye button, no blur, no "Account 1". | SP-D12. |
| SP-SC-106 | The sections "Version Control", "Source control providers" and "Issue trackers" stay active when a Project is selected. A machine-only setting row goes read-only (SP-SC-10). | These sections hold credentials and scan results, not settings. t3code shows them the same way. |
| SP-SC-107 | The section title is "Version Control" with no suffix for an environment. The rescan button has the aria label "Rescan Git and hosting integrations" (t3code: "Rescan server environment"). | Cogwork has one machine. |
| SP-SC-108 | "Stored on the server." is "Stored in the Credential store." "the server uses" is "Cogwork uses". | SE-05. Cogwork has one machine. |
| SP-SC-109 | The summary of the GitHub row says "Authenticated as ${account}". The survey of t3code has "Signed in as ${account}". "Signed in as" stays in the accounts block (SP-SC-35). | The prototype uses the words of the t3code source of the row. |
| SP-SC-110 | The writer model control is the model picker of the chat composer, with no effort control. t3code has its own model picker and a traits picker. | SP-D6. |
| SP-SC-111 | The writer model text is "… and branch names. When disabled, use the text generation model." t3code: "… branch or bookmark names. … the text generation model configured for this environment." | "bookmark" is a Jujutsu word. Cogwork has one machine. |
| SP-SC-112 | The custom instructions are a second setting with no row and no reset button. | The frame gives one setting to one row (see SP-SC-95). |
| SP-SC-113 | The GitHub details have no "Sign in with GitHub" block and no divider "Or use your own credentials". | SC-17 is Later. |
| SP-SC-114 | "Issue trackers" has no row "Another account" and no row for extra fields of a tracker. | Linear has one key and no extra field. No feature has many accounts for one tracker. |

## Left out

| Row of t3code | Answer (Defer / Reject) | Reason or feature ID |
| --- | --- | --- |
| Remove agent credits when merging | Reject | SC-15 |
| Default merge method | Reject | SC-22 |
| Jujutsu row with the badge "Coming Soon" | Defer | No feature has a second version control system. |
| Rows of hosts other than GitHub (GitLab, Bitbucket, Azure DevOps, Forgejo and more) | Defer | SC-01b |
| Sign in with the GitHub app, and the divider "Or use your own credentials" | Defer | SC-17 |
| The eye button of the accounts block, the hidden account names, "Account ${number}" | Reject | SP-D12 |
| Jira tracker | Defer | IS-05 |
| "Another account" ("Add account") | Defer | No feature has many accounts for one tracker. |
| Extra field rows of a tracker | Defer | IS-05. Linear has none. |
| Review guides (beta), Review guide model, Review guide instructions | Reject | SC-07 |
| The traits picker of the writer model | Reject | SP-D6: the model picker of the chat composer, with no effort control on this row. |
| "No environment" states: "Connect an environment to inspect its version control tools…", "Connect an environment to choose its source control writer model." | Reject | Remote is out of scope. |
| The row "Background activity" (Balanced, Performance, Battery saver, Advanced) and the other rows of its dialog | Defer | No feature row. Only "Git fetch interval" serves an In feature (GI-25). |

## Accepted with the prototype

| ID | Question | Answer (what the prototype does) |
| --- | --- | --- |
| SP-Q300 | Does "Git fetch interval" stay in "Repositories"? | Yes. It is the second row of "Repositories". |
| SP-Q301 | What are the minimum and the off value of "Git fetch interval"? | Minimum 5 seconds, maximum 3600. A switch turns it off (`null`). A turn on gives 30. |
| SP-Q302 | Does the GitHub row keep the switch "Offer when adding or publishing a project"? | Yes. The switch shows, on by default. SP-SC-86 makes it real. |
| SP-Q303 | Is the summary word "Authenticated as" or "Signed in as"? | "Authenticated as" in the summary of the row. "Signed in as" in the accounts block for a host with one login. |
| SP-Q304 | Is "Stored in the Credential store." the right text for a saved key? | Yes. The Linear key row uses it. |
| SP-Q305 | Does GitHub Issues need a row in "Issue trackers"? | No row. Linear is the only row. |
| SP-Q306 | Do the custom writing instructions need a source mark and a reset of their own? | The source mark is gone: SP-D1. They have no reset of their own. SP-SC-95 is what the build must still decide for the removal. |

## Answered: the questions that were open

Each question of this table has an answer in [the answers to the open questions](./settings-pages-catalog-open-questions-answers.md) ([part 2](./settings-pages-catalog-open-questions-answers-2.md)). That answer has priority over the last column of the row.

| ID | Question | What the prototype shows |
| --- | --- | --- |
| SP-SC-115 | Can the Project file hold the settings of this page (`sourceControl.autoPull`, the writing style, the instructions, the template switch, the writer model)? | The code lets the Project file hold each setting that a Project can override, unless the definition says no. No definition of this page says no. PF-05 lists the fields of the Project file of the first build: the default mode, the submodule mode, the sparse pattern file, the ignore of a Repository, the icon path, the actions, and the two custom worktree commands. No key of this page is in that list, so the scope "Project file" of these rows has no decision. PF-05 also says that a later setting needs only a change of the Scopes of its definition. In t3code the file `t3.json` holds only two settings: the submodule mode and the default mode of a new thread. |
| SP-SC-116 | Where does Cogwork keep the switch of SP-SC-22, the on or off value of a host and the picked login: in the Settings file as settings, or with the credentials? | Page state only. ADR 0062 says that a secret is not a setting. It does not name these three values. |
