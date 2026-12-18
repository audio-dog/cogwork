### Section 2: Found in your agents

- Title: "Found in your agents". [S] `Tools:802`
- Description: "Servers from your agents' own configs. Adding one copies it to T3 Code without changing their files." [S] `Tools:804-807`
- Header action: a select with the aria-label "Show servers from". The options are "All agents", then one option for each agent found, with its logo and name. Default: "All agents". The select shows only when two agents or more are found. [S] `Tools:867-895`
- The section shows only with `canManage`. [S] `Tools:156`
- Column headings: "Server", "Address or command", "From". The fourth column has no heading. [S] `Tools:907-916`

#### Settings rows

| Row title (exact t3code words) | Description (exact words) | Control (kind; options with their labels; default) | t3code setting key | Project can override (yes/no) | Feature ID | Answer (In/Later/Never/Out) | Proposal (Add/Defer/Reject) | Source (file:line) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| "Found in your agents" (section; each server is one table row) | "Servers from your agents' own configs. Adding one copies it to T3 Code without changing their files." | Read-only list. Each row has a name with an icon, the address or command, the agents ("From"), and one action or state. | none (the list is read from the config files of the agents) | No | MS-08 | In | Add | `Tools:799-813` |
| "Add" (button on a row) | none | Button. It opens the dialog in import mode. The aria-label is "Add ${server} to T3 Code". | writes `mcpServers.<name>` | No | MS-08 | In | Add | `Tools:997-1007` |
| No visible title. The aria-label is "Show servers from". | none | Select. Options: "All agents", then each agent found. Default: "All agents". Not saved. | none | No | MS-08 | In | Add | `Tools:867-895` |
| Source: Claude | n/a | File `.claude.json` in `CLAUDE_CONFIG_DIR` or the home folder. It holds the servers of the person and the servers of each project. | none | n/a | MS-08, R4 | In | Add | `apps/server/src/mcp/AgentMcpServers.ts:120-126`, `220-224` |
| Source: Codex | n/a | File `config.toml` in `CODEX_HOME` or `~/.codex`, tables `[mcp_servers.<name>]`. | none | n/a | MS-08, R4 | In | Add | `apps/server/src/mcp/AgentMcpServers.ts:159-161`, `226-230` |
| Source: "Grok Build" (driver `cursor`) | n/a | File `mcp.json` in `CURSOR_CONFIG_DIR` or `~/.cursor`. | none | n/a | MS-08, R4 | In | Add, with the name "Cursor" (see "Most uncertain") | `apps/server/src/mcp/AgentMcpServers.ts:232-236` |
| Source: Kiro | n/a | File `~/.kiro/settings/mcp.json`. | none | n/a | MS-08, R4 | Later | Defer | `apps/server/src/mcp/AgentMcpServers.ts:238-242` |
| Source: Antigravity | n/a | File `~/.gemini/antigravity/mcp_config.json`. | none | n/a | MS-08, R4 | Later | Defer | `apps/server/src/mcp/AgentMcpServers.ts:244-248` |
| Source: fx | n/a | File `mcp.json` in `FX_HOME` or `~/.fx`. | none | n/a | MS-08, R4 | Later | Defer | `apps/server/src/mcp/AgentMcpServers.ts:250-254` |

#### A row [S]

- Order: servers that a person can add, then servers that are added, then servers that are not supported. In each part the order is by name. `tools.logic:215-226`
- The "From" cell shows one logo for each agent, then a text. The text template is "${agent}" for a server of the person, or "${agent} · ${project folder name}" for a server of one project. Entries are joined with ", ". `tools.logic:229-243`, `Tools:967-968`
- The "From" tooltip has one line for each source. The template is "${agent} (${file})" or "${agent} · ${project path} (${file})". The file path has `~` for the home folder. `tools.logic:246-260`, `con/agentTools:238-239`
- State "can add": the button "Add". `Tools:996-1007`
- State "added": a check icon and the word "Added". The tooltip is "Already in T3 Code." The name and the logos are dimmed. `Tools:973-982`, `Tools:921`
- A server is "added" when T3 Code has a server with the same name (or the name with "-2" and so on), the same address or command, and the same variable names. `tools.logic:201-213`
- State "not supported": a warning dot and the word "Unsupported". The tooltip is "Uses SSE, which T3 Code doesn't support." The address cell shows "SSE transport". The row is dimmed. `Tools:949-953`, `Tools:983-995`
- The "Add" button is disabled when the person cannot edit, with the same tooltips as in section 1. `Tools:997-1002`

#### Empty, loading and error states [S]

- Loading: a spinner and "Reading your agents' configs…". `Tools:817-827`
- Load error: title "Couldn't read your agents' configs", the error text as the description, and the button "Try again". `Tools:829-837`
- Empty: title "No MCP servers found", description "None of Claude, Codex, Grok Build, Kiro, Antigravity or fx names one in its config." `Tools:859-864`

Cogwork change: R4. The empty state names only Claude, Codex and Cursor. Kiro, Antigravity and fx are Later.

Cogwork change: the words "T3 Code" in each label become the product name.
