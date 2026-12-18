## Page 3: Source control & issues (`/settings/source-control`)

Panel: `SourceControlSettingsPanel`, `S/SourceControlSettings.tsx:457-658`. Order: "Repositories", "Version Control", "Source control providers", "Issue trackers", "Commits & pull requests".

### Section "Repositories"

Component: `ProjectDefaultsSettings category="source-control"` (`S/SourceControlSettings.tsx:581`).

| Row title | Description | Control | t3code setting key | Project can override | Feature ID | Answer | Proposal | Source |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Automatically pull | Machine: "Keeps the default branch current when the checkout has no local changes or commits. Projects can override it." Project: "Keeps this project's default branch current when the checkout has no local changes or commits." | Switch. Default: off. Reset tooltip: "Reset automatic pull to off". | `defaultAutoPull` | yes | GI-13 | In | Add | `S/ProjectDefaultsSettings.tsx:442-470`, `K/settings.ts:1513` |
| Remove agent credits when merging | Remove recognized agent credit lines from merge and squash messages on hosts that support it, keeping human co-authors. Includes auto-merge. Excludes merge queues, stack merges, and existing commits. | Switch. Default: off. Reset tooltip: "Keep agent credits". | `removeAgentCreditsOnMerge` | yes | SC-15 | Out (map) | Reject | `S/ProjectDefaultsSettings.tsx:471-496`, `K/settings.ts:1671` |
| Default merge method | Machine: "Pull requests start with this method. Last selected reuses whatever you chose most recently on this device." Project: "Pull requests in this project start with this method." | Select: "Last selected", "Merge", "Squash and merge", "Rebase and merge". Default: Last selected (null). Reset tooltip: "Reset to last selected". | `pullRequestMergeMethod` | yes | SC-22 | Out (map) | Reject | `S/ProjectDefaultsSettings.tsx:497-550`, `C/pullRequest/pullRequestDetail.logic.ts:62-67`, `K/settings.ts:1684` |

### Section "Version Control" (search id `source-control`)

| Row title | Description | Control | t3code setting key | Project can override | Feature ID | Answer | Proposal | Source |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| (one for each version control system) `${item.label}`, with a status dot; Git has its icon | A summary line: "Available", "Available. ${installHint}", "Not available on this server: ${installHint}", or "Support for ${label} is coming soon." | A switch that is always off for input (aria label "${{ label }} availability"). A chevron button opens the details (aria label "Toggle ${{ label }} details"). | none (found by a scan) | no | GI-05, GI-06 | In | Add | `S/SourceControlSettings.tsx:159-266`, `:268-377`, `:600-611` |
| (the same row for Jujutsu) with a badge "Coming Soon" | Support for ${label} is coming soon. | none | none | no | none | none | Defer. No feature row has a second version control system. | `S/SourceControlSettings.tsx:64-67`, `:312-316` |

- The section title is "Version Control" plus a suffix for the environment (`environmentSuffix`).
- Header action: an icon button (aria label "Rescan server environment", tooltip "Rescan Git and hosting integrations").
- When no environment is connected: section "Server environment", text "Connect an environment to inspect its version control tools and hosting integrations."
- When the scan finds nothing: section "Server environment", an empty state with the title "Nothing detected yet" (or "Could not scan the server environment"), the text "Install Git on the server, add optional hosting integrations or credentials your workspace needs, then rescan.", and a button "Scan".
- While the first scan runs: skeleton rows.

### Section "Source control providers"

| Row title | Description | Control | t3code setting key | Project can override | Feature ID | Answer | Proposal | Source |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| (one for each host) `${item.label}`, with a status dot and a badge when not authenticated | A summary line: "Authenticated", "Signed in as ${account}" (the account is hidden until a click), "Every ${label} host is turned off.", "${label} is not authenticated on this server. Sign in or configure the ${executable} tool on the server host to enable change request features.", "Could not verify ${label}. ${detail}", "Available". | Switch with the tooltip "Offer when adding or publishing a project" (aria label "Offer ${{ label }} when adding or publishing a project"). A chevron button opens the details. | `offeredSourceControlProviders` (a record, host kind to boolean). Default: `{}`. | no | SC-01a for GitHub. SC-01b for each other host. | In for GitHub. Later for the others. | Add for GitHub. Defer for the others. | `S/SourceControlSettings.tsx:268-377`, `:612-640`, `K/settings.ts:1697` |
| (in the details of GitHub) sign in with the GitHub app | Not signed in: "A far higher GitHub API rate limit than a personal token or gh login." Waiting: "Approve the app on GitHub to finish signing in." Signed in: "Signed in as ${account}". | Button "Sign in with GitHub" (or "Try again"). While waiting: the code, "Copy code", "Copy code & open GitHub", "Cancel", and "Waiting for approval · code expires at ${time}". Signed in: "Sign out", and the links "Install on an organization", "Manage on GitHub". | none (a credential) | no | SC-17 | Later | Defer | `S/SourceControlAppSignInSettings.tsx:172-279` |
| (in the details) the token of the host | A token saved here is used before `${tokenEnvVar}` and the `${cliName}` login, so ${label} works without the ${cliLabel}. Give it ${tokenAccess}. For GitHub, `tokenAccess` is "read and write access to pull requests and contents". Link: "Create a token". | Input "Host", secret input "Token", buttons "Save" and "Remove". Status: "No token saved; the server uses ${{ envVar }} or the ${{ cliName }} login." or "Saved for ${{ hosts }}." | host credential settings of the host kind (read by `readHostCredentialSettings`) | no | SC-01a | In | Add | `S/SourceControlTokenSettings.tsx:36-178` |
| (in the details) the accounts of the CLI | Choose which `${cliName}` login each ${label} host uses, or turn a host off. With no login: "Sign in with `${loginCommand}` on the server host, then rescan to choose accounts here." | For each host: a switch (aria label "Use ${{ label }} on ${{ host }}"), and a select "Account" with "Active ${cliName} account (${account})" and one item for each login ("Account ${{ number }}" while hidden). With one login only: "Signed in as ${account}". An eye button reveals or hides the accounts. | host credential settings of the host kind | no | SC-01a | In | Add | `S/SourceControlAccountSettings.tsx:100-300` |

- Between the app sign-in and the token: a divider with the text "Or use your own credentials" (`S/SourceControlSettings.tsx:519-525`).
- The accounts block shows only when the host is available.
- Notes in the accounts block: "The chosen login is no longer signed in, so the active ${cliName} login is used." with a button "Use active login". "${account} can't be used: ${error}". "${account} can't be used: ${cliName} reports this login as invalid." "${environmentVariable} is set on the server, so it overrides the account chosen here until it is unset."
- The host packages in t3code (read as folder names in `packages/`): GitHub, GitLab, Bitbucket, Azure DevOps, Forgejo, GitCafe, and two more (`source-control-cursor-origin`, `source-control-tanstack-source`).
- Cogwork change: GC-70. The GitHub credential is for the machine. The order is: a token that the person saved in Settings, then a token in the environment of the daemon, then the token of `gh` for the account that the person picked in Settings, or for the active account. This is the order of the token row and the accounts row of t3code. A Project selects no GitHub Connection.
- Cogwork change: GC-70. Cogwork and the shell of the agent can be different accounts, and Cogwork shows no warning.
- Cogwork change: A3. New, clone and publish a Project work with GitHub only. The "Offer when adding or publishing a project" switch has one host, so it has little use in the first build.

### Section "Issue trackers"

Component: `IssueTrackerSettings`, `S/IssueTrackerSettings.tsx:54-518`. The section does not show when the server has no tracker.

| Row title | Description | Control | t3code setting key | Project can override | Feature ID | Answer | Proposal | Source |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| (one for each tracker and each added account) `${tracker.displayName}`, with a status dot, the workspace name, and a badge "Credential rejected" when the credential fails | A summary line from `issueTrackerSummary`. | A chevron button opens the details (aria label "Toggle ${{ tracker }} details"). | none (a credential on the server) | no | IS-04 for Linear. IS-05 for Jira. | In for Linear. Later for Jira. | Add for Linear. Defer for Jira. | `S/IssueTrackerSettings.tsx:114-316` |
| (in the details) one row for each extra field of the tracker: `${field.label}` | none | Text input with the placeholder of the field. | none (a credential) | no | IS-04, IS-05 | In for Linear | Add for Linear | `S/IssueTrackerSettings.tsx:424-454` |
| (in the details) `${tracker.credential.label}` | "Stored on the server." and a link "Create one" when the tracker has a help URL. An error line in red when the connect fails. | Secret input. A destructive icon button (aria label "Disconnect ${{ tracker }}") when connected. | none (a credential) | no | IS-04, IS-05 | In for Linear | Add for Linear | `S/IssueTrackerSettings.tsx:239-291` |
| Projects | Pick one or more ${{ tracker }} ${{ scope }}s for each project. Their issues list beside the repository's own, and agents file new issues in the first one unless asked for another. | none | none | no | IS-04, IS-06 | In | Add | `S/IssueTrackerSettings.tsx:363-366` |
| (one for each Project) `${project.title}` | none | Select with many values: the scopes of the tracker. Empty value: "Not bound". | none (a binding of the Project to tracker scopes) | not a setting | IS-04, IS-06 | In | Add | `S/IssueTrackerSettings.tsx:372-420` |
| Another account | Connect a second ${{ tracker }} workspace or user. | Button "Add account". It opens the field rows and a secret row with the text "For the new ${{ tracker }} account." | none (a credential) | no | none | none | Defer. No feature row has many accounts for one tracker. | `S/IssueTrackerSettings.tsx:456-518` |
| Could not load issue trackers | The error text. | Button "Retry". | none | no | IS-04 | In | Add | `S/IssueTrackerSettings.tsx:74-88` |

- "Projects" and the Project rows show only when the tracker is connected and its account is good.
- "Another account" shows only when the server has the capability `issueTrackerAccounts` and the first account is connected.
- Validation texts: "Enter the ${{ field }} first.", "The request failed."
- The trackers of t3code (read as folder names in `packages/`): Linear and Jira.
- Cogwork change: A6. In a Project with many Repositories, the issue tracker stays on the Project. The code host comes from each Repository.
- Cogwork change: SE-05. A key goes to the Credential store. The text "Stored on the server." changes.

### Section "Commits & pull requests" (id `source-control-text-generation`)

Component: `SourceControlWritingSettingsSection`, `S/SourceControlWritingSettings.tsx:71-650`.

| Row title | Description | Control | t3code setting key | Project can override | Feature ID | Answer | Proposal | Source |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Commit and pull request writing | The description follows the value. Repository conventions: "Commit messages and pull request titles and descriptions match each project's history." Conventional Commits: "Conventional Commit prefixes, with short pull request titles and descriptions." Custom instructions: "Your instructions shape commit messages and pull request titles and descriptions." | Select: "Repository conventions", "Conventional Commits", "Custom instructions". Default: Repository conventions. With "Custom instructions": a text area below the row, with the placeholder "Keep commit subjects under 60 characters. Keep pull request descriptions short and plain." | `sourceControlWritingStyle` (`mode`, `customInstructions`) | yes | MO-11a, SC-02 | In | Add | `S/SourceControlWritingSettings.tsx:49-70`, `:206-322`, `K/settings.ts:1124-1131` |
| Review guides (beta) | Add a Guide tab to pull requests. An agent explains the changes and points out decisions that need review. | Switch. Default: off. | `reviewGuidesEnabled` | no | SC-07 | Out (map) | Reject | `S/SourceControlWritingSettings.tsx:324-339`, `K/settings.ts:1678` |
| Review guide model | Must be a coding agent: it reads the pull request over many steps. Off uses the writer model, or Codex or Claude if that model is a text generator. | Model picker and traits picker, then a switch (aria label "Use a separate review guide model"). Default: off (null). | `reviewGuideModelSelection` | yes | SC-07 | Out (map) | Reject | `S/SourceControlWritingSettings.tsx:342-444`, `K/settings.ts:1679` |
| Review guide instructions | Your preferences for review guides: what to show first, dwell on, or skip. The guide's format and coverage stay the same. | Text area. Placeholder: "Show service interfaces before implementations. Skip test files unless they change behavior. Keep summaries to two sentences." Default: empty. | `reviewGuideInstructions` | yes | SC-07 | Out (map) | Reject | `S/SourceControlWritingSettings.tsx:445-480`, `K/settings.ts:1682` |
| Follow pull request templates (in "Advanced") | Use the repository's pull request template when it has one. | Switch. Default: on. | `sourceControlWritingStyle.followChangeRequestTemplates` | yes | SC-02 | In | Add | `S/SourceControlWritingSettings.tsx:493-530`, `K/settings.ts:1129-1131` |
| Source control writer model (in "Advanced") | Model for commit messages, pull request text, and branch or bookmark names. When disabled, use the text generation model configured for this environment. | Model picker and traits picker when on, then a switch (aria label "Use a separate source control writer model"). Default: off (null). Empty states: "Connect an environment to choose its source control writer model.", "No text generation providers available." | `sourceControlWriterModelSelection` | yes | MO-11a | In | Add | `S/SourceControlWritingSettings.tsx:531-645`, `K/settings.ts:1675` |

- Conditional rows: "Review guide model" and "Review guide instructions" show only when "Review guides (beta)" is on.
- A fold "Advanced" holds the last two rows.
- Error toasts: "Review guide model not saved", "Source control writer model not saved", "Writer model not saved".
- Cogwork change: R3. "Review guides (beta)" is also a beta feature.
- Cogwork change: the word "bookmark" in the writer model text is a Jujutsu word. It goes with the Jujutsu row.

---
