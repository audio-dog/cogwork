# Claude Code: a second Harness account

Part of [the prototype result](./second-harness-account-prototype.md). Labels: **[R]** ran, **[S]** read
in source, **[D]** read in docs, **[I]** inference. The terms are in the first section of that file.

## Case 1: the sign-in is not in the folder

The account folder had a link for each entry of the first folder, also `.claude.json` with its
`oauthAccount` block. `claude auth status --json` gave `loggedIn: false`, `authMethod: "none"`, exit
code 1. The first folder gave `loggedIn: true`, `authMethod: "claude.ai"`. After the sign-in of case 2
the Keychain had two entries, one for each folder path, and the two sign-ins have different end
dates. **[R]**

The documentation says the same: with `CLAUDE_CONFIG_DIR`, Claude Code "keys the macOS Keychain entry
to that directory". **[D]**

A sign-in with a Claude Console account and no API key is an exception. Claude Code keeps it in
`~/.config/anthropic`, outside the folder, so two folders cannot hold two such sign-ins. **[D]**

## Case 1b: a credential in the shared settings

The `env` block of a `settings.json` can hold `ANTHROPIC_AUTH_TOKEN`. The settings of the maintainer
do: they send Claude Code through a gateway. The account folder links to that file, so each account
gets the token, and the token has priority over a sign-in (place 2 against place 7 of the
documented order). **[R] [D]**

Thus a second account on such a machine uses the gateway and not its own sign-in, and
`claude auth status` reports `loggedIn: true` before a person signs in.

The option `--settings '{"env":{"ANTHROPIC_AUTH_TOKEN":"","ANTHROPIC_BASE_URL":""}}'` removes the
token for one process: the same folder then gave "Not logged in". **[R]**

## Case 2: the sign-in

`claude auth login --claudeai`, with `CLAUDE_CONFIG_DIR` on the folder and `BROWSER` on a helper that
writes the address to a file. **[R]**

- The CLI gives two addresses. It passes one to the browser: `https://claude.com/cai/oauth/authorize`
  with `redirect_uri=http://localhost:<port>/callback`. It prints a second, short one
  (`https://claude.ai/oauth/authorize?z-...`) for a browser on a different machine; that one shows a
  code that a person pastes.
- With the first address, the browser returns to the local port and no code goes in. The script sent
  nothing on stdin. The CLI printed "Login successful." and ended with exit code 0.
- The port was a different one in each of four sign-ins. So two sign-ins can wait at the same time.
  **[I]** for the second sentence.
- The CLI has no time limit of its own in the 20 minutes that the script waited.
- `claude auth status --json` after the sign-in has these keys: `loggedIn`, `authMethod`,
  `apiProvider`, `loginExpiresAt`, `email`, `orgId`, `orgName`, `subscriptionType`, `planTier`,
  `storedClaudeAiLogin`, `storedLoginOrganizationUuid`, `configDirectory`, `projectsDirectory`,
  `analyticsDisabled`, `analyticsPending`, `consoleProfileSignInOffered`.
- `loginExpiresAt` was 28 to 29 days after each sign-in. The plan is `subscriptionType`
  (`enterprise`).

## Case 3: `.claude.json`

The keys of `.claude.json` after a sign-in and some turns: `additionalModelCostsCache`,
`additionalModelOptionsAnsweredAt`, `additionalModelOptionsCache`, `autoCompactWindowsCache`,
`autoDefaultNoticeOnAccount`, `cachedExperimentData`, `cachedExperimentFeatures`,
`cachedFeatureFlags`, `cachedFeatureFlagsAt`, `cachedGrowthBookFeatures`,
`cachedGrowthBookFeaturesAt`, `claudeAiMcpEverConnected`, `claudeCodeFirstTokenDate`,
`clientDataCacheSlots`, `firstStartTime`, `firstStartVersion`, `hasCompletedOnboarding`,
`hasResetAutoModeOptInForDefaultOffer`, `machineID`, `mcpServers`, `metricsStatusCacheByPrincipal`,
`migrationVersion`, `modelAccessCache`, `oauthAccount`, `orgModelDefaultCache`, `pluginUsage`,
`seenNotifications`, `userID`. The file of the maintainer also has `projects`. **[R]**

**The link works as a link.** `claude mcp add --scope user` and `claude mcp remove` on the account
folder changed the file of the first folder, and the entry stayed a link. It stayed a link after a
sign-in and after each turn. Two processes at the same time left valid JSON. **[R]**

**But the file holds the details of one account.** `oauthAccount` has the email, the name, and the
organization. `claude auth status` reads the email from it: with a different email written into the
shared file, the two folders reported that email. A sign-in on the account folder wrote the file of
the first folder. **[R]**

Thus, with two different accounts and a link:

- Each account reports the email and the organization of the account that signed in last. The label
  and the check of an account (HA-13, HA-14) would be wrong. **[I]**, from the two **[R]** facts.
- The first account uses the folder of the person (HA-06), and its file is `~/.claude.json`. A
  sign-in of the second account in Cogwork would write the details of the second account into the
  file that the person's own `claude` reads. The ticket forbids that for the prototype, and it is
  wrong for the product for the same reason. **[I]**
- The caches of an organization (`modelAccessCache`, `orgModelDefaultCache`) would mix. **[I]**

**The account folder with its own `.claude.json`** (the fallback, in part): **[R]**

- The sign-in stays: `loggedIn: true` from the Keychain entry of the folder. The email is empty until
  the first turn. The CLI then writes `oauthAccount` itself.
- The settings and the Skills apply, because their entries are links.
- The MCP servers of the first `.claude.json` do not apply: the turn had 0 servers.
- `--mcp-config <the .claude.json of the first account>` gives them to the turn: the marker server
  was `connected`. The CLI reads the `mcpServers` key of that file and ignores the other keys.
- The resume of a native conversation works the same as with the link.

What a fully separate folder gives, as t3code has it for Claude Code: its own settings, Skills, MCP
servers and native conversations. "Continue on my second account" then needs the portable handoff.
The run above shows that this is not necessary. **[S]** for t3code.

## Case 4: the first folder applies in a turn of the second account

One turn with `CLAUDE_CONFIG_DIR` on the signed-in account folder. **[R]**

- Settings: the `SessionStart` hook of the linked `settings.json` ran, and it saw
  `CLAUDE_CONFIG_DIR` as the account folder.
- Skills: the marker Skill of the linked `skills` was in the `skills` list of the `init` event.
- MCP servers: the marker server of the linked `.claude.json` was `connected`.
- The turn made `policy-limits.json`, `policy-limits.json.signature.json`,
  `policy-limits.json.stamp.json`, `remote-settings.json`, `remote-settings.json.signature.json` and
  `remote-settings.json.synced-at` in the account folder. `remote-settings.json` holds the managed
  settings of the organization (`permissions.deny`), and the stamp file holds an `identity`.
- The sign-in of case 2 deleted the links to these files from the account folder. It did not change
  the files of the first folder. Thus a link here does not stay a link, and the function must not
  make one.
- A sign-in also brings the claude.ai connectors of the account: 938 tools in the turn of the
  maintainer. `ENABLE_CLAUDEAI_MCP_SERVERS=false` removes them (1 MCP server, 27 tools).

## Case 5: resume on the second account

A turn on the first account with `--session-id`, then two turns on the account folder with
`--resume`, the second with `--allow-account-switch`. **[R]**

- One transcript file in the shared `projects` has the three user messages and three assistant
  entries: 69 lines, each one valid JSON. The second account found the native conversation and
  added to it.
- No turn was refused. Each of the three ended with "You've hit your individual spend limit", which
  is the answer for the account and not for the resume. So **the reply of the model, and the word of
  the first turn, did not run.** They ran later with the gateway token: see
  [ticket 1763](#ticket-1763-the-reply-of-the-model-and-the-check-behind-the-flag).
- A transcript holds who used it: `session-owner` entries (`accountUuid`, `organizationUuid`,
  `via: "login"`) and `api-request-route` entries (`credential: "login"` or `"token"`).
- `--allow-account-switch`: "When resuming, let your current sign-in continue a session that was
  started with another account or an API key (only works with --print)". **[D]**, from `--help`.
- Three more runs looked for a refusal with no flag: a session that started with a token and
  continued with a sign-in, the reverse, and a session whose `session-owner` entries were changed to
  a different account. None was refused, and the flag changed nothing. Each run with a sign-in ended
  at the spend limit, so a check that comes after the limit check is not excluded. **[R]**

## Case 6: two processes at the same time

One process for each folder, started together, each with its own `--session-id`. Each transcript in
the shared `projects` is complete: 30 lines, each one valid JSON, one user message and one assistant
entry. `.claude.json` stayed valid, and the entry of the account folder stayed a link. Each turn
ended at the spend limit, so no process streamed a reply of the model. **[R]** With the gateway token each
process gave the full reply: see
[ticket 1763](#ticket-1763-the-reply-of-the-model-and-the-check-behind-the-flag).

## Case 7: Linux

On Linux the sign-in is `~/.claude/.credentials.json` with mode `0600`. With `CLAUDE_CONFIG_DIR` the
file is in that folder. **[D]** The folder function names `.credentials.json` a private entry, so
the account folder keeps its own file and the function fails if it finds a link. **[R]** for the
function; no run on Linux.

## Ticket 1763: the reply of the model and the check behind the flag

[Run the Claude Code resume on a second account to a reply of the model, and with two different accounts](https://github.com/audio-dog/cogwork/issues/1763)
ran cases 5 and 6 again on 2026-12-18, with Claude Code 2.1.351 and the same folders.

**The credential.** The sign-in of the maintainer is still at its spend limit: the API answers 429
with a request id. **[R]** A second claude.ai account was not possible: the sign-in page told the
maintainer that Claude Code needs a paid plan. So each turn that needed a reply of the model used the
gateway token of the person's own settings (`ANTHROPIC_AUTH_TOKEN` and `ANTHROPIC_BASE_URL`), as
environment variables of the process (`COGWORK_1763_CREDENTIAL=gateway`). The token replaces the
sign-in of a folder (case 1b). The script reads the two values and prints neither.

**Case 5, with the gateway token on the two folders.** **[R]**

| Turn                                              | Reply       | Exit code |
| ------------------------------------------------- | ----------- | --------- |
| First folder, `--session-id`                      | `ok`        | 0         |
| Account folder, `--resume`                        | `plum-1763` | 0         |
| Account folder, `--resume --allow-account-switch` | `plum-1763` | 0         |

One transcript in the shared `projects`: 55 lines, each one valid JSON, three user messages and three
assistant entries. So a process on the account folder gets the full conversation of the first folder
in the reply of the model.

**Case 5, with the sign-in on the two folders.** A transcript records each request to the API: one
`api-request` entry with the hashes of its messages in `tail`, and one `api-request-blob` entry for
each message. The request of each resumed turn on the account folder holds the user message of the
first turn. The API answered each request with 429. So the sign-in of the account folder also sends
the full conversation, and the 429 is the answer for the account. **[R]**

**Case 6, with the gateway token.** Two processes at the same time, one for each folder. Each gave the
full reply (the numbers 1 to 20) with exit code 0. Each transcript is complete: 29 lines, each one
valid JSON, one user message and one assistant entry. **[R]**

**A change of the credential in one session** (the cases `claude-8-*`). The first folder starts, and
the account folder resumes. **[R]**

| Start                     | Resume        | No flag                                     | `--allow-account-switch` |
| ------------------------- | ------------- | ------------------------------------------- | ------------------------ |
| Gateway token, reply `ok` | Sign-in       | Not refused. The API gave 429, exit code 1. | The same.                |
| Sign-in, 429 from the API | Gateway token | `plum-1763`, exit code 0                    | `plum-1763`, exit code 0 |

- The CLI refused no turn. A session that has `session-owner` entries of the sign-in continued on the
  token with no flag, and the model gave the word.
- A session that used only the token has no `session-owner` entry. It has `api-request-route` entries
  with `credential: "token"`.

**The check behind `--allow-account-switch`.** From the text in the binary of the CLI 2.1.351 (its
release notes and its messages). **[S]**

- "Changed `claude -p` to stop before continuing another account's or API key's session (rolling
  out). `--allow-account-switch` or `CLAUDE_CODE_DISABLE_ACCOUNT_DIALOG=1` lets it continue".
- "Changed VS Code and `claude -p` to stop before a Claude plan's chat continues on a Console API
  key. To go on, use `/fork` in VS Code, or `--fork-session` or `--allow-account-switch` with
  `claude -p`".
- A part of the message in print mode: "To continue on the current sign-in, add
  --allow-account-switch (same session)". In the terminal UI: "This session belongs to another
  account, so nothing was sent. Send a message to choose which account to use."
- The check is "rolling out". That agrees with the runs: no run on this machine was refused, with a
  changed `session-owner` (ticket 1747) or with a changed credential. **[I]**

**Not run.** A resume with two different claude.ai accounts: the maintainer has no second paid
account. So the full message and the exit code of a refused resume are not known. The cases
`claude-7-*` and `COGWORK_1763_PAIR` are ready for it. The adapter passes `--allow-account-switch` on
each resume (HA-10), so it does not get the refusal, and it needs neither value.
