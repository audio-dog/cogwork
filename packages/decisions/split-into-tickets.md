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
  `<!-- decisions:serves -->` part of the body. Nobody edits that part.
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
2. **Check the cover.** Run `pnpm decisions report` (not `--spec`: that mode reads no ticket, and not the
   exit code: the exit code is 0 only when the whole rework is built). Done when the report shows no
   finding in these groups:
   - "In a spec, and in no build ticket";
   - "A build ticket names no ID, or an ID that no row has";
   - "A printed view does not agree with its rows".
     A finding in "In a spec, and in no build ticket" is a ticket to write or to extend.
3. **Quiz the maintainer** with `/to-tickets` step 7. Show the list of rows that each ticket serves.
4. **Publish** with `/to-tickets` step 8. Use the issue body of the skill, with these sections: What to
   build, Acceptance criteria, the `Serves:` line, the body part that `print` writes, and the planning
   notes. Label each ticket `ready-for-agent`.
5. **Run `pnpm decisions print`** after publishing, so each ticket body has its view. Then run step 2
   again: it must show no finding in the three groups.

Done when step 2 shows no finding in the three groups, each ticket is published as a sub-issue of the
spec ticket, and each blocking edge is native.
