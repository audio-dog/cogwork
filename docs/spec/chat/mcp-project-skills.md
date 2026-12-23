# MCP servers of a Project, the Cogwork Tools in a session, plugins and Skills

This area is about what an agent has when its session starts. A person gives an MCP server to the
agents of one Project, or takes it away from them. Cogwork gives each session its own Tools, and the
Skills that it ships. A plugin that the person installed in a Harness loads with that Harness. The `/`
menu of the composer shows the Skills to the person.

The Settings page of the MCP servers, and the Tool with which an agent changes them, are in
`mcp-settings-agent.md`. The `$` menu and the commands of the `/` menu are in
`composer-commands-drafts.md`. Each Cogwork Tool is with the feature that it does.

## MCP servers for one Project

A person uses a server in one Project and not in the others.

<!-- decisions:features MS-02 -->
<!-- decisions:end -->

## Each agent session gets the Cogwork Tools

An agent controls Cogwork with the Cogwork Tools. The daemon serves them to each Harness, and each
Harness has its own rule for the question to the person.

<!-- decisions:features MS-04 -->
<!-- decisions:end -->

## Plugins of a Harness

A person keeps the plugins that they installed in Claude Code, Codex or Cursor.

<!-- decisions:features MS-05 -->
<!-- decisions:end -->

## Skills in the `/` menu

A person finds a Skill in the menu that they open for a command. The Skills that Cogwork ships reach
each Harness as part of this feature.

<!-- decisions:features MS-06 -->
<!-- decisions:end -->

## Rows that bear on no feature

A later row replaced the first row. The second row is a finding about two paths that bring no Skill to an
agent. The third row is a finding that t3code has no Skill of its own to follow.

<!-- decisions:rows TO-A4, SK-11, SK-15 -->
<!-- decisions:end -->

## Not in the first build

<!-- decisions:out-of-scope MS-03 -->
<!-- decisions:end -->
