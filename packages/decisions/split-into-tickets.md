# Split the spec into build tickets

The procedure for the ticket split of a spec. It runs after the spec is complete (see
[write-a-spec.md](write-a-spec.md)). It keeps the steps of `/to-tickets`, from
`~/.claude/skills/to-tickets/SKILL.md`, and adds the rules below. Read [AGENTS.md](AGENTS.md) for the
words, the keys of a row and the `Serves:` line.

This file is temporary. It goes with this package (AGENTS.md, "This package is temporary").

## Rules that `/to-tickets` does not have

- **Each build ticket has a `Serves:` line** (DS-07). A ticket that builds a part of a feature names its
  acceptance lines. A ticket that builds the last part of a feature also names the feature: then the
  ticket serves the feature row, its `bears` rows and its acceptance lines, and the proof of each is
  its own to show. A feature whose lines are split over tickets is served whole only by the last one.
- **A journey is served by the ticket that merges last among its features.** That ticket names the
  journey ID, and its Scenario tags the journey with `@<journey ID>`. Without it, the journey stays in
  "In a spec, and in no build ticket".
- **The body gets the printed view.** `pnpm decisions print` writes the rows into the
  `<!-- decisions:serves -->` part of the body. Nobody edits that part. For a feature, the part holds
  what the feature does in t3code, its files of t3code, its acceptance lines, and each row in its
  `bears` with its words. So the ticket holds each decision in full, and no agent follows a link to
  find one. The part also holds:
  - the proof that the ticket owes, by kind, with the picture compares. Do not write a list of proof
    by hand;
  - "Also of <IDs>" after a row or a file that a feature of a different ticket has also, and the list
    of those features (above six features: the count, and no list). For a picture compare of a row
    that a second ticket builds a part of, the proof list says that the ticket of the last part writes
    the result;
  - each rule that no feature lists. A rule for a part of the build (the patches, one package) is in
    the `bears` of the features that it is about, and `print` writes it only into their tickets.
- **A blocker says what it gives.** The body has a list "Blocked by", also when the edges are native.
  Each item names the ticket and what the ticket gives to this one:
  `- 03: The thread list. Gives: the shelves Working, Snoozed and Settled, and the menu of a card.`
  To find the blockers, list each thing that the acceptance lines and the rows of the ticket use and
  that the ticket does not build: a screen, a control, a command, a store, an ability of a Scenario.
  Each thing is in the `Gives:` of a blocker, or it is on the base commit and the planning notes name
  its path. A row of the ticket whose code a different ticket builds makes that ticket a blocker.
  `report` shows a blocker that has no `Gives:`. Name the ticket that gives a thing in the list "Blocked by" also when it
  is a blocker of a blocker (the native edge goes to the direct blocker): the builder reads only its own ticket, and cannot know what an earlier ticket
  gave.
- **A ticket decides nothing.** A choice that the rows leave open is not made in a draft: a draft that
  says "as t3code does" for a thing that its writer did not read in t3code gave a builder a wrong fact.
  Write the choice as an assumption of the area, link it, and then write the ticket.
- **A ticket for a part says the other parts in words.** "What to build" says what this ticket builds
  of the feature, and what each other ticket of the feature builds: the control, the state, the
  command, and not a range of IDs. Where two tickets build one control (a shelf, a menu), each one says
  which builds it first. `print` adds the seam to the ticket: each line of the feature that a
  different ticket builds and that cites a row of this ticket, with its words and its ticket.
- **A ticket that builds no screen has the line `Screen: none`,** next to its `Serves:` line: engine
  code, a Tool, a setting with no control. `print` then asks it for no picture compare, and writes no
  rule for a screen into it. A row of words or of layout needs one ticket that builds the screen:
  `report` shows the row when only tickets with `Screen: none` name it.
- **A shared row names its part.** A row of words or of layout can cover a whole screen, and a ticket
  builds a part of it. The draft has one line for each such row: what this ticket builds of it, and
  which ticket builds the rest. A row of which the ticket builds nothing is not in its `Serves:` line:
  it goes to the ticket that builds the thing.
- **The effect of a command is tested where the command is built.** A row that a blocker proved can
  give an effect to a command of this ticket (settle stops the Harness process). The ticket adds a
  test of that effect, and the draft names it.
- **The first ticket of a command builds the full command**, with its refusals, also when a later
  ticket has the acceptance lines of the refusals. **Each stored field has one ticket that writes it**,
  and the item of that ticket in each list "Blocked by" says so.
- **A control whose action a later ticket builds** is enabled, shows its tooltip, and does nothing at a
  click. The draft says which controls these are.
- **A range of numbers with room.** Give the tickets of an area a range that the count cannot reach. A
  limit of the count joins two features in one ticket, and leaves a ticket above the size that
  `check-tickets.mjs` permits.
- **The abilities of a Scenario come first.** List what the acceptance lines need from a Scenario and
  `packages/scenarios` does not have: data that the Scenario seeds, a clock that the Scenario moves, a
  turn of a fake Harness that waits, asks or calls a Tool, a fake GitHub that merges a pull request.
  One ticket gives each ability, and it blocks each ticket whose lines need the ability.
- **A ticket is a draft first.** Write each ticket as a file `<n>-<slug>.md` in a folder outside the
  repository (`.scratch/spec-<ticket>/tickets` of the main checkout): the printed body of a ticket can
  be above the limit of the commit hook. `pnpm decisions print --drafts <folder>` writes the printed
  part into each draft, and nothing on GitHub.
- **Each row gets a ticket.** A ticket serves each row that a build makes: also a row with no proof of
  its own, and a row that bears on no feature. Such a row is in a `rows` part of the spec, and a ticket
  names its ID in the `Serves:` line.
- **A ticket fits in an issue.** The body with its printed part has 65,536 characters at most. Split a
  feature that is larger: one ticket names a part of its acceptance lines and the rows that they cite,
  and the last one names the feature (see "Each build ticket has a `Serves:` line"). `print` writes into the last ticket only
  what no other ticket names, and a line with the ticket for the rest.
- **A ticket for a screen starts from a prototype component (DC-16).** The planning notes name the
  component under `apps/desktop/src/renderer/src/` that the ticket starts from, and the parts of
  `packages/ui` that it uses. No script reads this.
- **Deletion rows go to the ticket that replaces the system.** The rows come from
  [`docs/spec/rework-deletion-list.md`](../../docs/spec/rework-deletion-list.md) and its parts. The
  ticket that builds a screen serves the rows of that screen: its route file if it is the last screen of
  the route, and its components, fixture stores and prototype Scenarios as the prototype tables group
  them. The ticket that builds the last prototype Scenario serves the rows of the CI workflow
  `prototype-states.yml`, the Playwright project `prototype-states`, the scripts `scenarios:states`, and
  the two lists in `docs/spec/`. The rows of the list are the source: a file that a row names must be
  served by a ticket.
- **The proof of a deletion row is a structure check** (`configs/lint/tests/`, title with the ID). It
  passes only when the paths are gone. So CI refuses a pull request that leaves a prototype file.
- **Blocking edges are native.** Add each edge with the command of
  [docs/agents/issue-tracker.md](../../docs/agents/issue-tracker.md), which takes the blocker's database
  ID. Do not write blocking only in the body.
- **Sub-issues.** The spec ticket is the parent: make each ticket a sub-issue of it, as
  [docs/agents/issue-tracker.md](../../docs/agents/issue-tracker.md) says. Do not close or change the
  spec ticket or the map.

## Steps

1. **Run `/to-tickets` steps 1 to 6** on the rows of the spec, with the rules above. The slices, the
   touch sets, the estimates and `check-tickets.mjs` are the skill's.
2. **Check the cover of the drafts.** Run `pnpm decisions print --drafts <folder>`, then
   `pnpm decisions report --drafts <folder> --spec <spec>`, or
   `pnpm decisions area <slug> --stage tickets --drafts <folder>` for one area.
   `pnpm decisions areas --drafts <folder>` shows the stage at which each area stops. Done when the report
   shows no finding in these groups:
   - "In a spec, and in no build ticket";
   - "A build ticket names no ID, or an ID that no row has";
   - "The body of a build ticket is too large for an issue";
   - "A build ticket does not say what a blocker gives";
   - "A printed view does not agree with its rows".
     A finding in "In a spec, and in no build ticket" is a ticket to write or to extend.
3. **Read each draft as the agent that builds it.** Start one new agent for each draft, with the draft
   and no other text of this work. It lists each place where it would guess: a thing that the ticket
   needs and does not give, two rows that disagree, a line that no Scenario can run. A place where a
   row is silent and a file of t3code gives the answer is not a guess (CD-07). Correct the spec or the
   draft for each guess, then run step 2 again. Done when a second set of new agents finds no guess of
   these kinds: a blocker that does not say what exists, a thing of a different feature that the ticket
   seems to ask for, a proof that the ticket does not name, a line that no Scenario can run.
4. **Quiz the maintainer** with `/to-tickets` step 7. Show the list of rows that each ticket serves.
5. **Publish** with `/to-tickets` step 8. Use the issue body of the skill, with these sections: What to
   build, Acceptance criteria, the `Serves:` line, the body part that `print` writes, and the planning
   notes. Label each ticket `ready-for-agent`.
6. **Run `pnpm decisions print`** after publishing, so each ticket body has its view. Then run
   `pnpm decisions report` (not `--spec`: that mode reads no ticket, and not the exit code: the exit
   code is 0 only when the whole rework is built).

Done when step 6 shows no finding in the five groups, each ticket is published as a sub-issue of the
spec ticket, and each blocking edge is native.
