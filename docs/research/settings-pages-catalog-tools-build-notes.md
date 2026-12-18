# Settings pages catalog: Tools, build notes

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

Part of [Tools](./settings-pages-catalog-tools.md). The item rows SP-TO-1 to SP-TO-108 are in that file and its four other parts.

A t3code path starts at `.repos/t3code/apps/web/src/components/`. "Survey" is the group of files `settings-pages-prototype-survey-harnesses-tools-keybindings-tools-*.md`.

## The build must also make (not in the prototype)

| ID | What | Why it is not in the prototype | Source |
| --- | --- | --- | --- |
| SP-TO-109 | A real server list for the machine: the daemon keeps it (t3code: the key `mcpServers` of the settings file), and gives each server that is on to each agent (Claude, Codex, Cursor) of a thread. | The list is page state. It is lost when the page closes. | `settings/ToolsSettingsPanel.tsx`; `packages/contracts/src/settings.ts:1726`; MS-07 |
| SP-TO-110 | Secret values (a secret variable, a secret header, a client secret) go to the Credential store, not to a Settings file. The form shows only that a value is saved. | The prototype drops the value and keeps a flag. | `docs/user/tools.md:5-6` of t3code; SE-05 |
| SP-TO-111 | The on and off value of a server as a real setting: a key with the identity of the server (ADR 0062), in the machine Settings file and in the Settings file of a Project, and read from the Project file. The build must name the key. | Page state with a chain made by hand (`tools-enabled.tsx`). | ADR 0062 ("One table of Setting definitions"); SET-06, MS-02 |
| SP-TO-112 | The effect of the on and off value: the agents of a thread get the servers that are on for the Project of the thread. A thread with no Project uses the machine value. | No agent in the prototype. | MS-02; ADR 0062 |
| SP-TO-113 | When a server is removed, its on and off values at each level must go too. In the prototype they stay, so a new server with the same name gets the old values. | Page state. | Cogwork (`tools.tsx` `remove`) |
| SP-TO-114 | The loading state of the list: a spinner and "Checking your MCP servers…". | No load step. | `settings/ToolsSettingsPanel.tsx:208-218` |
| SP-TO-115 | The load error state of the list: title "Couldn't check your MCP servers", the error text as the description, and the button "Try again". | No load step. | `settings/ToolsSettingsPanel.tsx:220-228` |
| SP-TO-116 | The real state of each URL server (needs a sign-in, needs none, did not answer). It gives the group and the note of the row. In the prototype the state is a fixture, a new server with a manual client is "needs a sign-in", and each other new server is "no sign-in". | No network in the prototype. | `packages/contracts/src/provider.ts:93-116`; MS-07 |
| SP-TO-117 | A real "Check again": it reads the state of the server again. While it works, the label is "Checking…" and the button does not react. | The click always gives "needs a sign-in". | `settings/ToolsSettingsPanel.tsx:498-508` |
| SP-TO-118 | After an edit that changes the URL, the state of the server must be read again. The prototype keeps the old state. | Fixture rule. | `settings/McpServerDialog.tsx:139-145` |
| SP-TO-119 | Success toasts: "Added ${server}" (add and import), "Saved ${server}" (edit), "Removed ${server}". | The prototype frame has no toast. | `settings/McpServerDialog.tsx:160-163`; `settings/ToolsSettingsPanel.tsx:453-461` |
| SP-TO-120 | The save error of the dialog: the error text shows in red above the footer, and the dialog stays open. The submit button is disabled while the save runs. | No save step that can fail. | `settings/McpServerDialog.tsx:154-157`, `:410-414`, `:421` |
| SP-TO-121 | The edit dialog when the server goes while the dialog is open (an agent or a file change removed it): the text "This MCP server no longer exists." and a disabled submit button. | No second writer in the prototype. | `settings/McpServerDialog.tsx:117-120`, `:405-409`; MS-10b |
| SP-TO-122 | The busy state of the remove confirmation: "Remove" shows a spinner, and the two buttons are disabled while it works. The error toast "Couldn't remove ${server}" with the error text. | No step that takes time. | `settings/ToolsSettingsPanel.tsx:624-639`, `:453-461` |
| SP-TO-123 | The list and "Found in your agents" must update on the open page when an agent adds, changes or removes a server from a thread (MS-10b), or when a Settings file changes. | Page state. | MS-10b, AM-02; ADR 0062 |
| SP-TO-124 | A real read of the configs of the agents for "Found in your agents": Claude (`.claude.json` in `CLAUDE_CONFIG_DIR` or the home folder, with the servers of each project folder), Codex (`config.toml` in `CODEX_HOME` or `~/.codex`, tables `[mcp_servers.<name>]`), Cursor (`mcp.json` in `CURSOR_CONFIG_DIR` or `~/.cursor`). It gives the name, the transport, the variables, the sources and the names of the settings that Cogwork does not keep. | Fixture list. | `apps/server/src/mcp/AgentMcpServers.ts:120-254` of t3code; MS-08 |
| SP-TO-125 | The loading state of "Found in your agents": a spinner and "Reading your agents' configs…". | No load step. | `settings/ToolsSettingsPanel.tsx:817-827` |
| SP-TO-126 | The load error state of "Found in your agents": title "Couldn't read your agents' configs", the error text, and the button "Try again". | No load step. | `settings/ToolsSettingsPanel.tsx:829-837` |
| SP-TO-127 | A check that the Cursor Harness of Cogwork reads `~/.cursor/mcp.json`, and that Cursor can use a manual client. The survey did not check the two facts. With the gateway off, t3code says that only Claude and Codex use the client fields. | Not a UI fact. | Survey ("Most uncertain proposals"); `docs/user/tools.md:69-71` of t3code |
| SP-TO-128 | The sign-in notice of an agent in the chat (AQ-09) uses a sign-in dialog and the setting `dismissedMcpSignIns` ("Don't ask again"). They are not on this page, and Settings has no control that clears the list. The build of the chat must make them. | Not a part of Settings. | `chat/McpSignInDialog.tsx`, `chat/McpSignInAction.tsx:88-101`; AQ-09 |
| SP-TO-129 | The states SP-TO-108 (no server found) and the import line SP-TO-72 need real data to show. The code has them. | No fixture reaches the empty state. | `settings/ToolsSettingsPanel.tsx:859-864` |
| SP-TO-146 | A server that only one Project has. MS-02 is In, and an agent can add a server, or turn one off, for one Project from a thread (MS-10b). The page lists only the servers of the machine. The build must show a Project server in the list when that Project is selected (with a way to see that it is of the Project only), or SP-TO-153 must say that no such server exists. | t3code has no UI for it; the prototype has none. | MS-02, MS-10b; survey ("An agent can add a server, or switch one off, for one project. The page cannot.") |
| SP-TO-147 | The server that gives each agent the own Tools of Cogwork (MS-04) is not a row of the list, and a person cannot turn it off, edit it or remove it here. The names `cogwork` and `cogwork-direct` are reserved for it (SP-TO-76). | Not a UI row. | MS-04 |
| SP-TO-148 | The read-only state when the Settings file of the selected level does not parse (SP-FR-116): each server switch and each reset button must be at 50 % opacity and not react, with the tooltip of SP-FR-172. When the machine file holds the server list, "Add server", "Edit", "Remove" and "Add" must be disabled too. | The switch of the prototype is page state and ignores the files. | SET-24; Cogwork (`tools-enabled.tsx`) |
| SP-TO-149 | The problem display (SP-D16) for the on and off key of a server in a file: a value that is not `true` or `false`, a key in a Project file for a server that the machine does not have, a server entry that is not valid. The banner lists them (SP-FR-144). A server row has no place for the warning line of SP-FR-146: the build must give it one. | The values are not in the fixture files. | SP-D16, SET-08, PF-16 |
| SP-TO-150 | The focus in the dialogs: the first field that a person can change gets the focus when the dialog opens ("Name"; in edit mode the first field after it); after a failed submit the focus goes to the field with the message; after a close the focus goes back to the control that opened the dialog, or to the list when that row is gone. | The prototype uses the defaults of the dialog part and does not move the focus to a message. | Cogwork (`tools-dialog.tsx`) |
| SP-TO-151 | A change of a server by an agent while the edit dialog of that server is open (not a removal): the build must decide if the form keeps the draft and the save replaces the change, or if the dialog says that the server changed. | No second writer in the prototype. | MS-10b |
| SP-TO-152 | Limits of the form with no rule in the prototype: the length of a command, an argument, a URL and a value; the count of variable rows. A name is 48 characters at most (SP-TO-76). | The prototype has only the rules of SP-TO-76 to SP-TO-86. | Cogwork (`tools-form.ts`) |

## Different from t3code, on purpose

| ID | What | Reason |
| --- | --- | --- |
| SP-TO-130 | The page always shows. In t3code it shows only when the Labs setting for the gateway is on. | MS-07 is In. MS-09 is Later. |
| SP-TO-131 | Each server row has an on and off switch, for the machine and for a Project. t3code stores the value and has no switch. | MS-02 and SET-06. |
| SP-TO-132 | A server row has a reset button and no mark for the source of the value. | SET-10; SP-D1. |
| SP-TO-133 | The switch is before the "More" button. The reset button is after the name. | The same places as on a setting row. |
| SP-TO-134 | The notice for a Project is "MCP servers apply to all projects. Select All projects to add, edit or remove them." t3code: "MCP servers apply to the whole environment. Select All projects to change them." | The switch does change for a Project. "environment" is not a Cogwork word. |
| SP-TO-135 | A URL server that needs a sign-in is in "Needs sign-in" with no status note and a disabled "Sign in" button. The t3code banner "The MCP gateway is off, so you can't sign in here." with "Open Labs" does not show. | This is the t3code state with the gateway off. Cogwork has no Labs page. |
| SP-TO-136 | The list has two groups. It has no group "Signed in", no note "Plain HTTP", and no second form of a note for a signed-in server. | MS-09 is Later. |
| SP-TO-137 | The remove confirmation has one description. t3code has a second one for a signed-in server ("…, and T3 Code signs out of it."). | MS-09 is Later. |
| SP-TO-138 | The dialog description is "Every agent gets it." (t3code: "Every agent in this environment gets it."). The helper text says "this machine's environment variables". | Cogwork has one machine. |
| SP-TO-139 | The reserved server names are `cogwork` and `cogwork-direct` (t3code: `t3-code`, `t3-code-direct`). | Product name. Accepted with the prototype (SP-Q326). |
| SP-TO-140 | The agent with the driver `cursor` has the name "Cursor" (t3code: "Grok Build"). The empty state names "Claude, Codex or Cursor". | R4. |
| SP-TO-141 | A server row has a terminal icon or a globe icon. t3code shows the icon that the server gives, or the icon of its site. | No icon source in the prototype. Accepted with the prototype. |
| SP-TO-142 | The dot of the notes "Local", "Uses headers" and "No sign-in" is muted grey. t3code uses its "ready" colour. | The look of the prototype. |
| SP-TO-143 | The dialog form scrolls in a box of 60 % of the window height. | `@cogwork/ui` has no dialog panel part. |
| SP-TO-144 | "Add server", the "More" menu and the section "Found in your agents" always show. In t3code they need a permission of the connection (`canManage`), and a locked control shows "Managed by ${organization}." | Remote and multi-user are out of scope. |
| SP-TO-145 | The words "T3 Code" are "Cogwork" in each text. | Product name. |

## Left out

| Row of t3code | Answer (Defer / Reject) | Reason or feature ID |
| --- | --- | --- |
| "Sign in" that works, "Sign out" ("Signing out…"), the sign-in dialog, the automatic sign-in after an add, the toasts "Signed in to ${server}", "Signed out of ${server}", "Couldn't sign out of ${server}" | Defer | MS-09 |
| Group "Signed in" and the three notes for a signed-in server | Defer | MS-09 |
| Note "Plain HTTP" | Defer | MS-09. Its text is about the sign-in that the gateway sends. |
| Banner "The MCP gateway is off…" (three forms) with "Open Labs" | Defer | MS-09. Cogwork has no Labs page. |
| "MCP gateway" switch (Labs page) | Defer | MS-09 |
| Managed policy: the building icon and "Managed by ${organization}." | Reject | Multi-user, out of scope. |
| "This connection lacks permission to change settings on the selected environment."; the state with no environment; the empty state "No MCP servers configured on this environment." | Reject | Remote, out of scope. |
| Sources Kiro, Antigravity, fx | Defer | R4 |
| The source mark and the chain view on a server row (first-pass rows SP-606, SP-634) | Reject | SP-D1 |
| A list of the tools of a server | Defer | MS-12 |
| A switch for a server or a Skill on one thread | Defer | MS-11 |
| Hide a Skill from each agent (`disabledSkills`) | Defer | MS-03 |
| Add, edit or remove a server for one Project on this page | Defer | MS-02 is In for the on and off value. t3code has no UI for a server of one Project; the prototype has none (SP-Q322). |

## Accepted with the prototype

| ID | Question | Answer (what the prototype does) |
| --- | --- | --- |
| SP-Q320 | What does a URL server with an OAuth sign-in show while the gateway is Later? | The row is in "Needs sign-in" with a disabled "Sign in" button, no status note and no explanation (SP-TO-25). |
| SP-Q321 | Is a switch on each row the right form for a server that is on or off for a Project? | Yes: a switch and a reset button (SP-TO-28, SP-TO-32). The source mark is gone: SP-D1. |
| SP-Q322 | Can a Project add, edit or remove a server in Settings (MS-02)? | No. For a Project, only the switch and its reset work. |
| SP-Q323 | Can the Project file turn a server on or off? | Yes. The value resolves through the Project file, between the Project value and the machine value (SP-TO-33). A person cannot change it on the page. |
| SP-Q325 | Which words does the Project notice use? | "MCP servers apply to all projects. Select All projects to add, edit or remove them." |
| SP-Q326 | Which server names are reserved? | `cogwork` and `cogwork-direct`. |
| SP-Q327 | Does "Client registration" (Manual) stay? | Yes. The toggle and the four fields show for each URL server (SP-TO-65 to SP-TO-71). SP-TO-127 is the check that stays. |
| SP-Q328 | Does Cogwork read `~/.cursor/mcp.json` for the agent "Cursor"? | The page lists Cursor as a source with that file. SP-TO-127 is the check that stays. |
| SP-Q329 | When a turned-off server needs a sign-in, which group holds it? | "Other servers", with the note "Turned off". |
| SP-D15 | Which words name the two levels on this page? | Set A: "Applying settings for", "All projects", "Reset to default", "Reset to inherited value". |
| SP-D16 | How does a problem of a Settings file show on this page? | Display A: the banner at the top of the page. SP-TO-149 is what the build must add for a server row. |

## Answered: the questions that were open

Each question of this table has an answer in [the answers to the open questions](./settings-pages-catalog-open-questions-answers.md) ([part 2](./settings-pages-catalog-open-questions-answers-2.md)). That answer has priority over the last column of the row.

| ID | Question | What the prototype shows |
| --- | --- | --- |
| SP-TO-153 | Can a server exist for one Project only (added by an agent from a thread, MS-10b with MS-02)? If yes, how does this page show it? | The page shows the machine list at each level. See SP-TO-146. |
| SP-TO-154 | Where does a person see or change the plugins of a Harness (MS-05, In)? | No row on this page and no row in any part of this catalog. The survey of t3code found no plugin row on the Tools page. |
| SP-TO-155 | Does the disabled "Sign in" button (SP-TO-25) get a tooltip or a text with the cause? | No tooltip and no text (SP-Q320 accepted the row as it is; the cause is not shown to a person). |
| SP-Q324 | How does the table of Setting definitions hold a setting with an identity (one key for each server)? What is the key? | The prototype shows no answer: the page keeps the values by itself. ADR 0062 says that the switch is a setting whose key has a second part, the identity of the server. It does not give the key. See SP-TO-111. |
