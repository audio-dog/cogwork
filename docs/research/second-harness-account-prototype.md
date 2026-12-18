# A second Harness account: the folder, the sign-in, and a Session that continues

The result of [Prototype a second Harness account](https://github.com/audio-dog/cogwork/issues/1747).
It tests the decisions HA-07 to HA-10 of
[Grill: Harness instances, usage limits, and the fallback model](https://github.com/audio-dog/cogwork/issues/1711).

A **Harness** is an external coding-agent CLI that Cogwork drives. A **Harness account** is one
sign-in of one Harness on this machine. The **first folder** is the folder of the first account
(`~/.claude`, `~/.codex`). The **account folder** is the folder that Cogwork makes for a second
account. A **Session** is the conversation of one Harness inside a thread, and the **native
conversation** is the copy that the Harness keeps itself.

Labels: **[R]** ran, **[S]** read in source, **[D]** read in docs, **[I]** inference.

- Versions: Claude Code 2.1.351, codex-cli 0.178.0, `@cursor/sdk` 1.5.5, macOS. Source: `.repos/codex`
  at `30c23de`, `.repos/t3code` at `61ee644f`.
- The code is `packages/harness-account-prototype` on this branch. `src/account-folder.ts` is the
  folder function. `pnpm --filter @cogwork/harness-account-prototype case <name>` runs one case.
  `COGWORK_1747_STATE_FILE=own` gives the account folder of Claude Code its own `.claude.json`.
- Each case ran in `~/.cogwork-probe/1747-second-account`. The first folder of each case is a copy
  with marker settings. No case wrote to `~/.claude`, `~/.claude.json` or `~/.codex`.
- One vendor account for each Harness: the same account signed in to the two folders.

## The answer

| Decision           | Result                                                                                                                                                                                                                                                         |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| HA-07, Codex       | **Holds,** with two additions to the layout of t3code.                                                                                                                                                                                                         |
| HA-07, Claude Code | **Must change.** "Only the sign-in" is not sufficient. The account folder must also keep `.claude.json` and the policy files of the organization. The links to the other entries work.                                                                         |
| HA-08              | **Holds** for Claude Code and Codex. Each sign-in started from a script, gave a link, and the script read no credential.                                                                                                                                       |
| HA-09              | **Holds.** A key from a sign-in with no store of the SDK, and an explicit key on each call.                                                                                                                                                                    |
| HA-10              | **Holds for the shared native conversation.** Codex and Cursor: the second account continued the conversation and gave the word of the first turn. Claude Code: the second account read and continued the same transcript; the reply of the model did not run. |

Some parts did not run. See [Not run](#not-run).

## The folder function

`makeAccountFolder(layout)` makes the account folder with mode `0700` and makes a link for each entry
of the first folder. A layout gives four lists: **[R]**

- **Private entries** hold the sign-in. The account folder keeps its own file. The function fails if
  one is a link.
- **Local entries** hold no sign-in, but each folder keeps its own.
- **Shared directories**: the function makes them in the first folder before the Harness can make
  them in one folder only.
- **Replaceable entries**: the Harness can make them in the account folder before the link exists.
  The function replaces them with the link.

A second call brings the folder up to date with entries that the first folder got later. This call is
necessary: the Harness makes new entries in the first folder during a turn (Claude Code made 12).
Cogwork must call the function before each process start of a second account. **[R]**

When an entry is a file in the two folders and no list names it, the function fails. This found each
problem of the Claude Code layout below. **[R]**

## The layout, as it ran

### Claude Code

| Entry                                                                                                                            | In the account folder                                                                | Why                                                                                                                                          |
| -------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- |
| The sign-in on macOS                                                                                                             | Keychain entry `Claude Code-credentials-<first 8 hex of SHA-256 of the folder path>` | **[R]** The entry of the scratch folders had these names. No file in the folder.                                                             |
| The sign-in on Linux                                                                                                             | `.credentials.json`, mode `0600`, private                                            | **[D]** `authentication.md`. Also the file that macOS writes when the Keychain rejects the write.                                            |
| `.claude.json`                                                                                                                   | Own file                                                                             | **[R]** It holds `oauthAccount`, and `claude auth status` reads the email from it.                                                           |
| `policy-limits.json*`, `remote-settings.json*`                                                                                   | Own files (local)                                                                    | **[R]** The policy of the organization of the sign-in. A sign-in deletes them from its folder, and the next turn writes them again as files. |
| `mcp-needs-auth-cache.json`                                                                                                      | Own file (local)                                                                     | **[I]** It lists the claude.ai connectors of the account.                                                                                    |
| `backups`                                                                                                                        | Own directory (local)                                                                | **[R]** The CLI makes it at its first command in a folder, for copies of `.claude.json`.                                                     |
| `settings.json`, `CLAUDE.md`, `skills`, `agents`, `commands`, `plugins`, `projects`, `sessions`, `session-env`, `cache`, `state` | Link                                                                                 | **[R]**                                                                                                                                      |

### Codex

The layout of `CodexHomeLayout.ts` of t3code, with one more private entry. **[R]**

| Entry                                                                                                        | In the account folder                                                                                                         |
| ------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| `auth.json`, `auth.lock`, `auth.json.lock`, `models_cache.json`, `models_cache.<name>.json`                  | Own files (private)                                                                                                           |
| `log`, `memories`, `tmp`, `.DS_Store`                                                                        | Own (local)                                                                                                                   |
| Each other entry: `config.toml`, `sessions`, `skills`, the `*.sqlite` files, and more (33 to 38 in the runs) | Link                                                                                                                          |
| In keyring mode                                                                                              | Keychain entry of the service `Codex Auth`, account `cli\|<first 16 hex of SHA-256 of the real folder path>`. No `auth.json`. |

### Cursor

No folder. An account is one API key. The local agent store is one folder for all accounts. **[R]**

## The cases

| #   | Case                                                                                     | Result                                                                                                                                     | Label      |
| --- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ---------- |
| 1   | Claude Code: a folder of links reports "not signed in"; the first folder stays signed in | Pass. `loggedIn: false`, exit code 1; the first folder `loggedIn: true`.                                                                   | R          |
| 1b  | Claude Code: a credential in the `env` of the shared `settings.json`                     | The account folder reports `loggedIn: true` with `authMethod: oauth_token`, with no sign-in of its own.                                    | R          |
| 2   | Claude Code: a sign-in that the script starts                                            | Pass. Exit code 0.                                                                                                                         | R          |
| 3   | Claude Code: `.claude.json` as a link                                                    | The link stays a link, and writes go to the file of the first account. But the file holds account details, so it must not be shared.       | R          |
| 4   | Claude Code: the settings, the Skills and the MCP servers of the first folder apply      | Pass for settings and Skills. The MCP servers of `.claude.json` apply only with the link, or with `--mcp-config`.                          | R          |
| 5   | Claude Code: resume on the second account                                                | The second account loaded and continued the same transcript. `--allow-account-switch` changed nothing. The reply of the model did not run. | R, in part |
| 6   | Claude Code: two processes at the same time                                              | Each wrote a complete transcript in the shared `projects`. The reply of the model did not run.                                             | R, in part |
| 7   | Claude Code on Linux                                                                     | `.credentials.json` in the folder, mode `0600`.                                                                                            | D          |
| 8   | Codex: `account/read` on each folder                                                     | Pass. Before the second sign-in: the first folder gives the account, the account folder gives none. After it: each gives its account.      | R          |
| 9   | Codex: a sign-in that the script starts                                                  | `chatgpt`: pass. `codex login`: pass. `chatgptDeviceCode`: the start and the cancel pass; no person entered the code.                      | R          |
| 10  | Codex: `thread/resume` on the second account                                             | Pass. The second account gave the word of the first turn.                                                                                  | R          |
| 11  | Codex: two app-server processes at the same time                                         | Pass. Each turn completed with the full reply.                                                                                             | R          |
| 12  | Codex: keyring mode                                                                      | Pass. Each folder got its own Keychain entry, and no `auth.json`. `account/logout` removed the entry.                                      | R          |
| 13  | Cursor: two keys, and a sign-in with no store of the SDK                                 | Pass.                                                                                                                                      | R          |
| 14  | Cursor: `Agent.resume` with key B                                                        | Pass. The agent gave the word of the first turn.                                                                                           | R          |

## The details of each Harness

- [Claude Code](./second-harness-account-prototype-claude-code.md): cases 1 to 7.
- [Codex](./second-harness-account-prototype-codex.md): cases 8 to 12, and a state file that can split
  the two folders.
- [Cursor](./second-harness-account-prototype-cursor.md): cases 13 and 14.

## Not run

- **The reply of the model on Claude Code** (cases 5 and 6). The Claude account of the maintainer is
  at its spend limit, and the two folders have the same account. The transcript shows that the second
  account continues the conversation; it does not show that the model gets the full history.
- **The check behind `--allow-account-switch`** with two different claude.ai accounts. It needs a
  second vendor account and usage on the two. Until then, the adapter passes the flag on each resume
  in print mode: it costs nothing, and the documentation names this case.
- **Two different vendor accounts** on each Harness. Each "second account" here is the same account
  with a second sign-in.
- **The device code sign-in of Codex to its end.** The start and the cancel ran.
- **Linux.**

## Decisions that must change

- **HA-07, Claude Code.** New text: the account folder holds the sign-in, `.claude.json`, and the
  policy files of the organization (`policy-limits.json*`, `remote-settings.json*`,
  `mcp-needs-auth-cache.json`, `backups`). Each other entry is a link to the folder of the first
  account. Cogwork gives the MCP servers of the first account to each process of a second account
  with `--mcp-config` on the `.claude.json` of the first account. The reason: `.claude.json` holds
  the details of one account, and the first account uses the file of the person.
- **HA-07, both.** Cogwork brings the account folder up to date before each process start, because
  the Harness makes new entries in the first folder.
- **HA-08, addition.** For a Claude Code account that has a sign-in, Cogwork starts the process with
  the two `env` keys empty in `--settings`, so that a token in the settings of the person does not
  replace the sign-in. An account that is "Claude Code through a gateway" (DL-17) gets the token from
  its own environment variables (HA-04) and no such option.
- **HA-13, addition.** `claude auth status` reports `loggedIn: true` for a folder with no sign-in
  when the shared settings give a token. The check of an account must read `authMethod`:
  `claude.ai` is a sign-in, `oauth_token` is a token from the environment or the settings.
- **HA-10.** No change. For Claude Code the adapter passes `--allow-account-switch` on a resume.

- **HA-07, Codex.** No change of the decision. Two additions to the layout: `auth.json.lock` is a
  private entry, and an entry that no list names, and that the two folders have as a file, stops the
  start of the account with a problem that a person sees.
- **HA-08, addition.** Codex: the sign-in is `account/login/start` with `type: "chatgpt"`, and
  `chatgptDeviceCode` as the second way. A sign-in can end as "timed out": 10 minutes and 15 minutes
  for Codex. Only one `chatgpt` sign-in of Codex can wait at a time.

## For the test set of each Harness

Cases for a second account, for
[Grill: the test set that each Harness must pass](https://github.com/audio-dog/cogwork/issues/1531):

1. The account folder of a new account reports "signed out", and the first account stays signed in.
2. After a turn of the first account that makes a new entry, the account folder has a link to it.
3. A private entry that is a link stops the start with an error.
4. A turn of the second account gets the settings, the Skills and the MCP servers of the first.
5. Claude Code: a token in the shared settings does not replace the sign-in of the second account.
6. A thread changes from the first account to the second: the same Session continues, and the reply
   uses a fact of the first turn.
7. One turn on each account at the same time: each completes, and each native conversation is whole.
8. The check of an account gives the account of its own folder, not the account that signed in last.
9. A sign-in that Cogwork starts gives a link, and it ends as "signed in", "cancelled" or "timed out".
10. Cursor: a turn with key B continues an agent that key A made.

The fake Harness CLIs of a Scenario can serve 1 to 3 and 6 to 9. Cases 4, 5 and 10 need the real
Harness.

## Where the code lives

For
[Grill: what the rework deletes, and the target code structure](https://github.com/audio-dog/cogwork/issues/1532):

- **The folder function** is one generic function with a layout as data. It goes in the engine module
  `harness-accounts` (the record and the checks of an account, HA-04 and HA-13). It imports only
  `FileSystem` and `Path`.
- **The layout of each Harness** is data that the adapter package gives: `harness-claude` and
  `harness-codex` each export one layout. The adapter contract of `harness` gets one optional member
  for it. `harness-cursor` gives none.
- **The sign-in** is one call of the adapter contract: start, with the folder of the account; it
  gives a link (and a code, for a device code), and it ends as signed in, cancelled or timed out.
  `harness-accounts` calls it and owns the time limit.
- **The process options of an account** (`CLAUDE_CONFIG_DIR`, `CODEX_HOME`, the key of Cursor,
  `--mcp-config`, the empty `env` keys, `--allow-account-switch`) are in the adapter, from the
  account record.
