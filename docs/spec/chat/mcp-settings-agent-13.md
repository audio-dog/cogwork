# MCP settings agent: the next sections of the area (part 13)

This file continues [mcp-settings-agent.md](mcp-settings-agent.md). It holds the next sections of that
file.

## Not in this spec

These features have the answer Later: the section "Found in your agents", the MCP gateway, a switch
for one thread, and a list of the tools of a server.

<!-- decisions:out-of-scope MS-08, MS-09, MS-11, MS-12 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **MS-08** (feature, Later, chat only, proof: none, the answer is Later) "Found in your agents" (N) · Reason: Change (2026-12-21): DL-08 removes the scan that this feature reads; Later until a decision gives it a source. · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697) [3](https://github.com/audio-dog/cogwork/issues/1532#issuecomment-7786194126)
  - In t3code: The page lists the servers in the config files of Claude, Codex, Cursor SDK, Kiro, Antigravity, and fx. **Add** copies one to the t3code list. Written keys do not copy. t3code does not change those files. t3code signs in to HTTP MCP servers. Each agent reaches them through t3code. When it is off, only Claude and Codex use `oauth`.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/tools.md`
    - `.repos/t3code/apps/server/src/mcp/AgentMcpServers.ts`
    - `.repos/t3code/packages/contracts/src/settings.ts`
  - Rows that bear on it
    - In [mcp-project-skills-3.md](mcp-project-skills-3.md): AM-12
    - In [harness-setup-accounts-18.md](harness-setup-accounts-18.md): AM-14
    - In [process-rules-3.md](process-rules-3.md): DL-08
    - In [mcp-settings-agent-4.md](mcp-settings-agent-4.md): SP-TO-144
    - In [mcp-settings-agent-11.md](mcp-settings-agent-11.md): SP-Q328, SP-TO-51, SP-TO-72, SP-TO-89, SP-TO-90, SP-TO-91, SP-TO-92, SP-TO-93, SP-TO-94, SP-TO-95, SP-TO-96, SP-TO-97, SP-TO-98, SP-TO-99, SP-TO-100
    - In [mcp-settings-agent-5.md](mcp-settings-agent-5.md): SP-TO-46
    - In [mcp-settings-agent-6.md](mcp-settings-agent-6.md): SP-TO-47, SP-TO-48, SP-TO-53, SP-TO-74
    - In [mcp-settings-agent-7.md](mcp-settings-agent-7.md): SP-TO-87
    - In [mcp-settings-agent-12.md](mcp-settings-agent-12.md): SP-TO-101, SP-TO-102, SP-TO-103, SP-TO-104, SP-TO-105, SP-TO-106, SP-TO-107, SP-TO-108, SP-TO-124, SP-TO-125, SP-TO-126, SP-TO-129, SP-TO-140
    - In [harness-setup-options-6.md](harness-setup-options-6.md): SP-TO-127
    - In [mcp-project-skills-4.md](mcp-project-skills-4.md): AS-6604
    - In [mcp-settings-agent-9.md](mcp-settings-agent-9.md): AS-6613
- **MS-09** (feature, Later, chat only, proof: none, the answer is Later) MCP gateway (N) · Reason: Labs · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: A switch. t3code signs in to HTTP MCP servers, and agents reach them through t3code. Settings → Tools groups servers as Signed in, Needs sign-in, and Other, with Sign in, Sign out, and Check again.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/tools.md`
    - `.repos/t3code/apps/server/src/mcp/McpGateway.ts`
    - `.repos/t3code/packages/contracts/src/settings.ts`
  - Rows that bear on it
    - In [mcp-project-skills-2.md](mcp-project-skills-2.md): AM-01
    - In [process-rules-3.md](process-rules-3.md): DL-04
    - In [mcp-settings-agent-4.md](mcp-settings-agent-4.md): SP-D20, SP-TO-130
    - In [mcp-settings-agent-7.md](mcp-settings-agent-7.md): SP-TO-135, SP-TO-136, SP-TO-137
    - In [mcp-settings-agent-8.md](mcp-settings-agent-8.md): SP-TO-155, QG-2, MA-302
- **MS-11** (feature, Later, chat only, proof: none, the answer is Later) A switch for an MCP server on one thread (+) · Reason: #1524, AM-12. t3code stores the switch and has no UI for it · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1524#issuecomment-7602635332) [3](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7602704771)
  - Rows that bear on it
    - In [mcp-project-skills-3.md](mcp-project-skills-3.md): AM-12
- **MS-12** (feature, Later, chat only, proof: none, the answer is Later) A list of the tools of an MCP server (+) · Reason: #1524, AM-12 · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1524#issuecomment-7602635332) [3](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7602704771)
  - Rows that bear on it
    - In [mcp-project-skills-3.md](mcp-project-skills-3.md): AM-12
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Rows that a different row replaced

Each of these rows has only a pointer to the row that replaced it. The features above list the rows that
replaced them.

<!-- decisions:rows SP-TO-25, SP-TO-146, SP-Q320 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **SP-TO-25** (prototype item, state, shared, proof: none, replaced by SP-D20) Replaced by SP-D20. Setting: not a setting · Reason: `settings/ToolsSettingsPanel.tsx:488-497` (`tools-servers.tsx` `DisabledSignIn`) S MS-07, MS-09 · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/research/settings-pages-catalog-tools-server-row-actions-sp-to-25-to-sp-to-39.md) [2](https://github.com/audio-dog/cogwork/issues/1764#issuecomment-7849488052) [3](https://github.com/audio-dog/cogwork/issues/1739#issuecomment-7849499087)
- **SP-TO-146** (prototype item, behaviour, shared, proof: none, replaced by SP-TO-153) Replaced by SP-TO-153. · Reason: t3code has no UI for it; the prototype has none. MS-02, MS-10b; survey ("An agent can add a server, or switch one off, for one project. The page cannot.") · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/research/settings-pages-catalog-tools-build-notes-sp-to-109-to-sp-to-148.md)
- **SP-Q320** (decision, shared, proof: none, replaced by SP-D20) Replaced by SP-D20. · Reason: What does a URL server with an OAuth sign-in show while the gateway is Later? · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/research/settings-pages-catalog-tools-build-notes-sp-to-149-to-sp-d16.md) [2](https://github.com/audio-dog/cogwork/issues/1739#issuecomment-7849205860) [3](https://github.com/audio-dog/cogwork/issues/1764#issuecomment-7849488052) [4](https://github.com/audio-dog/cogwork/issues/1739#issuecomment-7849499087)
<!-- prettier-ignore-end -->
<!-- decisions:end -->
