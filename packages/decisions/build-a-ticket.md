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
   review". Then it gets the part "Reference", the named files of t3code and the diff. It lists each
   thing that those files do for the feature, that the build does not do, and that no row of the ticket
   cuts. The agent builds each one, or names the row that cuts it. The schema has no kind for this result yet (DS-17 of
   [#1768](https://github.com/audio-dog/cogwork/issues/1768#issuecomment-7852699505)), so the script does
   not read it.
3. **A prototype row of words or of layout** (a row of the kind `prototype-item` with `aspect` `words`
   or `layout`) needs a picture compare that agrees (DC-15).
   - The built screen's Scenario saves its picture with `cogwork.capture("<state ID>")`. The state ID is
     the ID of the prototype state. It sets the same clock as the prototype harness
     (`packages/scenarios/src/prototype-states.mjs`, `clockAfter`).
   - The prototype picture comes from the base commit: the pull request of the deletion row deletes the
     prototype. The CI workflow "Prototype States" makes it, and it runs only when you start it. First
     look for a run whose title has the SHA of the base commit; its artifacts are kept 7 days. If there
     is none, start one:

     ```sh
     base=$(git merge-base origin/main HEAD)
     gh run list --workflow prototype-states.yml --json databaseId,displayTitle,conclusion --jq ".[] | select(.displayTitle | endswith(\"$base\"))"
     gh workflow run prototype-states.yml -f commit="$base"
     gh run download <run ID> --dir <folder>
     ```

     A local run of `pnpm scenarios:states` on the base commit gives the same states.

   - The reviewer of step 2 compares the two pictures of each state, with a small tolerance, and writes
     a result `{ "kind": "picture-compare", "row": "<ID>", "agrees": true|false }` into
     `docs/decisions/results/*.json`, in the pull request that holds the change.
   - A row can be of more than one ticket: the proof list of the ticket says so. Then the reviewer
     compares the part that this ticket builds, and says in the pull request which part agrees. The
     ticket that builds the last part writes the result.
   - `agrees: false` means the row is not built. Fix the screen and compare again. A row whose compare
     does not agree stays open in the report.
4. **A deletion row** is proved by its structure check, as [split-into-tickets.md](split-into-tickets.md)
   says.

## Build

- **Read the files of t3code that the ticket names, before you write code.** The printed part of the
  ticket lists them under "Files of t3code to read before the build", as paths in `.repos/t3code`.
  Where no row of the ticket decides a thing, the feature does it as those files do (CD-07), with the
  words of t3code (CD-08). Where a row decides it, the row wins (CD-06). Follow a call out of the named
  files when the feature needs it.
- **Build the features of the ticket, and no other.** A row or a file with "Also of <IDs>" is also of
  the features that the list below the rows names. Above six features, the mark gives the count and
  the list does not name them. Build from it only the part that is
  about a feature of this ticket. Do not build a control, a state or a command of a different feature.
- **Use what the blockers give.** The list "Blocked by" says what each blocker gives. When the ticket
  needs a thing that no blocker gives and the base commit does not have, do not build it: report that
  the ticket is blocked, and name the thing.
- **Say what you took.** The body of the pull request has a part "Reference". It has one line for each
  named file: the path in code marks, and what the build took from it, or the row that changes it. The path
  is the path that the ticket prints, with `.repos/t3code/` before it or not. Add a line for
  each file that you read and that the ticket does not name. `pnpm decisions report --pull-request`
  fails for a named file that the body does not have.

  ```md
  ## Reference

  - `apps/web/src/components/CustomSnoozeDialog.tsx`: the presets, the custom time and the limits, as they are.
  - `packages/contracts/src/orchestrationV2.ts`: `thread.snooze`; the wake on an approval is LP-71.
  ```

- **Start from the prototype component (DC-16).** Copy the parts that the ticket builds into the
  feature folder, without the mock data, connect them to real data, and keep the spacing, the layout
  and the features. The prototype file stays: other prototype routes import it, and the ticket of its
  deletion row removes it. Use the parts of `packages/ui`. Do not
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
