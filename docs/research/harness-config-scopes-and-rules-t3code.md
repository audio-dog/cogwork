## 8. t3code

t3code is not a harness; it is a multi-provider GUI that drives Codex, Claude Code, Cursor, Grok, and
opencode as subprocesses. It therefore has no capability-config layering of its own, and the three
things it does have are each resolved by hand:

1. **Scalar fallback chain.** `resolveDefaultThreadEnvMode` — "per-project setting > checked-in
   `t3.json` > global server setting" — is a three-term `??` chain, with a comment demanding that web
   and mobile both route through it "so the platforms cannot disagree on the order"
   (`packages/shared/src/threadEnvMode.ts:3-18`).
2. **No merge for repo-declared capabilities.** Scripts in a repo's `t3.json` are "offered for
   import" into the user's per-project settings, filtered against what the user already has
   (`apps/web/src/components/ProjectScriptsControl.tsx:44`,
   `apps/web/src/components/settings/ProjectSettingsPanel.tsx:489-496`). Repository content becomes
   effective only by explicit human action — a fourth model alongside override / union / constrain.
   An invalid `t3.json` is treated as absent, never as an error
   (`apps/server/src/project/T3ProjectFileLoader.ts:1-9`).
3. **Injection into someone else's stack.** To expose its own tools, t3code writes itself into each
   harness's highest-precedence scope: for Codex, two `-c` session flags
   (`mcp_servers.t3-code.url=…`, `mcp_servers.t3-code.bearer_token_env_var="T3_MCP_BEARER_TOKEN"`)
   at `apps/server/src/provider/Layers/CodexAdapter.ts:1684-1693`; for Claude Code, the SDK
   `mcpServers` option at `apps/server/src/provider/Layers/ClaudeAdapter.ts:4126-4138`. It also
   pins which Claude Code setting scopes load at all — `["user", "project", "local"]`, i.e. it
   opts out of nothing but names the set explicitly
   (`apps/server/src/provider/Layers/ClaudeAdapter.ts:1171-1175`, `:4106`).

**(inference)** Point 3 is the practical lesson for anyone embedding a harness: the merge semantics
of `mcp_servers` are *load-bearing API surface* for embedders. t3code's injection works precisely
because both harnesses key MCP servers by name and let the top scope introduce a new one.
