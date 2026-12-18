### The page

- Route: `/settings/tools`. The route file renders `ToolsSettingsPanel` only. [S] `apps/web/src/routes/_chat.settings.tools.tsx:4`
- Page title in the sidebar and breadcrumb: "Tools". [S] `search:117`
- Sidebar group: "Agents". The order in the group is Providers, Tools, Threads, Browser, Devices, Scheduled tasks. [S] `search:158-168`
- Sidebar icon: `PlugIcon`. [S] `apps/web/src/components/settings/SettingsSidebarNav.tsx:109`
- The page is in the sidebar and in the settings search only when one environment or more has the Labs setting `mcpGatewayEnabled` on. [S] `search:186-208`, `search:1815`, `apps/web/src/components/settings/useAvailableSettingsSearchItems.ts:29-35`
- The page has one search entry. Its title is "MCP servers". The search terms are "tools mcp server add edit remove sign in sign out oauth gateway connector token revoke" and "import mcp servers claude codex grok cursor kiro antigravity config". [S] `search:1225-1236`
- The page works for one environment only (`singleEnvironment`). [S] `apps/web/src/routes/_chat.settings.tsx:192-197`
- The page has two sections, in this order: "MCP servers", then "Found in your agents". [S] `Tools:130`, `Tools:156-165`
- When no environment is selected, the page shows only an empty section with the title "MCP servers". [S] `Tools:77-85`

Cogwork change: MS-07 is In and MS-09 (the MCP gateway) is Later. Thus the Cogwork page cannot depend on the gateway switch. The page shows always.

Cogwork change: remote environments are out of scope. Thus the environment selector, the words "this environment" and the message "This connection lacks permission to change settings on the selected environment." have no use in Cogwork.

