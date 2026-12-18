# Scenarios — agent guide

A Scenario is a Playwright test (`src/*.scenario.mjs`) that starts the built desktop app on a new
Data folder and drives its window. Use a Scenario to prove a change in the real app. Use
`pnpm scenarios:open` to look at the app when no person started it.

```sh
pnpm scenarios                                                    # build the app, run all Scenarios
pnpm scenarios:prove packages/scenarios/src/<name>.scenario.mjs --base main   # prove one change
pnpm scenarios:open                                               # build the app, open one instance
```

## What an instance is

`prepareInstance` in `src/instance.mjs` makes one instance. The `cogwork` fixture in
`src/cogwork.mjs` uses it to start one instance for each Scenario and to remove it after.
`pnpm scenarios:open` uses the same function. The instance has its own Data folder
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
  turns of the fake `claude` end with that result; `result: null` ends a turn with no result.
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
- A Scenario file is `.mjs`, because the Playwright API uses promises and the Effect lint rules apply
  to `.ts` files.
- When a Scenario fails, its pictures and the desktop log are in `packages/scenarios/test-results/`.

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

## What a Scenario cannot do yet

- **Start a Run from a Trigger other than a failed check.** `failed-check-starts-a-run` starts one
  through GitHub. Linear has no fake, and no Scenario drives a Connection other than GitHub.
- **Replay recorded CLI output.** The fake CLIs print fixed output. No command records the output
  of a real CLI.
