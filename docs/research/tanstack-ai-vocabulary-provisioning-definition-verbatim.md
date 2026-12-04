### 5.1 The definition, verbatim

> "Provisioning is how you hand the in-sandbox agent everything beyond the working tree: typed
> secrets, skill repos, MCP servers, plugins, and a universal instruction file. You declare it all
> on `defineWorkspace()`, and each harness adapter projects it into its own native format at
> bootstrap, so the same definition works whether the agent is Grok Build, Claude Code, Codex, or
> OpenCode."

The page's `description` frontmatter says the same thing in one line: "Give the in-sandbox agent
secrets, skill repos, MCP servers, plugins, and instructions with one portable definition that
each harness projects into its own native format."

Three things follow directly from that sentence:

- **The subject is always the in-sandbox agent.** Provisioning is scoped to a sandbox. There is no
  provisioning concept on a bare `chat()` call.
- **"Everything beyond the working tree" is the boundary.** The working tree itself (`source`,
  `packageManager`, `setup`, `scripts`) is [Workspace](https://tanstack.com/ai/latest/docs/sandbox/workspace);
  everything else you hand the agent is Provisioning. Both are keys on the same
  `defineWorkspace()` object — the split is editorial, not structural.
- **The mechanism is *projection*.** "each harness adapter **projects** it into its own native
  format at bootstrap." Projection is the operative verb; provisioning is the umbrella activity.
