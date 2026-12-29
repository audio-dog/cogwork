# Run a journey on a real Harness

A journey is one long Scenario that goes through many features. A live run of a journey runs it on
one real Harness CLI, with real model calls and the sign-in of the person. An agent starts a live
run by itself when the last feature of a journey merges: one run for each Harness.

```sh
pnpm scenarios:live packages/scenarios/src/<name>.scenario.mjs --harness <claude | claude-ramp-router | codex | cursor>
```

`pnpm scenarios`, `pnpm scenarios:prove` and CI cannot start a live run: only
`playwright.live.config.mjs` gives a Scenario a real Harness, and only this command uses that file.
The command and that file stop with an error when `CI` is set.

## The instance of a live run

The instance is the instance of a Scenario, with three changes. Each other part stays: the Data
folder and the home are new, and GitHub and Linear are the fake ones.

- **The CLI.** The CLI of the Harness on `PATH` is a link to the real CLI of the person. The two
  other CLIs stay fake.
- **The sign-in.** The home of the instance gets a link to each entry of the home of the person that
  holds the sign-in. The CLI reads and renews the sign-in in its own place, and the command reads no
  credential of a Harness. The agent does not get the settings, the MCP servers, the hooks, the Git
  settings or the `gh` login of the person.
- **The network.** The proxy of the instance also lets the hosts of the model through. Each other
  host stays refused for Claude Code and Cursor. The Engine does not give Codex the proxy variables,
  so in a live run the real `codex` and its commands reach each host directly.

| `--harness`          | The sign-in                                                                           | Hosts                                      |
| -------------------- | ------------------------------------------------------------------------------------- | ------------------------------------------ |
| `claude`             | `~/Library/Keychains`, and the variable `USER`                                        | `api.anthropic.com`, `platform.claude.com` |
| `claude-ramp-router` | `RAMP_ROUTER_API_KEY`, or the `ramp-router` key in the Credential store of the person | `api.router.com`                           |
| `codex`              | `~/.codex/auth.json`                                                                  | None: Codex does not use the proxy         |
| `cursor`             | `~/Library/Keychains`                                                                 | `.cursor.sh` and each host below it        |

`src/live-harness.mjs` holds this table. The entries are known for macOS only. The login keychain
has no smaller part, so the link to `~/Library/Keychains` gives the instance the full keychain of
the person. `platform.claude.com` renews the sign-in of Claude Code (read in the CLI, not run).

Until 2027-01-01, run Claude Code with `--harness claude-ramp-router`: the sign-in of the maintainer
is at its limit until that date.

## The result

The command writes `packages/scenarios/.live/<name>/<harness>/result.json`: the journey (the
Scenario file), the Harness, the version of the CLI, the commit, `uncommittedChanges`, the date,
the status, the reason, and the pictures. A result with `uncommittedChanges: true` proves nothing
about the commit. The pictures are in the `playwright` folder beside the result.

The command also writes the entry of the decisions: `docs/decisions/results/<journey row ID>.json`,
with one entry for each Harness and sign-in. A new entry replaces the entry of its Harness and
sign-in in that file. The
journey row is the `journey` row whose ID is a tag of the Scenario (`@JO-01`). The entry holds the
Harness of the decisions, `passed`, the commit, the date and the CLI version. `claude` and
`claude-ramp-router` are `claude-code`; the entry of `claude-ramp-router` has `authentication:
"ramp-router"`, and the report stops counting it on 2027-01-01. A `failed` result writes
`passed: false`, so it replaces an earlier pass.
These write no entry:

- a run on a checkout with a change outside `docs/decisions/results`;
- a `not-run` result, because a missing sign-in or a usage limit says nothing about the journey;
- a Scenario with no tag of a journey row.

Commit the changed files of `docs/decisions/results` in a pull request.

| Exit | Status    | Meaning                                                                                         |
| ---- | --------- | ----------------------------------------------------------------------------------------------- |
| 0    | `passed`  | The journey passed on the real Harness.                                                         |
| 1    | `failed`  | The journey failed, or the app did not start.                                                   |
| 2    | `not-run` | The CLI or the sign-in is missing, or a usage limit stopped the Harness. This is not a failure. |
| 3    |           | The command did not start: `CI` is set, or an argument is wrong. It writes no result.           |

- **A missing sign-in.** The command starts no sign-in. Ask the maintainer before a sign-in in a
  browser starts.
- **A usage limit.** The app has no state for a usage limit, so the command finds the text of the
  CLI in the files of the failed run. That text is known for `claude` only. A limit of a different
  Harness shows as `failed`: read the events of the Run before you report a failure.
- **A failed run.** `playwright/<test>/data` is a copy of the Control store, and no other file of
  the Data folder: a crash dump of the app holds its environment. The table `run_events` of
  `control.db` holds each event of the Run, and the last text of the agent says why it stopped.

## Write a journey that can pass on a real model

The fake CLI does no work and gives the scripted result. A real model does the task, and its words
change from run to run.

- **Give the task one correct result.** The words that the agent reads (a check summary, a comment,
  a message) must name the one change that completes the task. "1 test failed" in a repository with
  no test gave "stuck" from each real model.
- **Give the task only the tools of the instance.** `PATH` holds Git and the system tools. Its `gh` is the one of
  the fixture, which reads and writes nothing on GitHub. A login shell of macOS can find the `gh` of the machine
  first.
- **Assert what Cogwork shows, not what the model says:** a state, a row, a control, a count. Do not
  assert the text of a reply.
- **Wait for each end state, then assert the good one.** A step that waits only for "Succeeded"
  waits for the full `cogwork.turnTimeout` when the Run fails.
- **Use `cogwork.harness`** (`name`, `label`) to select the Harness in the window, and select the
  model of the Harness with the lowest cost. Use `cogwork.turnTimeout` for a step that waits for a
  turn: a real turn takes minutes.
- `cogwork.scriptTurn` does nothing in a live run.

`failed-check-starts-a-run.scenario.mjs` is the example.
