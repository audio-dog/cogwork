## Could not confirm

### Keybindings

- No behaviour was run. Each claim on focus, on the order of rows and on what a key press does is from the code.
- The order of ids in a group when two ids differ only in case or in a `.`: it comes from `localeCompare`, and I did not run it.
- The feature ID of each command. The audit says that only five ids are text in the inventory, and that the other matches are an inference.
- The feature of `pullRequest.copyNumber`. I read only that the pull request detail panel handles it. If a thread row in Cogwork shows a pull request number, the command can be In with SH-10.
- What `chat.newLocal` does. The audit did not read its handler, and I read only that `chatRouteCommands.ts` calls `startNewLocal`.
- What the server does with `replace` and with a remove (`upsertKeybindingRule`, `removeKeybindingRule` in `srv/kb:754-817`). I read the client calls only.
- How a `script.{id}.run` rule is made. The files `projectScripts.ts` and `projectScriptEditor.tsx` have the code; I did not read them.
- Whether a person can discard a `when` draft with one action. I found no such control.
- The form of the Cogwork rule that removes a default. ADR 0062 says only that such a rule exists.
- Whether Cogwork has a "reset all" action. t3code has none on this page, and ADR 0062 does not name one.
- Whether Cogwork keeps the `isDesktop` condition on the two jump sets. In t3code it stops `mod+1` to `mod+9` in a browser.
- Which editor "Open keybindings.json" uses in Cogwork. t3code uses the preferred editor of the person (`useOpenInPreferredEditor`), which I did not read.

### Providers

- The interaction type (browser, terminal, device code, paste of a code) that the server gives for each of Claude, Codex and Cursor. The web code shows what the server sends.
- Whether a Claude account gets a sign-in step in the "Add" dialog. Only Codex has the button "Sign in to Codex" in source.
- The words that Cogwork uses for the folder field (rows 13, 15). t3code uses the names of the environment variables.
- Whether Cogwork keeps the field "Shadow home path" (row 14). HA-07 says that Cogwork makes that folder.
- Whether the id of an account is a field in the "Add" dialog (row 28) or comes from the label only.
- Where on this page Cogwork shows the usage state of an account (HA-18) and the early notice of HA-14. t3code has neither on the card.
- The default mode of "Compact idle threads" (row 33).
- The other values of the type select in the custom model editor.
- The full row controls of a usage source (row 30) and the strings of the Codex managed runtime (PS-03b). Both are Later and were read by search only.
- The exact auth labels ("{method}") that the server sends for each driver.
- Whether the secret source menu of `SecretSourceInput` shows when no secret provider is configured. SE-02 and SE-03 are Later.
- The place of rows 34 to 38 in the Cogwork pages. t3code has them on Threads and Maintenance.
- No behaviour was run. Each layout claim (two columns, opacity, order) is from the class names and the code.

### Tools

- I did not find a guard that blocks the URL `/settings/tools` when the gateway is off. Only the sidebar entry and the search entry are hidden. [S] `apps/web/src/routes/_chat.settings.tsx` has no such check.
- The words of the error text in the load error rows and in the failed save. They come from the server through `formatEnvironmentQueryError`. I did not read that function.
- The sort rank of a row in each group in practice. I read `serverSortRank` but did not run it.
- The server rules that give `signed-out`, `no-sign-in` and `unreachable`. I read only the contract comment, not the server code.
- How Claude and Codex use the `oauth` field when the gateway is off. [D] only.
- The icons: I did not read `McpServerIcon.tsx` or `ProviderInstanceIcon.tsx`.
- What the names in `dropped` are (the settings that T3 Code does not keep). The contract comment says "such as a working folder or timeouts". I did not read the full parser.
- If Settings has a control to clear `dismissedMcpSignIns`. A search of `apps/web/src` found the key only in `McpSignInAction.tsx`.
- The audit (`feature-inventory-audit/settings.md`, MS-07) names "Cursor SDK" as a source. The source code names the agent "Grok Build" with the driver `cursor`. I did not find the cause of the name.
- The answer for a Project-level MCP server UI (MS-02). The decision row has no note, and t3code has no UI.
