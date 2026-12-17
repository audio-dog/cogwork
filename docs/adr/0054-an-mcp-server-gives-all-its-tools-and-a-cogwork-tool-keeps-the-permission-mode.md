# 0054 — An MCP server gives an agent all its tools, and a Cogwork Tool keeps the Permission mode

- **Status:** accepted
- **Date:** 2026-12-10
- **Decided in:** [#1524](https://github.com/audio-dog/cogwork/issues/1524), with the maintainer. The
  resolution comment on that ticket has the table of decisions (AM-01 to AM-14) and each fact with
  its source.
- **Replaces:** the decision of ADR
  [0042](./0042-an-mcp-server-reaches-a-run-only-through-its-read-tools.md) that a server's file
  lists the tools that a Run may call.
- **Amends:** ADRs [0038](./0038-a-subagent-runs-as-a-tanstack-agent-that-an-engine-tool-starts.md),
  [0047](./0047-an-agent-reads-and-writes-work-item-relations-with-a-tool.md),
  [0050](./0050-a-project-can-have-a-settings-file-and-its-commands-are-offers.md) and
  [0052](./0052-a-thread-has-one-permission-mode-and-each-harness-enforces-it.md).
- **Builds on:** ADRs
  [0048](./0048-the-chat-is-the-main-interface-and-the-engine-gives-the-agent-tools.md),
  [0052](./0052-a-thread-has-one-permission-mode-and-each-harness-enforces-it.md) and
  [0053](./0053-the-end-of-a-turn-is-not-the-end-of-the-work.md).
- **Amended by:** ADR [0057](./0057-an-agent-uses-a-general-tool-first-and-output-actions-go.md)
  (2026-12-14). The merge Tool and the review Tool go: an agent merges a pull request and submits a
  review with `gh`, so the Permission mode of the thread applies to them on each Harness, and the
  consequence "the merge Tool and the shell differ on Claude" goes. The checks inside a Cogwork
  Tool stand for the Tools that stay.
- **Changes:** the glossary terms **Tool gate** and **Subagent runner**. Their entries have a dated
  note. Each mechanism stays on `main` until the build ticket that deletes it closes.
- **Amended by:** ADR
  [0071](./0071-cogwork-gives-a-harness-four-things-and-reads-no-agent-file-of-the-person.md)
  (2026-12-16). No Engine-owned endpoint stays for the vendor token. The Tool gate goes, with its
  list of six MCP methods, and a Harness calls the MCP server of a vendor directly. A child thread
  has no time limit of its own: the 10-minute limit goes with the Subagent runner.

## Context

ADR 0052 decided that Cogwork holds no rule about what an agent may do, and that the person's own
Harness configuration applies, MCP servers included. It left one point open: what an MCP server and
a Cogwork Tool may do.

- The Tool gate passes only the tools that a server's file lists. The six Plugin files list read
  tools only, so no Run can call a write tool of these servers (read in source). After ADR 0052, a
  server from the person's own Harness configuration gives all its tools, so the lists limit only
  the copy that Cogwork manages.
- The research note of [#1517](https://github.com/audio-dog/cogwork/issues/1517) found that the
  lists stopped no useful work and no harmful action.
- t3code (read in source at `61ee644f`) has no list of tools for an MCP server: a server has a
  switch and a transport. But the tools of t3code itself check the Permission mode of the thread
  that calls them.

The maintainer's direction: Cogwork is a general tool, as t3code and the Harnesses are. A person who
wants a limit sets it in settings or in instructions. The code holds no filter and no list of
exceptions.

## Decision

### An MCP server that is on gives all its tools

The tool lists of a Plugin MCP server go, and Cogwork filters no tool of an MCP server. This applies
to a chat thread and to a Workflow Run. A person who wants a limit turns the server off for the app
or for a Project, writes a permission rule in the Harness, limits the token at the vendor, or writes
an instruction.

The Tool gate has a second job: it holds the vendor token and reads a new one for each call. That is
not a rule on the agent. [#1532](https://github.com/audio-dog/cogwork/issues/1532) decides if an
Engine-owned endpoint stays for that job.

### A Cogwork Tool keeps the Permission mode of its thread

These are checks inside a Tool (ADR 0052). They keep the mode that the person chose true.

- A Tool that changes the settings of Cogwork works only for a thread in Full access that is not in
  plan mode. With this check, an agent adds, changes and removes an MCP server (feature MS-10b).
- No Tool gives an agent more than the Permission mode of its thread. A Tool that starts a thread,
  sends a message to a thread, or answers the agent question of a thread refuses a target with a
  broader mode.
- No Tool changes a Permission mode or the default mode. This is an exception to the rule "a Tool
  for each feature".

### An approval request and an offer are for a person

- An agent cannot answer the approval request of a second thread (feature AQ-14 is Never). The
  person chose a mode that asks the person. An agent can answer an agent question (AQ-13).
- An agent cannot turn on an offer of the settings file of a Project (ADR 0050). An agent in Full
  access can save its own Project action with the settings Tool.

### Which Tool calls ask the person

Each Harness applies its own rule to a call of a Cogwork Tool. Cogwork does not make the Harnesses
the same.

- Claude gets an allow rule for the Cogwork Tools, so a call does not ask in any mode (t3code, read
  in source).
- On Codex, the rule of Codex for an MCP tool applies. Below Full access, a tool that is not
  read-only asks, unless it is not destructive and not open-world (read in Codex source at
  `30c23de` and at `rust-v0.176.0`). The complete path did not run;
  [#1718](https://github.com/audio-dog/cogwork/issues/1718) runs it.
- One Tool asks by itself: below Full access, a push that runs local Git hooks asks each time
  (AQ-07).

An agent merges a pull request and submits a review with a Tool (feature SC-11b). The Tools check
the capability of the host, the write access of the account for a review, and that the head did not
move. They have no mode check and no rule about the author of the pull request: GitHub owns those
rules.

### A thread that an agent starts

The child gets the same Cogwork Tools as its parent. Its only limit is the Permission mode. The
depth and count limits of the Subagent budget go. Work that an agent starts is the choice of the
person who started that agent, so Cogwork adds no confirmation and no cap. The agent question of a
child goes to its parent agent, which answers it or passes it to its person.

### A Run with no person

- **Before the start.** The Workflow author marks the MCP servers that an agent step requires. A
  required server that is not ready stops the start, and the person sees the cause (**MCP server
  readiness**). A server that is on but not required does not stop the Run.
- **During the Run, the agent needs a person.** An agent question, a secret request, a Git hooks
  request, and the mark "needs the person" make the Run wait, as an approval request does (ADR
  0052). Cogwork has no setting that fails the Run in place of the wait.
- **During the Run, a required server fails.** The Engine does not stop the Run. The agent sees the
  failure and reports it with the result Tool (ADR 0053).

### What the person sees and changes

The Permission mode picker and the default mode; and the Settings page for MCP servers, with the
servers of one Project and the list "Found in your agents". Cogwork reads the Harness configuration
of the person and never writes it. A switch for one thread and a list of the tools of a server are
Later.

## Considered options

- **Keep the tool lists for the Plugin servers.** Rejected by the maintainer, and by **A rule lives
  in the system that owns the thing**: the lists are a filter in code that the person did not set.
- **A Cogwork Tool call never asks, on each Harness.** Rejected: Cogwork does not emulate a mode
  (ADR 0052).
- **An agent in Full access turns an offer on.** Rejected: an approval lets Cogwork run that text,
  so only a person gives one. t3code has the same rule for its worktree layout commands.
- **The Engine fails a Run when a call to a required server fails.** Rejected: the agent sees a
  failure and can correct it (ADR 0048).
- **A setting "fail and do not wait".** Not in this decision. The time limit of a Run, and whether a
  Run that waits holds a scheduler slot, go to
  [#1528](https://github.com/audio-dog/cogwork/issues/1528).

## Consequences

- **The maintainer accepts this risk.** A Run that a Trigger starts can call each tool of each MCP
  server that is on. It can send a Slack message, delete a Notion page, and spend Magic Patterns
  credits.
- **An agent that delegates in a loop spends until a person stops it.** The controls of the person
  are Stop, the Subagents tab, and the Usage page.
- **The merge Tool and the shell differ on Claude.** In Supervised, `gh pr merge` in the shell asks
  and the merge Tool does not.
- **An agent in Full access can save a Project action that has the same text as an offer.**
- **ADR 0047 changes in one part.** An Operation does not name MCP write tools, because no list
  holds them.
- **Deletion is part of the build.** The ticket that removes the tool lists deletes the six lists,
  the filter, and their tests in the same change. The same applies to the Subagent budget.
