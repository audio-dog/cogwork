# Workflow editor: the rows of its features (part 23)

This file holds the words of acceptance lines and rows that the features of `workflow-editor.md` list.

<!-- decisions:rows MD-04, MD-09 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **MD-04** (decision, AFK, proof: none, the order of two tickets: no build proves it) The ticket that deletes the Workflow store of `main` waits for the `ready-for-human` ticket of WI-11, in which the maintainer moves the custom Workflows of `main` by hand. The first start of the daemon after the merge of the deletion deletes the old table `workflows`, and the custom Workflows with it. · Reason: The maintainer decided (2026-12-24). ADR 0015 permits the loss, and it does not ask for it. · Sources: [1](https://github.com/audio-dog/cogwork/issues/1537)
- **MD-09** (decision, AFK, proof: scenario) **The hover card of an MCP server in the row "Uses" shows the name of the server, "MCP server" and its state, and no names of tools.** t3code shows the names of the tools of an MCP server in no place of its window: Settings → Tools has the server, where it comes from, and its state. A list of the tools of a server stays Later (AM-12, MS-12). The acceptance line AU-05.82 and the prototype item WE-59 lose the words "and the names of its tools". · Reason: The maintainer decided (2026-12-24): "How does t3code handle this? Let's copy that." Checked in `.repos/t3code` (`apps/web/src/components/settings/ToolsSettingsPanel.tsx`; `listTools` is only in `apps/server/src/mcpApps/McpAppRequests.ts`, for an MCP app of a live thread). · Sources: [1](https://github.com/audio-dog/cogwork/issues/1537)
<!-- prettier-ignore-end -->
<!-- decisions:end -->
