# The settings page for MCP servers, and the agent that changes them

An MCP server is a source of more tools for an agent. This area is the page "Tools" of Settings, which
is about these servers, and the Cogwork Tool with which an agent works on the same list. It also has the
pages for the Plugins and the Connections, because a Plugin holds MCP servers and no other feature has
these pages. The switch of a server for one Project is the feature MS-02, and the sign-in to a server in
a thread is AQ-09.

## The page "Tools"

This feature is for a person who wants to set up an MCP server in Settings, or to see how one is. The rows
of the pages "Plugins" and "Connections" are in the same feature.

<!-- decisions:features MS-07 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **MS-07** (feature, In, chat only, proof: scenario) Settings page for MCP servers (N) · Reason: Replaces MS-01, which is wrong now · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: A page lists the MCP servers of the environment, each with an icon and a status. The person adds, edits, and removes a server: command or URL, arguments, headers or variables with a Secret mark, OAuth client. The person adds, edits, removes, and signs in to MCP servers. "Found in your agents" copies a server from the config of Claude, Codex, Cursor SDK, Kiro, Antigravity, or fx. The page shows only when the MCP gateway is on [S].
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/tools.md`
    - `.repos/t3code/apps/web/src/components/settings/ToolsSettingsPanel.tsx`
    - `.repos/t3code/apps/web/src/components/settings/toolsSettings.logic.ts`
    - `.repos/t3code/apps/web/src/components/settings/McpServerDialog.tsx`
    - `.repos/t3code/apps/web/src/components/settings/mcpServerForm.logic.ts`
    - `.repos/t3code/apps/server/src/mcpApps/McpSignIn.ts`
    - `.repos/t3code/apps/server/src/mcp/McpClientOAuth.ts`
    - `.repos/t3code/apps/server/src/mcp/resolveAgentTools.ts`
    - `.repos/t3code/apps/server/src/mcp/mcpEnvironmentReferences.ts`
    - `.repos/t3code/apps/server/src/mcpServerSecrets.ts`
    - `.repos/t3code/apps/server/src/serverSettings.ts`
    - `.repos/t3code/packages/contracts/src/agentTools.ts`
  - Acceptance lines
    - In [mcp-settings-agent-2.md](mcp-settings-agent-2.md): MS-07.1, MS-07.2, MS-07.3, MS-07.4, MS-07.5, MS-07.6, MS-07.7, MS-07.8, MS-07.9, MS-07.10, MS-07.11, MS-07.12, MS-07.13, MS-07.14, MS-07.15, MS-07.16, MS-07.17, MS-07.18, MS-07.19, MS-07.20, MS-07.21, MS-07.22, MS-07.23, MS-07.24, MS-07.25, MS-07.26, MS-07.27, MS-07.28, MS-07.29, MS-07.30, MS-07.31, MS-07.32, MS-07.33, MS-07.34, MS-07.35, MS-07.36, MS-07.37, MS-07.38, MS-07.39, MS-07.40, MS-07.41, MS-07.42, MS-07.43, MS-07.44, MS-07.45, MS-07.46, MS-07.47, MS-07.48, MS-07.49, MS-07.50, MS-07.51, MS-07.52, MS-07.53, MS-07.54, MS-07.55, MS-07.56, MS-07.57, MS-07.58, MS-07.59, MS-07.60, MS-07.61, MS-07.62, MS-07.63, MS-07.64, MS-07.65, MS-07.66, MS-07.67, MS-07.68, MS-07.69, MS-07.70, MS-07.71, MS-07.72, MS-07.73, MS-07.74
    - In [mcp-settings-agent-3.md](mcp-settings-agent-3.md): MS-07.75, MS-07.76, MS-07.77, MS-07.78, MS-07.79, MS-07.80, MS-07.81, MS-07.82, MS-07.83, MS-07.84, MS-07.85, MS-07.86, MS-07.87, MS-07.88, MS-07.89, MS-07.90, MS-07.91, MS-07.92, MS-07.93, MS-07.94, MS-07.95, MS-07.96, MS-07.97, MS-07.98, MS-07.99, MS-07.100, MS-07.101, MS-07.102, MS-07.103, MS-07.104, MS-07.105, MS-07.106, MS-07.107, MS-07.108, MS-07.109, MS-07.110, MS-07.111, MS-07.112, MS-07.113, MS-07.114, MS-07.115, MS-07.116, MS-07.117, MS-07.118, MS-07.119, MS-07.120, MS-07.121, MS-07.122, MS-07.123, MS-07.124, MS-07.125, MS-07.126, MS-07.127, MS-07.128, MS-07.129, MS-07.130, MS-07.131, MS-07.132, MS-07.133, MS-07.134, MS-07.135, MS-07.136, MS-07.137, MS-07.138, MS-07.139, MS-07.140, MS-07.141
    - In [mcp-settings-agent-4.md](mcp-settings-agent-4.md): MS-07.142, MS-07.143, MS-07.144, MS-07.145, MS-07.146, MS-07.147, MS-07.148, MS-07.149, MS-07.150, MS-07.151, MS-07.152, MS-07.153, MS-07.154, MS-07.155, MS-07.156, MS-07.157, MS-07.158, MS-07.159, MS-07.160, MS-07.161, MS-07.162, MS-07.163, MS-07.164, MS-07.165, MS-07.166, MS-07.167, MS-07.168, MS-07.169, MS-07.170, MS-07.171, MS-07.172, MS-07.173, MS-07.174, MS-07.175, MS-07.176, MS-07.177, MS-07.178, MS-07.179, MS-07.180, MS-07.181, MS-07.182, MS-07.183, MS-07.184, MS-07.185, MS-07.186, MS-07.187, MS-07.188, MS-07.189, MS-07.190, MS-07.191, MS-07.192, MS-07.193, MS-07.194, MS-07.195, MS-07.196, MS-07.197, MS-07.198, MS-07.199
  - Rows that bear on it
    - In [mcp-project-skills-2.md](mcp-project-skills-2.md): AM-01
    - In [mcp-project-skills-3.md](mcp-project-skills-3.md): AM-12, SP-TO-2, SP-TO-5, SP-TO-6, SP-TO-11, SP-TO-13, SP-TO-19, SP-TO-26, SP-TO-28, SP-TO-29, SP-TO-30, SP-TO-32, SP-TO-34, SP-TO-37, SP-TO-45, SP-TO-111, SP-TO-112, SP-TO-113, SP-TO-123, SP-TO-131, SP-TO-132, SP-TO-153, SP-TO-33
    - In [process-rules-3.md](process-rules-3.md): DL-08, DL-04, DL-09, DL-15, MA-308
    - In [harness-setup-accounts-17.md](harness-setup-accounts-17.md): SET-06
    - In [mcp-settings-agent-4.md](mcp-settings-agent-4.md): SP-TO-130, SP-D20, SP-TO-144
    - In [mcp-settings-agent-5.md](mcp-settings-agent-5.md): SP-TO-1, SP-TO-3, SP-TO-4, SP-TO-7, SP-TO-8, SP-TO-9, SP-TO-10, SP-TO-12, SP-TO-14, SP-TO-15, SP-TO-16, SP-TO-17, SP-TO-18, SP-TO-20, SP-TO-21, SP-TO-22, SP-TO-23, SP-TO-24, SP-TO-27, SP-TO-35, SP-TO-36, SP-TO-38, SP-TO-39, SP-TO-40, SP-TO-41, SP-TO-42, SP-TO-43, SP-TO-44, SP-TO-46
    - In [mcp-settings-agent-6.md](mcp-settings-agent-6.md): SP-TO-47, SP-TO-48, SP-TO-49, SP-TO-50, SP-TO-52, SP-TO-53, SP-TO-54, SP-TO-55, SP-TO-56, SP-TO-57, SP-TO-58, SP-TO-59, SP-TO-60, SP-TO-61, SP-TO-62, SP-TO-63, SP-TO-64, SP-TO-65, SP-TO-66, SP-TO-67, SP-TO-68, SP-TO-69, SP-TO-70, SP-TO-71, SP-TO-73, SP-TO-74, SP-TO-75
    - In [mcp-project-skills-6.md](mcp-project-skills-6.md): SP-TO-76, SP-TO-147
    - In [mcp-settings-agent-7.md](mcp-settings-agent-7.md): SP-TO-77, SP-TO-78, SP-TO-79, SP-TO-80, SP-TO-81, SP-TO-82, SP-TO-83, SP-TO-84, SP-TO-85, SP-TO-86, SP-TO-87, SP-TO-88, SP-TO-109, SP-TO-110, SP-TO-114, SP-TO-115, SP-TO-116, SP-TO-117, SP-TO-118, SP-TO-119, SP-TO-120, SP-TO-121, SP-TO-122, SP-TO-135, SP-TO-136, SP-TO-137, SP-TO-138, SP-TO-139, SP-TO-141, SP-TO-142, SP-TO-143, SP-TO-145, SP-TO-150
    - In [harness-setup-options-6.md](harness-setup-options-6.md): SP-TO-127, SP-05
    - In [mcp-project-skills-4.md](mcp-project-skills-4.md): SP-TO-133, SP-TO-134, SP-TO-148, SP-TO-149, SP-Q321, SP-Q322, SP-Q324, SP-Q325, MA-Q12, SP-FR-172, SP-FR-133, SP-FR-141, MA-753, PO-A3, RD-644, AS-6604, AS-6606, AS-6501, RD-2118
    - In [mcp-settings-agent-8.md](mcp-settings-agent-8.md): SP-TO-151, SP-TO-152, SP-TO-155, QG-2, SP-Q326, SP-Q327, SP-Q329, LO-48, LO-49, MA-1119, SET-08, SET-09, SET-10, SET-24, SP-FR-241, SP-FR-248, SP-FR-27, SP-FR-60, SP-FR-207, SP-FR-243, SP-FR-260, MA-302, MA-303, RD-645, RD-646, AS-6601, AS-6603
    - In [harness-setup-accounts-18.md](harness-setup-accounts-18.md): SP-D1, SP-D16, SP-FR-266, AM-14
    - In [issues-4.md](issues-4.md): SP-D5, DA-07
    - In [harness-setup-accounts-5.md](harness-setup-accounts-5.md): SP-D8, SP-D12
    - In [git-workspace-worktrees-16.md](git-workspace-worktrees-16.md): SP-D15
    - In [git-workspace-worktrees-3.md](git-workspace-worktrees-3.md): SP-D19
    - In [composer-input-mentions-2.md](composer-input-mentions-2.md): SP-FR-109
    - In [diffs-files-6.md](diffs-files-6.md): SP-FR-110, SP-FR-112, SP-FR-116, SP-FR-132, SP-FR-144, SP-FR-117
    - In [git-guards-5.md](git-guards-5.md): SP-FR-113, SP-FR-134
    - In [diffs-files-7.md](diffs-files-7.md): SP-FR-146, SP-FR-138
    - In [harness-test-recordings-3.md](harness-test-recordings-3.md): MA-1134
    - In [git-branches-commit-8.md](git-branches-commit-8.md): PO-23
    - In [mcp-project-skills-5.md](mcp-project-skills-5.md): AS-6602
    - In [mcp-settings-agent-9.md](mcp-settings-agent-9.md): AS-6605, AS-6607, AS-6609, AS-6613, SP-FR-142, RD-933, RD-1105, RD-617, RD-618, RD-619, RD-620, RD-621, RD-623, RD-624, RD-625, RD-626, RD-627, RD-628, RD-629, RD-630, RD-631, RD-654, RD-655, RD-656, RD-805, RD-806, RD-807, RD-808, RD-809, RD-811, RD-812, RD-823, RD-824, RD-903, RD-904, RD-905, RD-906, RD-907, RD-105, RD-119, RD-121, RD-124, RD-212, RD-213, RD-214, RD-233
    - In [issues-5.md](issues-5.md): AS-5106, RD-622, RD-810, RD-1817
    - In [deletion-desktop.md](deletion-desktop.md): AS-7402, AS-7403, MA-305, MA-328
    - In [diffs-files-9.md](diffs-files-9.md): RD-634
    - In [mcp-project-skills-8.md](mcp-project-skills-8.md): RD-222
    - In [mcp-settings-agent-10.md](mcp-settings-agent-10.md): RD-314, RD-406, RD-408, RD-504, RD-536, RD-546, RD-547, RD-1503, RD-1506, RD-1630, RD-1631, RD-1802, RD-1815, RD-1816, RD-1818, RD-1819, RD-1820, RD-1821, RD-1433, RD-1434, RD-1435, RD-1436, RD-1437, RD-1438
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The agent lists the MCP servers

This feature is for an agent that needs to know which MCP servers there are.

<!-- decisions:features MS-10a -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **MS-10a** (feature, In, chat only, proof: scenario) The agent lists the MCP servers (T) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/tools.md`
    - `.repos/t3code/apps/server/src/mcp/toolkits/environment/tools.ts`
    - `.repos/t3code/apps/server/src/mcp/toolkits/environment/handlers.ts`
    - `.repos/t3code/apps/server/src/mcp/McpToolAccess.ts`
    - `.repos/t3code/packages/shared/src/t3McpToolPresentation.ts`
  - Acceptance lines
    - In [mcp-settings-agent-10.md](mcp-settings-agent-10.md): MS-10a.1, MS-10a.2, MS-10a.3, MS-10a.4, MS-10a.5, MS-10a.6, MS-10a.7, MS-10a.8, MS-10a.9, MS-10a.10
  - Rows that bear on it
    - In [approvals-questions-8.md](approvals-questions-8.md): TO-11
    - In [harness-setup-accounts-19.md](harness-setup-accounts-19.md): AM-02
    - In [approvals-questions-5.md](approvals-questions-5.md): AM-04, EN-17, MA-Q3
    - In [git-branches-commit-8.md](git-branches-commit-8.md): FS-R2
    - In [issues-6.md](issues-6.md): TO-22, TO-23
    - In [approvals-questions-12.md](approvals-questions-12.md): TO-40
    - In [mcp-settings-agent-10.md](mcp-settings-agent-10.md): MA-429, AS-6610
    - In [mcp-settings-agent-7.md](mcp-settings-agent-7.md): SP-TO-110
    - In [mcp-project-skills-6.md](mcp-project-skills-6.md): SP-TO-147
    - In [mcp-project-skills-3.md](mcp-project-skills-3.md): SP-TO-153
    - In [mcp-settings-agent-8.md](mcp-settings-agent-8.md): AS-6603
    - In [issues-8.md](issues-8.md): AS-6504
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The agent changes the MCP servers

This feature is for a person who wants to set up an MCP server in a conversation, and not in Settings.

<!-- decisions:features MS-10b -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **MS-10b** (feature, In, chat only, proof: scenario) The agent adds, changes, removes an MCP server (T) · Reason: #1524, AM-02: only for a thread in Full access. Change (2026-12-10): Only for a thread in Full access that is not in plan mode. · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697) [3](https://github.com/audio-dog/cogwork/issues/1524#issuecomment-7602635332) [4](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7602704771)
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/tools.md`
    - `.repos/t3code/apps/server/src/mcp/toolkits/environment/tools.ts`
    - `.repos/t3code/apps/server/src/mcp/toolkits/environment/handlers.ts`
    - `.repos/t3code/apps/server/src/mcp/McpToolAccess.ts`
    - `.repos/t3code/apps/server/src/mcpApps/McpSignIn.ts`
    - `.repos/t3code/apps/server/src/serverSettings.ts`
    - `.repos/t3code/apps/server/src/mcpServerSecrets.ts`
    - `.repos/t3code/packages/shared/src/t3McpToolPresentation.ts`
    - `.repos/t3code/apps/server/src/secrets/SecretRequests.ts`
    - `.repos/t3code/packages/contracts/src/agentTools.ts`
  - Acceptance lines
    - In [mcp-settings-agent-10.md](mcp-settings-agent-10.md): MS-10b.1, MS-10b.2, MS-10b.3, MS-10b.4, MS-10b.5, MS-10b.6, MS-10b.7, MS-10b.8, MS-10b.9, MS-10b.10, MS-10b.11, MS-10b.12, MS-10b.13, MS-10b.14
    - In [mcp-settings-agent-11.md](mcp-settings-agent-11.md): MS-10b.15, MS-10b.16, MS-10b.17, MS-10b.18, MS-10b.19, MS-10b.20, MS-10b.21, MS-10b.22, MS-10b.23, MS-10b.24, MS-10b.25, MS-10b.26, MS-10b.27, MS-10b.28, MS-10b.29, MS-10b.30
  - Rows that bear on it
    - In [harness-setup-accounts-19.md](harness-setup-accounts-19.md): AM-02
    - In [approvals-questions-8.md](approvals-questions-8.md): TO-11
    - In [mcp-project-skills-3.md](mcp-project-skills-3.md): SP-TO-153, SP-TO-28, SP-TO-112, SP-TO-113, SP-TO-123
    - In [approvals-questions-5.md](approvals-questions-5.md): AM-04, EN-17, EN-19, MA-Q3
    - In [git-branches-commit-8.md](git-branches-commit-8.md): FS-R2, PO-23
    - In [issues-6.md](issues-6.md): TO-22, TO-23, TO-30
    - In [approvals-questions-12.md](approvals-questions-12.md): TO-40
    - In [mcp-project-skills-4.md](mcp-project-skills-4.md): PO-A3, MA-Q12
    - In [harness-setup-accounts-17.md](harness-setup-accounts-17.md): SET-06
    - In [mcp-settings-agent-5.md](mcp-settings-agent-5.md): SP-TO-44, SP-TO-41
    - In [mcp-project-skills-6.md](mcp-project-skills-6.md): SP-TO-76
    - In [mcp-settings-agent-7.md](mcp-settings-agent-7.md): SP-TO-80, SP-TO-88, SP-TO-109, SP-TO-110, SP-TO-78, SP-TO-79, SP-TO-81, SP-TO-82, SP-TO-83, SP-TO-84, SP-TO-85, SP-TO-86
    - In [mcp-settings-agent-8.md](mcp-settings-agent-8.md): AS-6603
    - In [mcp-settings-agent-10.md](mcp-settings-agent-10.md): AS-6610, MA-429
    - In [mcp-settings-agent-11.md](mcp-settings-agent-11.md): AS-6611, AS-6702
    - In [issues-8.md](issues-8.md): AS-6504
    - In [mcp-settings-agent-6.md](mcp-settings-agent-6.md): SP-TO-61
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The next sections

The sections that come after this point are in these files:

- [mcp-settings-agent-13.md](mcp-settings-agent-13.md)
