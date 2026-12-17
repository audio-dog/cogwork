### Related settings that are not on the Tools page

| Row title (exact t3code words) | Description (exact words) | Control (kind; options with their labels; default) | t3code setting key | Project can override (yes/no) | Feature ID | Answer (In/Later/Never/Out) | Proposal (Add/Defer/Reject) | Source (file:line) |
|---|---|---|---|---|---|---|---|---|
| "MCP gateway" (Labs page, section "Beta") | "Agents reach HTTP MCP servers through T3 Code, which signs them in and keeps the sign-in out of the agent's config. Servers signed in elsewhere sign in again here. Open threads switch over when their agent restarts." | Switch. Default: off. | `mcpGatewayEnabled` | No (the key is not in `PROJECT_SCOPED_SERVER_SETTING_KEYS`) | MS-09, R3 | Later | Defer | `apps/web/src/components/settings/LabsSettingsPanel.tsx:357-378`; `search:644-650`; `con/settings:1599` |
| "Show skills in slash menu" (Chat page, section "Composer", in the fold "Advanced") | "Also include skills in the / command menu. Skills always appear when you type $." | Switch. Default: on. A reset button shows when the value is not the default; its aria-label is "Reset skills in slash menu to default". | `showSkillsInSlashMenu` (a client setting, in `ClientSettingsSchema`) | No | MS-06 (CO-11 for the `$` menu) | In | Add | `apps/web/src/components/settings/SettingsPanels.tsx:1302`, `1375-1400`; `search:903-908`; `con/settings:566`; `apps/web/src/components/settings/AdvancedSettings.tsx:34` |
| No row. Hide a skill from each agent. | n/a | No control in the UI. The file holds `"disabledSkills": ["grill-me"]`. Default: empty list. | `disabledSkills` | Yes in the file: `projectSettingsOverrides.<project id>.disabledSkills` | MS-03 | Later | Defer | `con/settings:1728`, `1278`, `1322`; `docs/user/tools.md:83-87`, `110-111` |
| "Don't ask again" (button in the sign-in notice of the chat, not in Settings) | none. The aria-label is "Don't ask to sign in to ${server} again". | Button. It adds the server to the list. I found no control in Settings that shows or clears the list. Default: empty list. | `dismissedMcpSignIns` | No | AQ-09 | In | Add (in the chat; not a row of this page) | `apps/web/src/components/chat/McpSignInAction.tsx:88-101`; `con/settings:1601` |
| No row. A switch for a server or a skill on one thread. | n/a | No control in the UI. The contract `ThreadToolOverrides` holds `mcpServers` and `skills`. | none (thread data, not a setting) | n/a | MS-11 | Later | Defer | `con/agentTools:147-157` |
| No row. A list of the tools of a server. | n/a | The page does not show the tools of a server. | none | n/a | MS-12 | Later | Defer | `Tools` (full file) |

- Skills: the Tools page has no skill row. The only skill setting with a control is "Show skills in slash menu", on the Chat page. [S] a search for "skill" in `apps/web/src/components/settings` gives only `SettingsPanels.tsx`, `settingsSearch.ts`, and a preview fixture in `SettingsFontPreviews.tsx`.
- The fold "Advanced" is a collapsible line with a chevron and the word "Advanced". A search jump to the row opens the fold. [S] `apps/web/src/components/settings/AdvancedSettings.tsx:19-41`
- An agent can add a server, or switch one off, for one project. The page cannot. [D] `docs/user/tools.md:91`
- The agents that get the servers are Claude, Codex, Grok Build, OpenCode and the ACP agents. [D] `docs/user/tools.md:76-81`. Cogwork change: R4, only Claude, Codex and Cursor.
- With the gateway off, only Claude and Codex use `oauth`. [D] `docs/user/tools.md:69-71`

Cogwork change: MS-02 is In. t3code has no UI for the MCP servers of one Project (file and agent only). SET-06 and ADR 0062 decide how a Project value shows in Cogwork; the prototype needs a design that t3code does not give.

Cogwork change: MS-10b and AM-02. An agent adds, changes and removes an MCP server only from a thread in Full access that is not in plan mode. The dialog already has the case "This MCP server no longer exists." for a change by an agent.

