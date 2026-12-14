# 0047 — An agent reads and writes Work item relations with a Tool

- **Status:** accepted
- **Date:** 2026-12-07
- **Amends:** ADR [0042](./0042-an-mcp-server-reaches-a-run-only-through-its-read-tools.md), engine ADR
  [0019](../../packages/engine/docs/adr/0019-full-runs-act-on-github-with-the-connection-token.md)
- **Builds on:** the direction of the wayfinder map
  [#1510](https://github.com/audio-dog/cogwork/issues/1510) and the pilot of ADR
  [0045](./0045-the-agent-places-its-pull-request-in-a-stack-with-engine-tools.md): what the Engine
  does before and after a Run becomes a Tool that the agent calls during the Run.
- **Decided in:** [#1649](https://github.com/audio-dog/cogwork/issues/1649), with the maintainer.
- **Amended by:** ADR [0052](./0052-a-thread-has-one-permission-mode-and-each-harness-enforces-it.md)
  (2026-12-10). The `read-only` Permission profile goes, and no mode takes its place. The Tool and
  the rule that the instructions hold the limits stand. The parts below that name a `read-only`
  Operation describe the code on `main` and change with the build.
- **Amended by:** ADR
  [0054](./0054-an-mcp-server-gives-all-its-tools-and-a-cogwork-tool-keeps-the-permission-mode.md)
  (2026-12-10). The tool lists of an MCP server go, so an Operation does not name MCP write tools.
- **Amended by:** ADR [0057](./0057-an-agent-uses-a-general-tool-first-and-output-actions-go.md)
  (2026-12-14). The decision stands: the agent decides each relation and writes it during the Run,
  and the tracker is the authority. The mechanism changes. The relation Tool becomes a Skill that
  gives the procedure, and the agent writes with `gh` on GitHub and with the Linear MCP server on
  Linear. The filing Tool goes: the agent files a Remaining-work ticket with the same general
  tools and sees its number. This answers the first open point.

## Context

The Implement Run of #1643 filed #1646 for work that it did not do. #1646 builds on the pull request
of #1643, which was not merged, but #1646 got no "blocked by" relation. Triage then gave it
`ready-for-agent`, and the _Issue is not blocked_ filter let it start from `main` before its blocker
merged. #1643 and #1640 had the same gap: their pull requests were in one stack, but the items had no
relation. A person added the three relations by hand.

These facts come from the code and the Control store on 2026-12-07:

- **No part of Cogwork writes a relation.** The Engine reads blockers for the Trigger filters (ADR
  [0044](./0044-a-blocked-work-item-starts-on-the-stack-of-its-blockers.md)). No issue action or
  Engine tool adds or removes one.
- **Implement cannot reach the ticket that it files.** The Engine files a **Remaining-work ticket**
  after the Run, from the `remaining-work` answer and the `create-issue` Output action. The agent
  never sees the ticket's number.
- **Triage has no write path.** A `read-only` Operation gets no Connection token, and the Tool gate
  gives it only MCP read tools (ADR 0042). The Linear Plugin lists only read tools. Engine ADR 0019
  forbids a write to another item.
- **A Triage Trigger can wait for blockers.** One custom Triage Workflow has the _Issue is not
  blocked_ filter, so a blocked Remaining-work ticket is not triaged until its blockers close. The
  triage instructions say "Rate readiness, not timing".

The cause is the shape that ADR 0045 removed for stacks: the Engine acts after the Run, and nothing
in the Run can see or correct what it does.

## Decision

**The agent decides each relation, and a Tool writes it.** The tracker is the authority.

### Tools

- **A relation Tool** lists, adds, and removes the relations of a Work item, for each kind that the
  tracker has: blocking, related, duplicate, and sub-issue. A kind that a tracker does not have is a
  typed failure that the agent reads as data. An add of a relation that exists, or a remove of a
  relation that is not there, is a success with no change.
- **A filing Tool** files a Remaining-work ticket during the Run, with `needs-triage`, and returns its
  identifier. The agent then writes the ticket's relations with the relation Tool. The
  `remaining-work` question and its `create-issue` action leave the Implement Workflows.
- **The shell and MCP are the fallback.** When a Tool fails, the agent can use `gh` on GitHub or the
  Linear MCP tools on Linear.
- **The Engine does not check the relations after the Run.** The next reader is the tracker, and
  Triage reads each new item.

### What the agent may do

The maintainer decided these on 2026-12-07:

1. **Every kind of relation is in scope.** Only blocking changes when an item can start; the other
   kinds are context.
2. **Cogwork does not limit the items.** An agent can write a relation on any item, also on an item in
   another repository, because a real dependency can cross repositories. The Workflow author's
   instructions hold the limits.
3. **An agent can add and remove relations.** A wrong blocker is common, and a Run that can only add
   leaves it for a person.
4. **The agent chooses the relations of a Remaining-work ticket.** The Engine adds none
   automatically, because some remaining work does not build on the item that filed it. The
   ticket's body names the item that it came from.
5. **Triage checks the relations of every item that it triages,** not only of Remaining-work tickets.
   A blocker does not lower the disposition.
6. **A Workflow author can give a `read-only` Operation the relation Tool, a Connection, and named MCP
   write tools.** `read-only` means "does not change the checkout". It does not mean "does not write to
   the tracker".
7. **Each Run states each relation that it added or removed, with the reason:** Triage in its
   proposal comment, and Implement in the Decisions section of the pull request body.

### When it is built

The build waits for the plan that comes out of map #1510: the Workflows spec
([#1538](https://github.com/audio-dog/cogwork/issues/1538)) folds in this decision. The Tool catalog
and the shape of a Tool failure come from [#1527](https://github.com/audio-dog/cogwork/issues/1527),
and the wider rule for what an agent may do comes from
[#1524](https://github.com/audio-dog/cogwork/issues/1524).

## Considered Options

- **A Workflow action that writes the relations after the Run, from the agent's answer.** Rejected:
  it is a decision that the Run cannot see or correct, which is the shape that ADR 0045 removed.
- **Only blocking relations.** Rejected by the maintainer: the Engine reads only blocking, but the
  other kinds are real context, and no reason limits a Tool to one kind.
- **The Engine limits the agent to the item that it acts on, and to its Workspace.** Rejected by the
  maintainer: the Workflow author writes the limits, and a dependency can be in another repository.
- **Add only.** Rejected by the maintainer: a wrong relation is common.
- **The Engine always makes a Remaining-work ticket blocked by the item that filed it.** Rejected: a
  blocker that the work does not need puts the ticket on a stack and makes it wait for review.
- **Triage changes to the `full` profile.** Rejected: Triage needs to write to the tracker, not to
  change the checkout.
- **The agent writes with `gh` only, with no Tool.** Rejected: the Tool is the normal path, and the
  shell is the fallback (ADR 0045, rule 4).

## Consequences

- **ADR 0042 changes in one part:** "A `read-only` Run gets only read tools" becomes "a `read-only`
  Run gets read tools, and the write tools that its Operation names". The server's file still lists
  each write tool that a Run may use, and the Tool gate still enforces the list.
- **Engine ADR 0019 changes in two parts:** a Run can write relations to other items, and an Operation
  that is not `full` can have a Connection.
- **The bundled templates and the bundled Operating instructions change:** the triage, implement, and
  stacked implement packages, `issue-workflow-catalog.ts`, and the stacked templates.
- **The custom Workflows in the Control store change too.** Their instructions are inline, so a change
  to the bundled packages does not reach them. The plan of map #1510 includes a `ready-for-human`
  ticket to move the custom Workflow instructions and settings to the new Tools: the relation rules,
  the Tool grants, the fallback Connection for Triage, the removal of `remaining-work`, and the removal
  of the _Issue is not blocked_ filter from the Triage Trigger.
- **The agent's writes show as the person's,** because the Connection's token is the person's
  identity (engine ADR 0019). A relation on an item in another repository therefore comes from the
  person's account.

## Open points

- Whether the relation Tool and the filing Tool are Engine tools or Cogwork Tools of the new catalog
  (#1527).
- How a person sees relation writes across Runs, apart from each Run's own report.
