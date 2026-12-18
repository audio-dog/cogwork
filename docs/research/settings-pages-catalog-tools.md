# Settings pages catalog: Tools

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

This file has the page facts and the list of the section "MCP servers". The other files of this part:

- [Server row actions](./settings-pages-catalog-tools-server-row-actions.md): the buttons of a row, the on and off switch, the menu, the remove confirmation (SP-TO-25 to SP-TO-45).
- [Server dialog](./settings-pages-catalog-tools-server-dialog.md): the add, edit and import dialog, each field and button (SP-TO-46 to SP-TO-74).
- [Server dialog, validation and save](./settings-pages-catalog-tools-server-dialog-validation.md): each validation message, and what a save does (SP-TO-75 to SP-TO-88).
- [Found in your agents](./settings-pages-catalog-tools-found-in-your-agents.md): the second section (SP-TO-89 to SP-TO-108).
- [Build notes](./settings-pages-catalog-tools-build-notes.md): what the build must also make, the differences from t3code, the rows left out, the accepted questions (SP-TO-109 and up). An audit of 2026-12-18 added SP-TO-146 to SP-TO-155 there.

## How to read the rows

- **MCP server:** a program or a web address that gives tools to an agent. Cogwork gives each server of this page to each agent (Claude, Codex, Cursor).
- **Command server:** an MCP server that the agent starts as a program on this machine (transport `stdio`).
- **URL server:** an MCP server at a web address (transport `http`).
- **Sign-in:** the OAuth sign-in that a URL server can require. In t3code the app holds it through the "MCP gateway". That feature is Later (MS-09), so no sign-in works on this page.
- **Fixture:** data that is written in the prototype code and is not real.
- **Level:** the thing that the Project picker at the top of the page selects. "All projects" is the machine level. A Project is the Project level.
- **Source column.** A t3code path starts at `.repos/t3code/apps/web/src/components/`. A prototype file name in parentheses has no prefix: `(tools-servers.tsx)` is `apps/desktop/src/renderer/src/components/settings-prototype-page-tools-servers.tsx`.
- **Words.** The rows give the words of set A (the t3code words). The maintainer picked set A on 2026-12-18 (SP-D15). Sets B and C are rejected; the catalog of the frame lists them.
- **Shared parts.** The catalog of the frame has the prefix `SP-FR-`: the Project picker sentence (SP-FR-67 to SP-FR-75), the reset button (SP-FR-109 to SP-FR-113), the problem banner (SP-FR-144, SP-FR-145; SP-D16), the search jump (SP-FR-58 to SP-FR-61).
- **State.** W = works in the prototype. S = shown only.

## Fixture servers

The prototype starts with six servers. At the machine level they show as follows.

| Server | Kind | Address or command | Group | Status note | Button | Switch |
| --- | --- | --- | --- | --- | --- | --- |
| linear | URL | `https://mcp.linear.app/mcp` | Needs sign-in | none | "Sign in" (disabled) | on |
| sentry | URL | `https://mcp.sentry.dev/mcp` | Other servers | Unreachable | "Check again" | on |
| context7 | URL | `https://mcp.context7.com/mcp` | Other servers | No sign-in | none | on |
| github | URL, one saved secret header "Authorization" | `https://api.githubcopilot.com/mcp/` | Other servers | Uses headers | none | on |
| playwright | Command | `npx @playwright/mcp@latest` | Other servers | Local | none | on |
| postgres | Command, one variable `DATABASE_URL` with the value `${DATABASE_URL}` | `npx -y @modelcontextprotocol/server-postgres` | Other servers | Turned off | none | off (the machine value) |

Fixture values of the switch for a Project: "docs-site" has playwright off. "billing-api" has postgres on. The Project file of "cogwork" has sentry off.

## Tools

### Page

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-TO-1 | Page entry in the settings sidebar, and the page heading (h1) | "Tools" | The entry is in the sidebar group "Agents", after "Harnesses" and before "Threads". Its icon is a plug. The page always shows: it does not depend on a different setting. Two sections in this order: "MCP servers", "Found in your agents". Shared rows: SP-FR-27 (the entry), SP-FR-64 (the heading). | not a setting: a page | MS-07, ST-01, SP-D8 | `settings/ToolsSettingsPanel.tsx`, `settings/settingsSearch.ts` (`settings-prototype-pages.ts`, `tools.tsx`) | W |
| SP-TO-2 | Project picker sentence below the heading | "Applying settings for", then a button with "All projects" or the name of a Project | The page shows the sentence. With a Project selected: the list shows the same servers; each switch shows and changes the value for that Project (SP-TO-31); each control that adds, edits or removes a server is disabled (SP-TO-5, SP-TO-37, SP-TO-102); a notice shows above the list (SP-TO-6). | not a setting: the selected level | PJ-10, SET-18, MS-02, SP-D15 | `settings/SettingsScopeSentence.tsx` (`settings-prototype-project-selector.tsx`, `tools.tsx`) | W |

### MCP servers

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-TO-3 | Section heading | "MCP servers" | An h2, 16 px, semibold. Section id `mcp-servers`. No description. The list is in one card with a border. | not a setting | MS-07 | `settings/ToolsSettingsPanel.tsx:130-155` (`tools.tsx`, `tools-data.ts`) | W |
| SP-TO-4 | Button at the right of the section heading | "Add server" | A small outline button with a plus icon. A click opens the dialog in add mode (SP-TO-46). | not a setting: an action | MS-07 | `settings/ToolsSettingsPanel.tsx:136-139` (`tools.tsx`) | W |
| SP-TO-5 | Disabled state of "Add server" for a Project | Tooltip and aria label: "MCP servers apply to all projects. Select All projects to add, edit or remove them." | With a Project selected the button is disabled. It is inside a part that takes the keyboard focus, so the tooltip shows on hover and on focus (above the button). The part has the role "group" and `aria-disabled`. | not a setting | MS-07, MS-02 | `settings/ToolsSettingsPanel.tsx:745-776` (`tools-parts.tsx` `EditControl`) | W |
| SP-TO-6 | Notice line, the first line of the card, for a Project | "MCP servers apply to all projects. Select All projects to add, edit or remove them." | Shows only with a Project selected, above the column headings (and above the empty state). 12 px, muted, 16 px of space at the sides. | not a setting | MS-07, MS-02 | `settings/ToolsSettingsPanel.tsx:114-120` (`tools-servers.tsx` `McpServerRows`) | W |
| SP-TO-7 | Search entry of the section | Title: "MCP servers". Hidden words: "tools mcp server add edit remove turn on off oauth connector token project". | The result opens the page and scrolls to the section heading. No server row is a search result. | not a setting | SET-09 | `settings/settingsSearch.ts:1225-1236` (`tools-data.ts`) | W |
| SP-TO-8 | Table layout of the list | none | When the card is 42rem wide or wider, the list is a table of four columns: 13rem (the server), the free space (the address or command), the width of the widest status note, the width of the widest action group. Each row uses the same columns, with a gap of 16 px. When the card is narrower, a row has two lines: the name and the note, then the address; the actions are at the right over the two lines. | not a setting | MS-07 | `settings/ToolsSettingsPanel.tsx:264-280` (`tools-parts.tsx` `toolsGridActions`, `subgridRow`) | W |
| SP-TO-9 | Column headings | "Server", "Address or command". The third and fourth columns have no heading. | Show only when the card is 42rem wide or wider. 12 px, muted (75 %), with a line below. Hidden from a screen reader. | not a setting | MS-07 | `settings/ToolsSettingsPanel.tsx:264-280` (`tools-servers.tsx`, `tools-parts.tsx` `tableHeadingRow`) | W |
| SP-TO-10 | Group heading | "Needs sign-in" | An h3 across the table, 12 px, medium, muted. The group holds each server that is on at the selected level, is a URL server, and has a sign-in that is not done. It is the first group. | not a setting | MS-07 | `settings/toolsSettings.logic.ts` (`tools-model.ts` `mcpServerGroupOf`, `mcpServerGroupLabels`) | W |
| SP-TO-11 | Group heading | "Other servers" | The same look, with a line above when it is the second group. The group holds each other server. A server that is off is always here, also when it needs a sign-in. | not a setting | MS-07 | the same | W |
| SP-TO-12 | Rule for the group headings | none | The headings show when the list has two groups, or when the only group is "Needs sign-in". When each server is in "Other servers", no heading shows. A group with no server does not show. | not a setting | MS-07 | `settings/toolsSettings.logic.ts:142-143` (`tools-model.ts` `groupMcpServers`) | W |
| SP-TO-13 | Order of the rows in a group | none | First each server with the note "Unreachable", then each other server, then each server with the note "Turned off". In each of these parts the order is by name (A to Z). A turn of a switch moves the row at once. | not a setting | MS-07 | `settings/toolsSettings.logic.ts:100-115` (`tools-model.ts` `sortRank`) | W |
| SP-TO-14 | Server row | none | One row for each server. Minimum height 42 px. A line is above each row but the first of its group. The row background changes on hover. The last row has the round corners of the card. Parts, from left to right: the icon and name (SP-TO-15, SP-TO-16), the reset button (SP-TO-32), the address (SP-TO-17), the status note (SP-TO-18), the actions (SP-TO-25 and up). | not a setting: a record of the machine (the server list) | MS-07 | `settings/ToolsSettingsPanel.tsx:545-605` (`tools-servers.tsx` `McpServerRow`) | W |
| SP-TO-15 | Icon of a server | none | 16 px, muted. A terminal icon for a command server. A globe icon for a URL server. At 55 % opacity when the server is off at the selected level. Hidden from a screen reader. | not a setting | MS-07 | `settings/ToolsSettingsPanel.tsx:1019-1037` (`tools-parts.tsx` `McpServerTitle`) | W |
| SP-TO-16 | Name of a server | The name, such as "linear". Tooltip: the full name. | 14 px, medium, one line, cut with "…". Muted colour when the server is off at the selected level. The tooltip shows above on hover. | not a setting | MS-07 | `settings/ToolsSettingsPanel.tsx:1038-1051` (`tools-parts.tsx`) | W |
| SP-TO-17 | Address or command of a server | For a URL server: the URL. For a command server: the command and its arguments with one space between. Tooltip: the full text. | A code font, 12 px, muted, one line, cut with "…". It never shows a variable, a header or a secret. When the row has no status note, the text also takes the column of the note. | not a setting | MS-07 | `settings/ToolsSettingsPanel.tsx:731-742`; `packages/contracts/src/agentTools.ts:177-182` (`tools-parts.tsx` `ServerAddressText`, `tools-model.ts` `transportSummary`) | W |
| SP-TO-18 | Status note of a row | A dot and one label of SP-TO-19 to SP-TO-23. The tooltip is the detail text. | 12 px, muted, with a dot of 8 px before the label. It takes the keyboard focus, so the tooltip shows on hover and on focus (above). In a wide card it is in the third column. In a narrow card it is after the name. A row has one note or none. The first rule that is true gives the note, in this order: SP-TO-19, SP-TO-20, SP-TO-21, SP-TO-24, SP-TO-22, SP-TO-23. | not a setting | MS-07 | `settings/ToolsSettingsPanel.tsx:675-729`, `settings/toolsSettings.logic.ts:59-98` (`tools-servers.tsx` `McpServerNoteBadge`, `tools-model.ts` `noteRules`) | W |
| SP-TO-19 | Note "Turned off" | Label: "Turned off". Tooltip: "Turned off in settings." | The server is off at the selected level (SP-TO-29). Dot: muted, 30 %. | not a setting | MS-07, MS-02 | `settings/toolsSettings.logic.ts` (`tools-model.ts`) | W |
| SP-TO-20 | Note "Local" | Label: "Local". Tooltip: "Runs on this machine; agents start it themselves." | The server is on and is a command server. Dot: muted, 45 %. | not a setting | MS-07 | the same | W |
| SP-TO-21 | Note "Unreachable" | Label: "Unreachable". Tooltip: "Couldn't reach it to check for a sign-in." | The server is on, is a URL server, and did not answer. Dot: red (destructive colour). The row has the button "Check again" (SP-TO-26). | not a setting | MS-07 | the same | W (fixture state) |
| SP-TO-22 | Note "Uses headers" | Label: "Uses headers". Tooltip: "Uses the headers set here. Every agent gets it." | The server is on, is a URL server with no sign-in, and has one header or more. Dot: muted, 45 %. | not a setting | MS-07 | the same | W |
| SP-TO-23 | Note "No sign-in" | Label: "No sign-in". Tooltip: "Needs no sign-in. Every agent gets it." | The server is on, is a URL server with no sign-in, and has no header. Dot: muted, 45 %. | not a setting | MS-07 | the same | W |
| SP-TO-24 | No note | none | A server in the group "Needs sign-in" has no status note. Its row has the button "Sign in" (SP-TO-25). | not a setting | MS-07 | the same | W |
