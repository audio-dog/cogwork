# Codex: a second Harness account

Part of [the prototype result](./second-harness-account-prototype.md). Labels: **[R]** ran, **[S]** read
in source, **[D]** read in docs, **[I]** inference. The terms are in the first section of that file.

## Case 8: each folder has its own account

Before the sign-in of the account folder, `account/read` on an app-server of the first folder gave
`type: "chatgpt"`, `planType: "team"`, and on an app-server of the account folder `account: null`.
After it, each gave its account. Each folder has its own `auth.json` with mode `600`, and the sign-in
of the account folder did not change the `auth.json` of the first folder. **[R]**

Codex 0.178.0 also makes `auth.json.lock` in a folder. The layout of t3code names `auth.lock` only,
so the prototype adds `auth.json.lock` to the private entries. **[R]**

## Case 9: the sign-in

| Way                                                | What Cogwork gets                                                        | Where the browser must be                                                  | Limit                                                     | Ran to the end                               |
| -------------------------------------------------- | ------------------------------------------------------------------------ | -------------------------------------------------------------------------- | --------------------------------------------------------- | -------------------------------------------- |
| `account/login/start`, `type: "chatgpt"`           | `authUrl` and `loginId`, then the notification `account/login/completed` | On this machine: the page returns to `http://127.0.0.1:1455/auth/callback` | 10 minutes, then `success: false`, "Login timed out"      | Yes, on the first folder                     |
| `account/login/start`, `type: "chatgptDeviceCode"` | `verificationUrl`, a `userCode` of 10 characters, and `loginId`          | On each machine                                                            | 15 minutes, then "device auth timed out after 15 minutes" | No: the start and `account/login/cancel` ran |
| `codex login` with `CODEX_HOME`                    | The address on stderr, then "Successfully logged in" and exit code 0     | On this machine, same port                                                 | Not measured                                              | Yes, on the account folder                   |

All **[R]**, and:

- The app-server does not open a browser: `open_browser: false` in `account_processor.rs`. `codex
  login` opens the system browser itself. **[S]**
- `codex login` removes the sign-in of its folder before it starts
  (`clear_existing_auth_before_login`). **[S]**
- The port 1455 is fixed, so only one `chatgpt` sign-in can wait on a machine. A device code sign-in
  started while a `chatgpt` sign-in waited. **[R]**
- **For Cogwork:** `chatgpt` on the app-server is the default. Cogwork gets the address and opens it
  where it wants, in its own window or in the browser of the person. The device code is the second
  way, for a browser on a different machine. `codex login` is not for Cogwork, because it opens the
  browser itself. **[I]**
- A sign-in has an end that Cogwork does not control. The sign-in call of an adapter must end as
  "timed out", and the UI must show it. Some sign-ins of this prototype ended that way before a person saw the link.

## Case 10: `thread/resume` on the second account

`thread/start` and one turn ("remember the word") on an app-server of the first folder. Then
`thread/resume` with the same thread id on an app-server of the account folder, and one turn. The
answer had the same thread id, the turn had the status `completed`, and the reply was the word.
**[R]**

## Case 11: two processes at the same time

One app-server for each folder, started together, each with a new thread and one turn. Each turn had
the status `completed` and the full reply. **[R]**

## Case 12: keyring mode

With `cli_auth_credentials_store = "keyring"` in the shared `config.toml`, a sign-in on each folder
made a Keychain entry of the service `Codex Auth` with a different account name, and no `auth.json`.
`account/logout` on each folder removed its entry. The sign-in was an API key that is not real, so
that no browser was necessary. **[R]**

## A new state file can split the two folders

The first turn of Codex 0.178.0 made `thread_history_1.sqlite`, `turn_metadata_1.sqlite` and
`.sandbox_migration` in the first folder. The app-server of the account folder started before the
folder function ran again, so it made its own files with the same names. Then: **[R]**

- The two folders had different thread history databases.
- `thread/resume` and the turns worked: Codex found the thread in the shared `sessions`.
- The next call of the folder function failed with `entry-is-not-a-link`.

With one call of the folder function before the process start, the account folder had 38 links and
the same case left no file of its own. **[R]**

A window stays: after an update of Codex, a process of a second account can start before a process
of the first account, and it then makes a new state file in the account folder. The function cannot
know if an entry that no list names belongs to the account. So it must stop with a named error, and
Cogwork shows that as a problem of the account. **[I]**
