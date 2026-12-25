# MCP servers of a Project, the Cogwork Tools in a session, plugins and Skills

This area is about what an agent has when its session starts. A person gives an MCP server to the
agents of one Project, or takes it away from them. Cogwork gives each session its own Tools, and the
Skills that it ships. A plugin that the person installed in a Harness loads with that Harness. The `/`
menu of the composer shows the Skills to the person.

The Settings page of the MCP servers, and the Tool with which an agent changes them, are in
`mcp-settings-agent.md`. The `$` menu and the commands of the `/` menu are in
`composer-commands-drafts.md`. Each Cogwork Tool is with the feature that it does.

## MCP servers for one Project

A person uses a server in one Project and not in the others.

<!-- decisions:features MS-02 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **MS-02** (feature, In, chat only, proof: scenario) MCP servers for one Project · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: A project adds a server, or turns a machine server off.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/tools.md`
    - `.repos/t3code/packages/contracts/src/agentTools.ts`
    - `.repos/t3code/packages/shared/src/projectSettings.ts`
    - `.repos/t3code/apps/server/src/mcp/resolveAgentTools.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ProviderSessionManager.ts`
    - `.repos/t3code/apps/web/src/components/settings/ToolsSettingsPanel.tsx`
    - `.repos/t3code/apps/web/src/components/settings/toolsSettings.logic.ts`
    - `.repos/t3code/apps/web/src/components/settings/SettingsScopeSentence.tsx`
    - `.repos/t3code/apps/server/src/orchestration-v2/Adapters/ClaudeAdapterV2.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Adapters/CodexAdapterV2.ts`
    - `.repos/t3code/packages/provider-cursor/src/server/adapter.ts`
  - Acceptance lines
    - In [mcp-project-skills-2.md](mcp-project-skills-2.md): MS-02.1, MS-02.2, MS-02.3, MS-02.4, MS-02.5, MS-02.6, MS-02.7, MS-02.8, MS-02.9, MS-02.10, MS-02.11, MS-02.12, MS-02.13, MS-02.14, MS-02.15, MS-02.16, MS-02.17, MS-02.18, MS-02.19, MS-02.20, MS-02.21, MS-02.22, MS-02.23, MS-02.24, MS-02.25, MS-02.26, MS-02.27, MS-02.28, MS-02.29, MS-02.30, MS-02.31, MS-02.32, MS-02.33, MS-02.34, MS-02.35, MS-02.36, MS-02.37, MS-02.38, MS-02.39, MS-02.40, MS-02.41, MS-02.42, MS-02.43, MS-02.44, MS-02.45, MS-02.46, MS-02.47, MS-02.48, MS-02.49, MS-02.50, MS-02.51, MS-02.52
  - Rows that bear on it
    - In [mcp-project-skills-2.md](mcp-project-skills-2.md): AM-01
    - In [mcp-project-skills-3.md](mcp-project-skills-3.md): AM-12, SP-TO-153, SP-TO-131, SP-TO-2, SP-TO-5, SP-TO-6, SP-TO-11, SP-TO-13, SP-TO-19, SP-TO-26, SP-TO-28, SP-TO-29, SP-TO-30, SP-TO-31, SP-TO-32, SP-TO-33, SP-TO-34, SP-TO-37, SP-TO-45, SP-TO-111, SP-TO-112, SP-TO-113, SP-TO-123, SP-TO-132
    - In [harness-setup-accounts-17.md](harness-setup-accounts-17.md): SET-06
    - In [mcp-project-skills-4.md](mcp-project-skills-4.md): SP-TO-133, SP-TO-134, SP-TO-148, SP-TO-149, SP-Q322, SP-Q324, SP-Q325, SET-02, SET-20, PO-A3, AS-6501, SP-FR-111, SP-FR-133, SP-FR-141, SP-FR-172, SP-Q321, SP-Q323, MA-Q12, AS-6604, AS-6606, AS-6507, MA-753, PM-06, RD-644, RD-2118
    - In [git-workspace-worktrees-16.md](git-workspace-worktrees-16.md): SP-D15
    - In [git-workspace-worktrees-3.md](git-workspace-worktrees-3.md): SP-D19
    - In [git-branches-commit-3.md](git-branches-commit-3.md): PF-05
    - In [git-branches-commit-4.md](git-branches-commit-4.md): PF-16
    - In [diffs-files-6.md](diffs-files-6.md): SP-FR-132, SP-FR-144, SP-FR-112, SP-FR-116
    - In [git-guards-5.md](git-guards-5.md): SP-FR-134
    - In [diffs-files-7.md](diffs-files-7.md): SP-FR-146
    - In [harness-setup-accounts-18.md](harness-setup-accounts-18.md): SP-FR-193
    - In [process-rules-3.md](process-rules-3.md): DL-04
    - In [deletion-desktop.md](deletion-desktop.md): MA-328
    - In [mcp-project-skills-5.md](mcp-project-skills-5.md): AS-6602
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Each agent session gets the Cogwork Tools

An agent controls Cogwork with the Cogwork Tools. The daemon serves them to each Harness, and each
Harness has its own rule for the question to the person.

<!-- decisions:features MS-04 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **MS-04** (feature, In, chat only, proof: scenario) Each agent session gets the Tools of Cogwork · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: Each agent session gets the t3code MCP server, so the agent can use t3code tools. Turns continue when the server is not reachable.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/internals/03_providers.md`
    - `.repos/t3code/apps/server/src/mcp/McpHttpServer.ts`
    - `.repos/t3code/apps/server/src/mcp/McpSessionRegistry.ts`
    - `.repos/t3code/apps/server/src/mcp/McpInvocationContext.ts`
    - `.repos/t3code/apps/server/src/mcp/McpToolAccess.ts`
    - `.repos/t3code/apps/server/src/mcp/advertisedJsonSchema.ts`
    - `.repos/t3code/apps/server/src/mcp/toolkits/thread/tools.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ProviderSessionManager.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Adapters/ClaudeAdapterV2.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Adapters/CodexAdapterV2.ts`
    - `.repos/t3code/packages/provider-cursor/src/server/adapter.ts`
    - `.repos/t3code/packages/provider-core/src/server/orchestrationInstructions.ts`
  - Acceptance lines
    - In [mcp-project-skills-5.md](mcp-project-skills-5.md): MS-04.1, MS-04.2, MS-04.3, MS-04.4, MS-04.5, MS-04.6, MS-04.7, MS-04.8, MS-04.9, MS-04.10, MS-04.11, MS-04.12, MS-04.13, MS-04.14, MS-04.15, MS-04.16, MS-04.17, MS-04.18, MS-04.19, MS-04.20, MS-04.21, MS-04.22, MS-04.23, MS-04.24, MS-04.25, MS-04.26, MS-04.27, MS-04.28, MS-04.29
  - Rows that bear on it
    - In [approvals-questions-5.md](approvals-questions-5.md): AM-04, EN-18, EN-17, EN-19, BG-18, MA-Q3, HT-815
    - In [mcp-project-skills-5.md](mcp-project-skills-5.md): AM-08, EN-02, EN-13, EN-14, TO-20, TO-24, TO-12, TO-31, TO-A1, AM-03, SL-40, PO-22
    - In [approvals-questions-8.md](approvals-questions-8.md): TO-21, TO-11, HI-03, HI-48
    - In [git-guards-4.md](git-guards-4.md): TO-01
    - In [issues-6.md](issues-6.md): TO-22, TO-23, TO-30, AS-6502
    - In [approvals-questions-12.md](approvals-questions-12.md): TO-40
    - In [harness-setup-accounts-19.md](harness-setup-accounts-19.md): AM-02
    - In [process-rules-2.md](process-rules-2.md): CS-16
    - In [harness-test-recordings-3.md](harness-test-recordings-3.md): CP-03, CP-08, MA-1029, MA-1134
    - In [mcp-project-skills-6.md](mcp-project-skills-6.md): PO-50, SK-06, SK-12, EN-01, EN-03, EN-10, EN-11, EN-15, EN-20, EN-21, EN-24, EN-25, IN-03, HE-09, MA-1019, MA-1021, MA-1022, MA-1024, MA-1028, MA-1031, MA-1033, MA-1034, SP-TO-76, SP-TO-147
    - In [approvals-questions-4.md](approvals-questions-4.md): PO-60, MA-754, MA-911
    - In [mcp-project-skills-4.md](mcp-project-skills-4.md): PO-A3, MA-753
    - In [issues-7.md](issues-7.md): CD-03, TO-70
    - In [approvals-questions-9.md](approvals-questions-9.md): EN-22, EN-23, BG-17, MA-910, MA-1023, MA-1030, HT-406, HT-804, HT-821, MA-915
    - In [harness-test-cases-3.md](harness-test-cases-3.md): HC-29
    - In [mcp-project-skills-7.md](mcp-project-skills-7.md): HM-5, HM-6, HM-7, HM-8, HM-9, HT-801, HT-802, HT-803, HT-805, HT-806, HT-807, HT-808, HT-809, HT-810, HT-811, HT-812, HT-813, HT-814, HT-817, HT-818
    - In [approvals-questions-3.md](approvals-questions-3.md): HT-816
    - In [mcp-project-skills-8.md](mcp-project-skills-8.md): HT-819, HT-820, HT-822, HT-823, HT-824, AS-6503, LP-294, AM-06, AS-5005, SP-A8, PO-51, AS-6508, RD-123, RD-217, RD-222, RD-1643, TO-60, AS-7314
    - In [harness-test-cases.md](harness-test-cases.md): HT-1104, MA-127
    - In [approvals-questions-6.md](approvals-questions-6.md): HT-1202
    - In [issues-8.md](issues-8.md): AS-6504
    - In [approvals-questions-2.md](approvals-questions-2.md): LP-255
    - In [git-branches-commit-7.md](git-branches-commit-7.md): PM-32
    - In [issues-4.md](issues-4.md): PM-35
    - In [issues.md](issues.md): WI-06
    - In [harness-test-cases-5.md](harness-test-cases-5.md): HM-33, AS-7710, AS-7713, AS-7708, AS-7712
    - In [harness-test-cases-4.md](harness-test-cases-4.md): AS-7704, AS-7701
    - In [harness-test-recordings.md](harness-test-recordings.md): MA-101
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Plugins of a Harness

A person keeps the plugins that they installed in Claude Code, Codex or Cursor.

<!-- decisions:features MS-05 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **MS-05** (feature, In, chat only, proof: scenario) Plugins of a Harness · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: Claude plugins and Cursor plugins load from the config of the provider. t3code does not manage them.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/providers-claude.md`
    - `.repos/t3code/docs/user/providers-grok.md`
    - `.repos/t3code/apps/server/src/provider/ClaudeProvider.ts`
    - `.repos/t3code/apps/server/src/provider/Drivers/ClaudeSkills.ts`
    - `.repos/t3code/apps/server/src/provider/CodexProvider.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Adapters/ClaudeAdapterV2.ts`
    - `.repos/t3code/packages/provider-cursor/src/server/adapter.ts`
    - `.repos/t3code/packages/provider-cursor/src/server/skills.ts`
  - Acceptance lines
    - In [mcp-project-skills-8.md](mcp-project-skills-8.md): MS-05.1, MS-05.2, MS-05.3, MS-05.4, MS-05.5, MS-05.6, MS-05.7, MS-05.8, MS-05.9, MS-05.10, MS-05.11, MS-05.12
  - Rows that bear on it
    - In [harness-setup-accounts-18.md](harness-setup-accounts-18.md): AM-14
    - In [composer-commands-drafts-3.md](composer-commands-drafts-3.md): SK-02, SP-TO-154, SK-01, CD-02, SK-07
    - In [mcp-project-skills-8.md](mcp-project-skills-8.md): SK-03
    - In [composer-commands-drafts-4.md](composer-commands-drafts-4.md): SK-14, SK-10, AS-6505, PM-36
    - In [harness-setup-options-6.md](harness-setup-options-6.md): SP-05, SK-09
    - In [composer-commands-drafts-2.md](composer-commands-drafts-2.md): SK-04, LP-289
    - In [harness-test-recordings-2.md](harness-test-recordings-2.md): MA-705
    - In [mcp-project-skills-9.md](mcp-project-skills-9.md): SP-A7
    - In [verification-proof-13.md](verification-proof-13.md): AS-2357
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Skills in the `/` menu

A person finds a Skill in the menu that they open for a command. The Skills that Cogwork ships reach
each Harness as part of this feature.

<!-- decisions:features MS-06 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **MS-06** (feature, In, chat only, proof: scenario) Skills in the `/` menu (S) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697) [3](https://github.com/audio-dog/cogwork/issues/1750#issuecomment-7822316373)
  - In t3code: A setting shows Skills in the `/` menu also.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/composer.md`
    - `.repos/t3code/apps/web/src/components/settings/SettingsPanels.tsx`
    - `.repos/t3code/apps/web/src/components/settings/settingsSearch.ts`
    - `.repos/t3code/apps/web/src/components/chat/useComposerMenuItems.ts`
    - `.repos/t3code/apps/web/src/components/chat/composerSlashCommandSearch.ts`
    - `.repos/t3code/apps/web/src/components/chat/ComposerCommandMenu.tsx`
    - `.repos/t3code/packages/client-runtime/src/providerSkills.ts`
    - `.repos/t3code/apps/server/src/provider/ClaudeProvider.ts`
    - `.repos/t3code/apps/server/src/provider/Drivers/ClaudeSkills.ts`
    - `.repos/t3code/apps/server/src/provider/CodexProvider.ts`
    - `.repos/t3code/packages/provider-cursor/src/server/skills.ts`
  - Acceptance lines
    - In [mcp-project-skills-9.md](mcp-project-skills-9.md): MS-06.1, MS-06.2, MS-06.3, MS-06.4, MS-06.5, MS-06.6, MS-06.7, MS-06.8, MS-06.9, MS-06.10, MS-06.11, MS-06.12, MS-06.13, MS-06.14, MS-06.15, MS-06.16, MS-06.17, MS-06.18, MS-06.19, MS-06.20, MS-06.21, MS-06.22, MS-06.23, MS-06.24, MS-06.25, MS-06.26
  - Rows that bear on it
    - In [process-rules-3.md](process-rules-3.md): DL-08, DL-09
    - In [composer-commands-drafts-2.md](composer-commands-drafts-2.md): SK-04, LP-289
    - In [composer-commands-drafts-3.md](composer-commands-drafts-3.md): SK-05, SK-07, SP-TO-154, SK-01, SK-02, CD-02, HT-1101, HT-1102, MA-1127, MA-1205
    - In [composer-commands-drafts-4.md](composer-commands-drafts-4.md): SP-CH-5, SK-08, SK-10, SK-13, SK-14, SK-16, SK-17, MA-109, MA-1129, PM-36, AS-4203
    - In [mcp-project-skills-9.md](mcp-project-skills-9.md): SP-CH-4, IN-09, AS-6506, AS-7014, RD-224, RD-305, RD-407
    - In [approvals-questions-6.md](approvals-questions-6.md): SP-CH-14
    - In [composer-input-mentions-2.md](composer-input-mentions-2.md): SP-CH-20
    - In [mcp-project-skills-8.md](mcp-project-skills-8.md): SK-03
    - In [mcp-project-skills-6.md](mcp-project-skills-6.md): SK-06
    - In [harness-setup-options-6.md](harness-setup-options-6.md): SK-09
    - In [process-rules-2.md](process-rules-2.md): CS-19, CS-01
    - In [harness-test-cases-3.md](harness-test-cases-3.md): HC-36
    - In [harness-test-cases.md](harness-test-cases.md): HT-1103
    - In [issues-7.md](issues-7.md): MA-1130, MA-1131
    - In [harness-test-cases-5.md](harness-test-cases-5.md): HM-32, AS-7712
    - In [harness-test-cases-4.md](harness-test-cases-4.md): AS-7701
    - In [harness-test-recordings.md](harness-test-recordings.md): MA-101
    - In [verification-proof-13.md](verification-proof-13.md): AS-2357
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Rows that bear on no feature

A later row replaced the first row. The second row is a finding about two paths that bring no Skill to an
agent. The third row is a finding that t3code has no Skill of its own to follow.

<!-- decisions:rows TO-A4, SK-11, SK-15 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TO-A4** (inference, shared, proof: none, goes with TE-02) It goes, with TE-02. · Reason: Change (2026-12-17): A custom tool has a call id. · Sources: [1](https://github.com/audio-dog/cogwork/issues/1527#issuecomment-7717873928) [2](https://github.com/audio-dog/cogwork/issues/1527#issuecomment-7821443900)
- **SK-11** (finding, shared, proof: none, research finding) **An MCP prompt and an MCP resource do not do the job** on any Harness. Claude Code shows an MCP prompt in the `/` list only, and the agent never gets it. Codex never asks a server for its prompts. The Cursor SDK lists them and drops them. No agent read the resource. · Reason: [R] · Sources: [1](https://github.com/audio-dog/cogwork/issues/1750#issuecomment-7822316373)
- **SK-15** (finding, shared, proof: none, research finding) **t3code gives no skill of its own to a Harness.** Its one skill, `skills/t3-workflows/SKILL.md`, reaches an agent only when the person copies it (`docs/user/workflows.md:15`). Its own text names no skill. · Reason: [S] · Sources: [1](https://github.com/audio-dog/cogwork/issues/1750#issuecomment-7822316373)
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Not in the first build

<!-- decisions:out-of-scope MS-03 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **MS-03** (feature, Later, chat only, proof: none, the answer is Later) Hide a Skill · Reason: Contradicts ADR 0018 · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: `disabledSkills` in `settings.json` hides Skills from the agents.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/tools.md`
    - `.repos/t3code/packages/contracts/src/settings.ts`
<!-- prettier-ignore-end -->
<!-- decisions:end -->
