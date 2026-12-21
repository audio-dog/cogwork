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
  "Prototype States" runs them when the desktop app, this package, `packages/ui` or the lockfile
  changes, and it uploads the pictures.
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

## What a Scenario cannot do yet

- **Start a Run from a Trigger other than a failed check.** `failed-check-starts-a-run` starts one
  through GitHub. Linear has no fake, and no Scenario drives a Connection other than GitHub.
- **Replay recorded CLI output.** The fake CLIs print fixed output. No command records the output
  of a real CLI.
