# Build a ticket

The rules for an agent that builds a build ticket of a spec. They add to the Run's own instructions. The
words, the keys and the proof names are in [AGENTS.md](AGENTS.md) (this package). The commands and the
live-run rules are in [`packages/scenarios/AGENTS.md`](../scenarios/AGENTS.md).

This file is temporary. It goes with this package (AGENTS.md, "This package is temporary").

## Proof

1. **One Scenario step for each acceptance line that the ticket serves** (DC-12). The step ID is the line
   ID, and the step saves a picture. A feature that the ticket serves whole has a tag `@<feature ID>` on
   its Scenario. A Scenario with no step for a served line fails CI.
2. **A fourth reviewer with a clean context.** The engine starts three reviewers (LOCAL-GATE), not four.
   So the agent starts this one itself, as a fresh-context subagent. It gets the acceptance lines, the
   Scenario and the pictures, and not the code. For each line it says whether the check and the picture
   show the line (DC-13). It writes the answers into the pull request body, in a part named "Line
   review". The schema has no kind for this result yet (DS-17 of
   [#1768](https://github.com/audio-dog/cogwork/issues/1768#issuecomment-7852699505)), so the script does
   not read it.
3. **A prototype row of words or of layout** (a row of the kind `prototype-item` with `aspect` `words`
   or `layout`) needs a picture compare that agrees (DC-15).
   - The built screen's Scenario saves its picture with `cogwork.capture("<state ID>")`. The state ID is
     the ID of the prototype state. It sets the same clock as the prototype harness
     (`packages/scenarios/src/prototype-states.mjs`, `clockAfter`).
   - The prototype picture comes from a run of `pnpm scenarios:states` on the base commit. It is the
     artifact "Prototype States" of CI, kept 7 days, or a local run with `--output=<folder>`. Take it
     from the base commit: the same pull request deletes the prototype.
   - The reviewer of step 2 compares the two pictures of each state, with a small tolerance, and writes
     a result `{ "kind": "picture-compare", "row": "<ID>", "agrees": true|false }` into
     `docs/decisions/results/*.json`, in the pull request that holds the change.
   - `agrees: false` means the row is not built. Fix the screen and compare again. A row whose compare
     does not agree stays open in the report.
4. **A deletion row** is proved by its structure check, as [split-into-tickets.md](split-into-tickets.md)
   says.

## Build

- **Start from the prototype component (DC-16).** Move the component to its feature folder, connect it
  to real data, and keep its spacing, its layout and its features. Use the parts of `packages/ui`. Do not
  write a part that `packages/ui` already has.
- **A real model call is allowed while you build** (DC-11). No test, no Scenario of `pnpm scenarios`,
  and no CI job makes one. The fake CLIs are used in CI.

## Live run of a journey

The last feature of a journey merges in its own pull request. Then the agent that merged it runs the
journey once for each Harness, on `main`, with the commands of
[`packages/scenarios/AGENTS.md`](../scenarios/AGENTS.md) ("Run a journey on a real Harness"):

```sh
pnpm scenarios:live packages/scenarios/src/<journey>.scenario.mjs --harness codex
pnpm scenarios:live packages/scenarios/src/<journey>.scenario.mjs --harness cursor
pnpm scenarios:live packages/scenarios/src/<journey>.scenario.mjs --harness claude-ramp-router
```

- **The Claude Code run uses `claude-ramp-router` until 2027-01-01** (`packages/scenarios/AGENTS.md`).
  Its entry is `"harness": "claude-code"` with `"authentication": "ramp-router"`, and `pnpm decisions
  report` stops counting it on 2027-01-01.
- **Each run writes its entry** to `docs/decisions/results/<journey ID>.json` ("The result" in
  `packages/scenarios/AGENTS.md`): the commit, the date, the CLI version and `passed`. Run the journey
  on `main`, after the merge: a pass counts only on a commit whose history holds each merged pull
  request of the features of the journey. Commit the changed files in a pull request of their own,
  merged into `main`. A `failed` run writes `passed: false`, and the agent reads the events of the Run
  (`packages/scenarios/AGENTS.md`, "A failed run") before it reports the cause on the journey's ticket.
  A `not-run` run writes no entry: the journey stays open in `pnpm decisions report`, and the agent
  says so on the journey's ticket.
- **A live run needs the sign-in of the person.** An agent that does not have it reports "not run" and
  does not start a sign-in (`packages/scenarios/AGENTS.md`).

Done when `pnpm decisions report --pull-request <number>` reports no finding for the rows that the
pull request serves, and the pull request body has the Line review and the verdict of each proof.
