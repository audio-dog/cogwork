# Look at an instance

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
