# The servers of the agent check

Proves: MC-09

An agent looks at the running app through two MCP servers: `cogwork-app` for the app of the person,
and `cogwork-instance` for an instance. `apps/desktop/AGENTS.md` ("Looking at the running app") says
how to use them. This file says where they are declared.

Each Harness reads its own project file, so the servers are declared once for each Harness. Only
`.mcp.json` declares them now.

| Harness     | Project file         | The servers of the agent check         |
| ----------- | -------------------- | -------------------------------------- |
| Claude Code | `.mcp.json`          | Declared.                              |
| Codex       | `.codex/config.toml` | Not declared. The file does not exist. |
| Cursor      | `.cursor/mcp.json`   | Not declared.                          |

The server `chrome-devtools` in `.cursor/mcp.json` is a different one: it attaches to the Chrome of
the person, not to the app.

- When a second Harness gets the servers, keep the files in step. There is no shared location: no
  Harness scans `.agents/` for an MCP server.
- `.mcp.json` stays at the root of the repository. Claude Code reads the project scope only from that
  path, and no setting moves it into `.claude/`.
