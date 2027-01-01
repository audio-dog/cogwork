# Scenarios — agent guide

A Scenario is a Playwright test (`src/*.scenario.mjs`) that starts the built desktop app on a new
Data folder and drives its window. Use a Scenario to prove a change in the real app. Use
`pnpm scenarios:open` to look at the app when no person started it.

```sh
pnpm scenarios                                                    # build the app, run all Scenarios, then the tests with an instance
pnpm scenarios:prove packages/scenarios/src/<name>.scenario.mjs --base main   # prove one change
pnpm scenarios:open                                               # build the app, open one instance
pnpm scenarios:live packages/scenarios/src/<name>.scenario.mjs --harness codex   # one live run
```

## What an instance is

`prepareInstance` in `src/instance.mjs` makes one instance. `startCogwork` in `src/start-cogwork.mjs`
starts the app on it, builds the object `cogwork`, and removes the instance after. The `cogwork`
fixture in `src/cogwork.mjs` calls `startCogwork` for each Scenario. `pnpm scenarios:open` uses
`prepareInstance` alone. The instance has its own Data folder
(`COGWORK_HOME`), so it has its own single-instance lock, daemon, socket, and Control store. It
cannot reach the app or the data of the person.

- **Home.** `HOME` is an empty folder: no `~/.agents`, no `gh` login, no Harness login.
- **GitHub.** `github` (the fixture) is a fake GitHub that holds one repository, `acme/example`. The
  instance reaches it through an HTTPS proxy with a Scenario certificate authority: the app runs its
  real GitHub adapter and sees only HTTP answers. The fake sits at the network edge, not at the
  Engine ports (ADR 0004), so the built app carries no fake code path. Every other host is refused.
  Use `github.openPullRequest`, `github.failCheck`, and `github.comment` to change the repository,
  and `github.comments` to read what Cogwork wrote.
- **Harness CLIs.** `claude`, `codex`, and `agent` are the fake CLIs of the Harness packages
  (`packages/*/src/fixtures/fake-*.mjs`). `PATH` holds only the fake CLIs and the system folders, so
  a Scenario makes no model call. `COGWORK_SKIP_LOGIN_SHELL=1` tells the desktop app to keep that
  `PATH` and not to add the `PATH` of a login shell. `cogwork.scriptTurn({ result })` makes the next
  turns of the fake `claude` end with that result; `result: null` ends a turn with no result. With
  `rerun: { repository, run }`, the turn first runs the failed jobs of that CI run again, and they pass.
- **App.** The app is the build in `apps/desktop/out`. `pnpm scenarios` builds it first. If you run
  Playwright directly (`pnpm --filter @cogwork/scenarios scenarios <file>`), build first:
  `pnpm --filter @cogwork/desktop build`.

A window opens on the screen for each Scenario. Scenarios run one at a time.

## Look at an instance

Before you write a Scenario, find the role and the name of each control in the real window.
`pnpm scenarios:open` builds the app, starts one instance with the debug port 9334, and keeps it open.

1. Run the command in the background. When the port is open, it writes "The instance is open",
   the Data folder, and the path of the desktop log.
2. Use the `cogwork-instance` MCP server. It is `chrome-devtools-mcp` on port 9334, with the same
   tools and rules as the `cogwork-app` server (`apps/desktop/AGENTS.md`). The server connects at
   the first tool call, and again after the instance restarts, so the instance can start after
   your session starts.
3. Stop the command with Ctrl+C or SIGTERM. A SIGTERM to `pnpm` reaches the app. The command stops
   the app and its daemon, then removes the instance folder. If the app does not stop, send the
   signal again: the app can ignore a signal that comes while it starts.

- Only one instance can be open, because the port is fixed. When the port is in use, the command
  stops with an error and starts nothing.
- The app is the build in `apps/desktop/out`. When the build is current,
  `pnpm --filter @cogwork/scenarios open` opens an instance without a new build.
- The window takes the focus of the person, as the window of a Scenario does.

## Write a Scenario

```js
import { expect, test } from "./cogwork.mjs";

test("The Providers settings list the fake CLIs of the instance as ready", async ({ cogwork }) => {
  const { window } = cogwork;
  await window.getByRole("button", { name: "Account" }).click();
  await expect(window.getByRole("button", { name: "Codex codex-cli 1.0.0 Ready" })).toBeVisible();
});
```

- One file holds one test. `prove` refuses a file with more.
- `cogwork.window` is a Playwright `Page`. Find a control by its role and name, as a person does.
- Put an `expect` only on the behaviour that the change makes. `prove` counts a failed `expect` as
  "the bug shows": Playwright marks that step with the category `expect`. A control that the
  Scenario does not find is "the Scenario is wrong".
- Each Scenario gets a picture with the label `end` when it stops. `cogwork.capture("label")` saves
  one more picture at a moment that you choose.
- A Scenario that proves a row of the decisions names the row. See `packages/decisions/AGENTS.md`.
  - A tag names a row for the whole Scenario: `{ tag: ["@TH-27"] }`.
  - `cogwork.step("TH-27.1", async () => { ... })` shows one acceptance line. The step saves a picture
    with the ID as its label.
  - Declare each step in the details of the test: `annotation: [{ type: "step", description: "TH-27.1" }]`.
  - The Scenario fails when the declared steps and the steps that ran are not the same.
- `cogwork.dataFolder` is the path of the Data folder of the instance. Use it for a change to the
  files that the app writes.
- `cogwork.send("GetStatus")` sends an RPC of the daemon as a second client does, and gives the answer.
  Use it for a change that comes from a different place than the window: the CLI, an agent, a second
  client.
- No file dialog of the system shows on the screen. Call `cogwork.chooseFiles([paths])`,
  `cogwork.chooseSavePath(path)` or `cogwork.chooseFolder(folder)` before the act that opens the dialog. A
  dialog with no answer is cancelled. `cogwork.fileDialogs()` lists the dialogs that opened. The typedefs
  in `src/abilities/file-dialogs.mjs` and `src/abilities/choose-folder.mjs` hold the rules.
- A Scenario file is `.mjs`, because the Playwright API uses promises and the Effect lint rules apply
  to `.ts` files.
- When a Scenario fails, its pictures and the desktop log are in `packages/scenarios/test-results/`.

## Add an ability

An ability is one file `src/abilities/<name>.mjs` whose default export comes from `ability({ ... })`.
`startCogwork` takes each file of the folder, in the order of the names, so a new ability changes no
other file. `src/ability.mjs` holds the typedef of the six parts (`prepare`, `onStart`, `onWindow`,
`verbs`, `onReady`, `stop`) and of their `context`. `abilities/choose-folder.mjs` is the example.

- Each file of `abilities/` holds the typedef of its verbs. The typedefs `Cogwork`
  (`src/start-cogwork.mjs`) and `FakeGitHub` list the verbs of the fixture itself.
- An ability calls `context.cogwork.send`. It does not import `src/daemon-client.ts`: plain Node loads
  each ability, and it cannot load `@cogwork/contracts`.
- Keep the state of an ability for each `context.instance`: one process starts many instances.

## Write a test with an instance

A test of this package that needs the running app has the file name `<name>.instance.test.ts`.

```sh
pnpm --filter @cogwork/desktop build                  # the tests use this build
pnpm --filter @cogwork/scenarios instance-tests       # run only these tests, one file at a time
```

The script `test` leaves them out: its CI job has no built app and no display.

```ts
it.live("answers the folder dialog", () =>
  Effect.gen(function* () {
    const cogwork = yield* acquireCogwork<ChooseFolderVerbs>();
    yield* Effect.promise(() => cogwork.chooseFolder("/tmp"));
  }),
);
```

- `acquireCogwork(options)` gives the object `cogwork` of a Scenario, without `capture` and `step`. The
  instance stops when the Scope closes. A Scenario gives the same options with
  `test.use({ cogworkOptions: { ... } })`.
- A test can read the window (`cogwork.window`), the files of the instance (`cogwork.dataFolder`), the
  daemon, and the main process: `applicationOf(cogwork)` of `src/start-cogwork.mjs` gives the
  `ElectronApplication` of Playwright, and `evaluate` runs in the main process. Its `process.env` is
  the environment of the instance. A Scenario does what a person does, so it does not use `applicationOf`.
- `daemonClient(cogwork.dataFolder)` of `src/daemon-client.ts` reads an RPC that gives a stream. Its
  connection closes with the Scope.
- Use one instance for the file where you can. The CI job has 15 minutes.
- Put code that needs files, processes or HTTP in a `.mjs` module beside the test: the Effect lint rules
  apply to `.ts` files.

## Prove a change

`pnpm scenarios:prove <file> --base <commit> [--head <commit>]` runs one Scenario on the app of the
base commit and on the app of the head commit (default `HEAD`). Commit the change first: a commit
that is not the clean checkout runs in a temporary worktree. The Scenario and the fake CLIs come
from your checkout on both sides.

| Exit | Meaning                                                            |
| ---- | ------------------------------------------------------------------ |
| 0    | Proven: the Scenario fails on the base and passes on the head.     |
| 1    | Not proven: the result on a side is not that.                      |
| 2    | The app did not start, or the file does not hold exactly one test. |
| 3    | The Scenario stopped before its `expect`. Correct the Scenario.    |

The proof is `packages/scenarios/.prove/proof.md`: the verdict and the pictures of the two sides. Put the
verdict in the Verification section of the pull request.

The CI job `decisions` runs `prove` on each Scenario file that a pull request adds. The base commit
is the base of the pull request. The proofs are in the artifact `scenario-proofs` of the run.

## The states of a UI prototype

A UI prototype is a throwaway route of the desktop renderer that the maintainer accepted by sight
(`docs/spec/rework-deletion-list-prototypes-1.md`). A state is one arrangement of its window that
its catalog names: a page, an open menu, a dialog, an error banner. A prototype Scenario
(`src/prototype-states-*.scenario.mjs`) opens each state of one part of a prototype and saves a picture
with the ID of the state as its name. The reviewer of a built screen compares the picture of the
built screen with the picture of the prototype in the same state (DC-15 of
[#1714](https://github.com/audio-dog/cogwork/issues/1714#issuecomment-7851319138)).

```sh
pnpm scenarios:states                                                         # build the app, run all prototype Scenarios
pnpm --filter @cogwork/scenarios prototype-states src/prototype-states-settings-tools.scenario.mjs   # one file, no build
```

- `pnpm scenarios` does not run the prototype Scenarios: they take about 12 minutes. The CI workflow
  "Prototype States" runs them on one commit when a person or an agent starts it, and it uploads the
  pictures: `gh workflow run prototype-states.yml -f commit=<full SHA>`. No pull request starts it.
- The pictures are in `packages/scenarios/test-results/<Scenario>/<state ID>.png`. Each run erases that
  folder; give a run its own folder with `--output=<folder>`.
- One entry of a prototype Scenario is one state:
  - `id`: the name of the picture. The Scenario of the built screen saves its picture with the same name.
  - `rows`: the catalog rows that the state shows.
  - `place`: the address of the state, which is the route and the search params of the prototype. The
    route files list the params (`apps/desktop/src/renderer/src/routes/*-prototype.tsx`).
  - `reach`: the acts of a person that the place does not hold, such as the click that opens a menu.
- To look at one state, open an instance (`pnpm scenarios:open`), write the place to the hash of the
  window (`location.hash = "/settings-prototype?page=tools"`, then reload), and do the acts of `reach`.
- The harness (`src/prototype-states.mjs`) makes a picture the same on each run: it reloads the window
  for each state, sets the clock to 16 December 2026, 10:00 UTC, puts the pointer in a corner, and stops
  each animation. A Scenario of a built screen needs the same clock for a picture that shows a time.
- `docs/spec/prototype-states-with-no-picture.md` lists the states that a catalog names and that have
  no picture, with the reason.
- Two runs give pictures that are different in some pixels at round corners and shadows. Compare two
  pictures with a small tolerance, not byte for byte.

## Run a journey on a real Harness

A journey is one long Scenario that goes through many features. A live run of a journey runs it on
one real Harness CLI, with real model calls and the sign-in of the person. An agent starts a live
run by itself when the last feature of a journey merges: one run for each Harness.

```sh
pnpm scenarios:live packages/scenarios/src/<name>.scenario.mjs --harness <claude | claude-ramp-router | codex | cursor>
```

`pnpm scenarios`, `pnpm scenarios:prove` and CI cannot start a live run: only
`playwright.live.config.mjs` gives a Scenario a real Harness, and only this command uses that file.
The command and that file stop with an error when `CI` is set.

### The instance of a live run

The instance is the instance of a Scenario, with three changes. Each other part stays: the Data
folder is new, the home is empty, and GitHub is the fake one.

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

### The result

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

### Write a journey that can pass on a real model

The fake CLI does no work and gives the scripted result. A real model does the task, and its words
change from run to run.

- **Give the task one correct result.** The words that the agent reads (a check summary, a comment,
  a message) must name the one change that completes the task. "1 test failed" in a repository with
  no test gave "stuck" from each real model.
- **Give the task only the tools of the instance.** `PATH` holds Git and the system tools. It does
  not hold `gh`.
- **Assert what Cogwork shows, not what the model says:** a state, a row, a control, a count. Do not
  assert the text of a reply.
- **Wait for each end state, then assert the good one.** A step that waits only for "Succeeded"
  waits for the full `cogwork.turnTimeout` when the Run fails.
- **Use `cogwork.harness`** (`name`, `label`) to select the Harness in the window, and select the
  model of the Harness with the lowest cost. Use `cogwork.turnTimeout` for a step that waits for a
  turn: a real turn takes minutes.
- `cogwork.scriptTurn` does nothing in a live run.

`failed-check-starts-a-run.scenario.mjs` is the example.

## What a Scenario cannot do yet

- **Start a Run from a Trigger other than a failed check.** `failed-check-starts-a-run` starts one
  through GitHub. Linear has no fake, and no Scenario drives a Connection other than GitHub.
- **Replay recorded CLI output.** The fake CLIs print fixed output. No command records the output
  of a real CLI.
