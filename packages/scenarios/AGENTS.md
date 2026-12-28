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

- **Home.** `HOME` is a new folder that holds only `.gitconfig`: no `~/.agents`, no login of the real `gh`, no
  Harness login.
- **GitHub.** `github` (the fixture) is a fake GitHub with the repository `acme/example`, and
  `github.repository(name)` adds one. The instance reaches it through an HTTPS proxy with a Scenario
  certificate authority: the app runs its real GitHub adapter and sees only HTTP answers. The fake sits
  at the network edge, not at the Engine ports (ADR 0004), so the built app carries no fake code path.
  The proxy refuses each host that has no fake and no file of `webFiles` (`src/abilities/web-files.mjs`).
  Its verbs change a repository as the account of the instance, or as one of `github.person`: a person
  with or without write access, or a bot. `github.comments` reads what Cogwork wrote. The typedef
  `FakeGitHub` in `src/fake-github.mjs` holds the rules.
- **Linear.** `linear` (the fixture) is a fake Linear at `api.linear.app`, in the same proxy. At the start it has
  no workspace, so it rejects each key.
  - `await linear.workspace({ key, name: "Acme", account: "Sam Rivera" })` adds a workspace that accepts the key.
    `linear.team({ name: "Engineering", key: "ENG" })` and `linear.removeTeam("ENG")` change its teams.
  - `await linear.issue({ team: "ENG", number: 42, title, state: "In Progress" })` adds the issue `ENG-42`, and gives
    its key and its URL. An issue has no label, no assignee, no comment and no relation.
  - `linear.revokeKey`, `linear.answer`, `linear.requests` and `linear.unanswered` give the failures and the
    requests. The typedef `FakeLinear` in `src/fake-linear.mjs` holds the rules.
- **`gh`.** The program `gh` of the instance is a small one of the fixture. It answers only `gh --version`,
  `gh auth status` and `gh auth token`. At the start it has one login of github.com: `github.login` with
  `github.token`.
  - `await cogwork.gh({ version: "2.40.1", logins: [{ name: "octocat", token }] })` changes its state, and the option
    `gh` gives the state before the start. `valid: false` makes a login that is not valid, and `logins: []` is a
    `gh` with no login. The fake GitHub accepts the token of a `github.person`.
  - `await cogwork.gh({ output: "text" })` gives a text that Cogwork cannot read, and
    `await cogwork.program("gh", false)` takes `gh` away. The typedef in `src/abilities/gh.mjs` holds the rules.
- **Harness CLIs.** `claude`, `codex`, and `agent` are the fake CLIs of the Harness packages
  (`packages/*/src/fixtures/fake-*.mjs`). `PATH` holds only `bin` of the instance, with the fake CLIs and the `gh`
  of the fixture, and the programs of the system folders without their `gh`. So a Scenario makes no model call.
  `COGWORK_SKIP_LOGIN_SHELL=1` tells the desktop app to keep that `PATH` and not to add the `PATH` of a login shell.
  `cogwork.scriptTurn({ result })` makes the next turns of the fake `claude` end with that result; `result: null`
  ends a turn with no result.
- **App.** The app is the build in `apps/desktop/out`. `pnpm scenarios` builds it first. If you run
  Playwright directly (`pnpm --filter @cogwork/scenarios scenarios <file>`), build first:
  `pnpm --filter @cogwork/desktop build`.

A window opens on the screen for each Scenario. Scenarios run one at a time.

## Look at an instance

`pnpm scenarios:open` starts one instance and keeps it open for the `cogwork-instance` MCP server.
[look-at-an-instance.md](look-at-an-instance.md) gives the steps and the limits. Do this before you write a Scenario.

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
- A Scenario writes, changes, deletes and reads a file with Node, as a person does with an editor: in a Project
  folder, below `cogwork.dataFolder` or below `cogwork.homeFolder`. It opens no database of the app. It makes
  its own folders only below `scenario/` of `cogwork.instanceFolder`.
  - `test.use({ cogworkOptions: { dataFiles: { "settings.jsonc": "{" } } })` writes files into the Data folder
    before the app starts. `homeFiles` does the same for the home folder: `{ ".zshrc": "..." }`.
  - `test.use({ cogworkOptions: { dataFolder: "home" } })` puts the Data folder at `.cogwork` in the home folder.
  - `cogwork.git(folder, ...args)` runs Git with the home folder of the instance.
  - In a live run, the home folder has links to the sign-in of the person. Do not write, change or delete at or
    below one.
  - The typedefs in `src/start-cogwork.mjs` hold the rules, and the way to read if a process runs.
- `test.use({ cogworkOptions: { env: { SHELL: "/bin/zsh" } } })` adds variables for the app, and the daemon gets
  them. With no option, `SHELL` has no value. The typedef in `src/abilities/environment.mjs` holds the rules.
- `test.use({ cogworkOptions: { programs: { without: ["git"] } } })` starts from a machine with no `git`, and
  `await cogwork.program("git", true)` puts it back. The option `path` adds folders of the home folder to the `PATH`.
  Call `cogwork.needsProgram("python3")` before a step that runs a program of the machine. The typedef in
  `src/abilities/programs.mjs` holds the rules.
- An instance starts with no editor. `await cogwork.editor({ command: "zed" })` adds one, and `fails: true` makes one
  that the system cannot start. The typedef in `src/abilities/editors.mjs` holds the rules.
- An instance lists no installed font. `test.use({ cogworkOptions: { fonts: [{ family: "Fira Code", monospace: true }] } })`
  gives the window this list, and a font to measure for each name. The typedef in `src/abilities/fonts.mjs` holds
  the rules.
- `cogwork.send("GetStatus")` sends an RPC of the daemon as a second client does, and gives the answer.
  Use it for a change that comes from a different place than the window: the CLI, an agent, a second
  client.
- `cogwork.command(["status"])` runs the `cogwork` of the app under test on the Data folder of the instance, also
  between `cogwork.quit()` and `cogwork.start()`. Use it for the words, the exit code and the questions of the CLI.
  The typedef in `src/abilities/command.mjs` holds the options and the parts of the handle.
- An instance has one clock, and it runs on from the time at the start: 16 December 2026, 10:00 UTC.
  `test.use({ cogworkOptions: { startTime: "2026-12-14T09:51:00Z" } })` gives a different start.
  `await cogwork.moveClock({ minutes: 61 })` moves the daemon, the window and the fakes forward together, and
  each timer that is then due ends one time. `cogwork.now()` gives the time.
  - The system gives a file the real time. For a line about the age of a file, set the time of the file with
    `utimes` of Node.
  - `node:timers/promises` in the daemon keeps the real time.
  - The main process of the desktop app keeps the real time, and so does the instance of a live run and of
    `pnpm scenarios:open`. `moveClock` rejects in a live run.
- Each instance has the same window, so two pictures of one state agree on each machine: a page of 1440 by 1000,
  the light colour scheme, reduced motion, the scroll bar beside the content, the locale `en-US`, the time zone
  UTC, and macOS as the platform that the window reads.
  - `test.use({ cogworkOptions: { windowSize: { width: 600, height: 1000 }, colorScheme: "dark" } })` gives a
    different size and colour scheme from the start.
  - `await cogwork.resizeWindow({ width, height })` and `await cogwork.setColorScheme("dark")` change them while the
    app runs. `setColorScheme` changes the scheme of the system, for the window and for `nativeTheme`.
  - Press `Meta` for the modifier key, and not `ControlOrMeta`: that is `Control` on Linux.
  - No option changes the locale, the time zone or the platform. The main process has the platform of the machine.
  - An instance of `pnpm scenarios:open` has only the scroll bar, the locale and the time zone of this list.
- `await cogwork.quit()` closes the app as a person does, `await cogwork.start()` starts it on the same Data folder
  with the same clock and fakes, and `await cogwork.restart()` does the two. Between the two calls, change a file,
  remove a folder or move the clock. Read `cogwork.window` again after a start.
  - `await cogwork.closeWindow()` and `await cogwork.openWindow()` hide and show the window while the app, the daemon
    and a turn run on. `await cogwork.windowShows()` tells if it shows. With "Close to hide" off, `closeWindow` ends
    the app.
  - `await cogwork.blurWindow()` and `await cogwork.focusWindow()` change the focus that the app reads, and the option
    `focused: false` starts with none. The typedef in `src/abilities/window-focus.mjs` holds the rules.
  - `await cogwork.stopDaemon("SIGKILL")` stops the daemon, which the app starts again 3 times at most in one start.
  - A step, or a Scenario that ends, saves no picture while the window is hidden or the app does not run.
- No file dialog of the system shows on the screen. Call `cogwork.chooseFiles([paths])`,
  `cogwork.chooseSavePath(path)` or `cogwork.chooseFolder(folder)` before the act that opens the dialog. A
  dialog with no answer is cancelled. `cogwork.fileDialogs()` lists the dialogs that opened. The typedefs
  in `src/abilities/file-dialogs.mjs` and `src/abilities/choose-folder.mjs` hold the rules.
- `await cogwork.systemCalls()` lists the calls that leave the window (a link, a notification). None
  reaches the machine. The typedef `Cogwork` in `src/start-cogwork.mjs` holds the kinds and the limits.
- Do not press the keys of a paste, a copy or a cut: Chromium then uses the clipboard of the person. Call
  `cogwork.paste()`, `cogwork.copy()`, `cogwork.cut()` and `cogwork.setClipboard(content)`. The typedef in
  `src/abilities/clipboard.mjs` holds the rules.
- The menu bar and a right-click menu are parts of the system, and not of the page. `cogwork.menu()` and
  `cogwork.contextMenu()` read them, and `await cogwork.clickMenuItem(["View", "Zoom In"])` clicks an item.
  `cogwork.zoom()` and `cogwork.windowState()` give what the click changed. Name only an item that the menu has on
  macOS and on Linux, and do not press its key. The typedef in `src/abilities/menus.mjs` holds the rules.
- `cogwork.failPage({ message, times })` makes the next page that the window opens throw an error, and
  `cogwork.openAddress(path)` opens a path of the router. Use them for a state that no act of a person makes:
  the error screen, and an address that is no page. The typedef in `src/abilities/page-faults.mjs` holds the
  rules.
- A Scenario file is `.mjs`, because the Playwright API uses promises and the Effect lint rules apply
  to `.ts` files.
- When a Scenario fails, its pictures, the desktop log and `network.json` are in
  `packages/scenarios/test-results/`. `network.json` lists the requests that a fake did not answer (`unanswered`)
  and the requests that the proxy refused (`refused`).

## Change the fixture

[fixture.md](fixture.md) tells how to add an ability to the object `cogwork`, and how to write a test of this
package that starts an instance.

## Prove a change

`pnpm scenarios:prove` runs one Scenario on the app of the base commit and on the app of the head commit.
[prove.md](prove.md) gives the command, the exit codes, the proof file and the CI job.

## The states of a UI prototype

A prototype Scenario saves one picture of each state of a UI prototype, and a built screen is compared
with it. [prototype-states.md](prototype-states.md) gives the commands, the parts of an entry, and what
makes a picture the same on each run.

## Run a journey on a real Harness

`pnpm scenarios:live` runs one long Scenario on a real Harness CLI, with real model calls and the sign-in of the
person. [live-run.md](live-run.md) gives the command, the instance, the result, and the rules for a journey that can
pass on a real model.

## What a Scenario cannot do yet

- **Drive a Connection other than GitHub.** No Scenario does it.
- **Replay recorded CLI output.** The fake CLIs print fixed output. No command records the output
  of a real CLI.
