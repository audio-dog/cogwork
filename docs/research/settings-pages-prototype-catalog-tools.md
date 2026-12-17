# Catalog of the Settings pages prototype: Tools

First pass. The maintainer did not review these rows. Prototype: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

Terms. "MCP server": a program or a web address that gives tools to an agent. "Gateway": the t3code feature (MS-09, Later) where the app signs in to an MCP server for the agents. "Source mark": the small icon on a row that shows where the value comes from (Project, Project file, machine, default). "Chain": the list of those levels with the value of each. "Fixture": data that is written in the prototype code and is not real.

## Tools

The page shows always. It does not depend on a Labs switch.

### Section "MCP servers"

| ID | Item | Sys | Serves | Source | State |
|---|---|---|---|---|---|
| SP-600 | Button "Add server" in the section header. It opens the add dialog. | S | MS-07 | `settings/ToolsSettingsPanel.tsx` | W |
| SP-601 | Column headings "Server" and "Address or command" (wide window only). | S | MS-07 | `settings/ToolsSettingsPanel.tsx` | S |
| SP-602 | Group headings "Needs sign-in" and "Other servers". | S | MS-07 | `settings/ToolsSettingsPanel.tsx`, `settings/toolsSettings.logic.ts` | W |
| SP-603 | Server row: an icon, the name, and the address or the command. Each has a tooltip with the full text. | S | MS-07 | `settings/ToolsSettingsPanel.tsx` | S |
| SP-604 | Status note with a dot and a tooltip: "Turned off", "Local", "Unreachable", "Uses headers" or "No sign-in". | S | MS-07 | `settings/ToolsSettingsPanel.tsx`, `settings/toolsSettings.logic.ts` | W |
| SP-605 | Switch "Use ${server}" on each row. It works for the machine and for a selected Project. A server that is off has a dimmed name and the note "Turned off". | S | MS-07, MS-02, SET-06 | Cogwork | W |
| SP-606 | Source mark on each server row. A click shows the chain (Project, Project file, machine, default). At the machine level it lists the Projects that override the value, with a link to each and a reset link. | S | SET-06, MS-02 | Cogwork | W |
| SP-607 | Reset button on a server row when the selected level has a value. | S | SET-06 | Cogwork | W |
| SP-608 | Button "Sign in" on a row of "Needs sign-in". It is disabled. | S | MS-07 | `settings/ToolsSettingsPanel.tsx` | S |
| SP-609 | Button "Check again" on a row with the note "Unreachable". | S | MS-07 | `settings/ToolsSettingsPanel.tsx` | W (the row moves to "Needs sign-in") |
| SP-610 | Menu "More for ${server}" with "Edit". | S | MS-07 | `settings/ToolsSettingsPanel.tsx` | W |
| SP-611 | Menu item "Remove". It opens a confirmation: "Remove ${server}?", "Agents stop getting it from Cogwork.", buttons "Cancel" and "Remove". | S | MS-07 | `settings/ToolsSettingsPanel.tsx` | W |
| SP-612 | Empty state: "No MCP servers", "Add one here, or from the servers your agents use below." | S | MS-07 | `settings/ToolsSettingsPanel.tsx` | W |
| SP-613 | With a Project selected: a notice line above the table. "Add server", the "More" menu and each "Add" button are disabled, with the notice as the tooltip. | S | MS-07, MS-02 | `settings/ToolsSettingsPanel.tsx` | W |

### Dialog: add, edit and import a server

| ID | Item | Sys | Serves | Source | State |
|---|---|---|---|---|---|
| SP-614 | Titles: "Add an MCP server", "Edit ${server}", "Add ${server} to Cogwork". Description: "Every agent gets it." Import description: "Every agent gets it from Cogwork. The agent's own config stays as it is." Buttons "Cancel" and "Add server" or "Save". | S | MS-07, MS-08 | `settings/McpServerDialog.tsx` | W |
| SP-615 | "Name". Text input. Disabled in edit mode. | S | MS-07 | `settings/McpServerDialog.tsx` | W |
| SP-616 | Toggle "Command" / "URL" (add mode only). Default: "Command". | S | MS-07 | `settings/McpServerDialog.tsx` | W |
| SP-617 | "URL". Text input, placeholder "https://". | S | MS-07 | `settings/McpServerDialog.tsx` | W |
| SP-618 | "Command". Text input, placeholder "npx". | S | MS-07 | `settings/McpServerDialog.tsx` | W |
| SP-619 | "Arguments, one per line". Text area. | S | MS-07 | `settings/McpServerDialog.tsx` | W |
| SP-620 | "Environment variables" (Command) or "Headers" (URL). Button "Add variable" or "Add header". Each row: a name input ("API_KEY" or "Authorization"), a value input ("Value" or "Saved. Type to replace it."), a checkbox "Secret", a remove button. | S | MS-07 | `settings/McpServerDialog.tsx` | W |
| SP-621 | "Client registration" (URL only). Toggle "Automatic" / "Manual", with a description for each value. | S | MS-07 | `settings/McpServerDialog.tsx` | W |
| SP-622 | Manual only: "Client ID", "Client secret", "Issuer, if not the server's own", "Token endpoint, if not on the issuer's address". | S | MS-07 | `settings/McpServerDialog.tsx` | W |
| SP-623 | Ten validation messages, such as "Use lowercase letters, digits, - and _, starting with a letter." and "Enter the command that starts the server." Only the first problem shows, after the first submit. | S | MS-07 | `settings/mcpServerForm.logic.ts`, `settings/McpServerDialog.tsx` | W |
| SP-624 | Import mode: the line "Cogwork doesn't keep these settings: ${settings}." | S | MS-08 | `settings/McpServerDialog.tsx` | S |

### Section "Found in your agents"

| ID | Item | Sys | Serves | Source | State |
|---|---|---|---|---|---|
| SP-625 | Section text: "Servers from your agents' own configs. Adding one copies it to Cogwork without changing their files." Column headings "Server", "Address or command", "From". | S | MS-08 | `settings/ToolsSettingsPanel.tsx` | S |
| SP-626 | Select "Show servers from": "All agents", "Claude", "Codex", "Cursor". | C | MS-08, R4 | `settings/ToolsSettingsPanel.tsx` | W |
| SP-627 | "From" cell: the logo of each agent, then "${agent}" or "${agent} · ${project folder}". The tooltip shows the config file of each. | S | MS-08 | `settings/toolsSettings.logic.ts` | S |
| SP-628 | Button "Add" on a row. It opens the dialog in import mode with a suggested name. | S | MS-08 | `settings/ToolsSettingsPanel.tsx` | W |
| SP-629 | Row state "Added" with a check icon. Tooltip: "Already in Cogwork." | S | MS-08 | `settings/ToolsSettingsPanel.tsx` | W |
| SP-630 | Row state "Unsupported" with a warning dot. The address cell shows "SSE transport". Tooltip: "Uses SSE, which Cogwork doesn't support." | S | MS-08 | `settings/ToolsSettingsPanel.tsx` | S |
| SP-631 | Empty state: "No MCP servers found", "None of Claude, Codex or Cursor names one in its config." | S | MS-08, R4 | `settings/ToolsSettingsPanel.tsx` | S (the fixtures do not reach it) |

## Different from t3code, on purpose

| ID | What | Reason |
|---|---|---|
| SP-632 | The page shows always. In t3code it shows only when the Labs setting for the gateway is on. | MS-07 is In. MS-09 is Later. |
| SP-633 | Each server row has an on and off switch. t3code stores the value and has no switch. | MS-02 and SET-06: a setting with the identity of the server, for the machine and for a Project. |
| SP-634 | The switch value is local state of the page with a chain made by hand, and a local copy of the source mark. It is not in the settings files of the frame. | A frame setting needs a definition in a fixed list. A server that a person adds has none. |
| SP-635 | The switch sits before the "More" button. The reset button and the source mark sit after the name. | Same places as on a frame row. |
| SP-636 | With a Project selected, the notice is "MCP servers apply to all projects. Select All projects to add, edit or remove them." t3code: "MCP servers apply to the whole environment. Select All projects to change them." | The switch does change for a Project. "environment" is not a Cogwork word. |
| SP-637 | A URL server with an OAuth sign-in shows under "Needs sign-in" with no status note and a disabled "Sign in" button. The t3code banner "The MCP gateway is off, so you can't sign in here." with "Open Labs" does not show. | This is the t3code state with the gateway off. Cogwork has no Labs page. |
| SP-638 | The dialog description is "Every agent gets it." The helper text says "this machine's environment variables". | Cogwork has one machine. |
| SP-639 | The reserved server names are `cogwork` and `cogwork-direct` (t3code: `t3-code`, `t3-code-direct`). | Product name. The names are a guess. |
| SP-640 | The agent with the driver `cursor` has the name "Cursor" (t3code: "Grok Build"). | R4. |
| SP-641 | A server row has a terminal icon or a globe icon. t3code shows the icon that the server gives, or the icon of its site. | No icon source in the prototype. |
| SP-642 | No toast shows after add, save or remove. | The prototype frame has no toast. |
| SP-643 | The dialog form scrolls in a box of fixed maximum height. | `@cogwork/ui` has no dialog panel part. |

## Left out

| Row of t3code | Proposal (Defer/Reject) | Reason or feature ID |
|---|---|---|
| "Sign in" that works, "Sign out", the sign-in dialog, the automatic sign-in after an add | Defer | MS-09 |
| Group "Signed in" and the three notes for a signed-in server | Defer | MS-09 |
| Note "Plain HTTP" | Defer | MS-09. Its text is about the sign-in that the gateway sends. |
| Banner "The MCP gateway is off…" with "Open Labs" | Defer | MS-09. Cogwork has no Labs page. |
| Toasts "Added ${server}", "Saved ${server}", "Removed ${server}" | Defer | Not built (SP-642). They are In (MS-07). |
| Loading rows and load error rows of the two sections; the save error; "This MCP server no longer exists."; the spinner on "Remove" | Defer | The prototype has no load or save step. They are In (MS-07, MS-08). |
| Managed policy: the building icon and "Managed by ${organization}." | Reject | Multi-user, out of scope. |
| "This connection lacks permission to change settings on the selected environment."; the state with no environment | Reject | Remote, out of scope. |
| Sources Kiro, Antigravity, fx | Defer | R4 |
| "MCP gateway" switch (Labs page) | Defer | MS-09 |
| A list of the tools of a server; a switch for one thread; hide a skill | Defer | MS-12, MS-11, MS-03. t3code has no row for them. |

## Open, for the maintainer

| ID | Question | What the prototype does |
|---|---|---|
| SP-Q320 | What does a URL server with an OAuth sign-in show while the gateway is Later? | A disabled "Sign in" button and no explanation (SP-637). |
| SP-Q321 | Is a switch on each row the right form for a server that is on or off for a Project? | Yes: a switch with a source mark and a reset button (SP-605 to SP-607). |
| SP-Q322 | Can a Project add, edit or remove a server in Settings (MS-02)? | No. For a Project, only the switch works. |
| SP-Q323 | Can the Project file turn a server on or off? | The chain has a Project file level. One fixture uses it. A person cannot change it in the page. |
| SP-Q324 | Does the frame get a setting with an identity (a family of keys)? | No. The page keeps the values by itself (SP-634). |
| SP-Q325 | Which words does the Project notice use? | "MCP servers apply to all projects. Select All projects to add, edit or remove them." |
| SP-Q326 | Which server names are reserved? | `cogwork` and `cogwork-direct`. |
| SP-Q327 | Does "Client registration" (Manual) stay? The survey did not check that Cursor can use a manual client. | The fields show for each URL server. |
| SP-Q328 | Does Cogwork read `~/.cursor/mcp.json` for the agent "Cursor"? | The fixtures show Cursor servers from that file. |
| SP-Q329 | When a turned-off server needs a sign-in, which group holds it? | "Other servers", with the note "Turned off" (the t3code rule). |
