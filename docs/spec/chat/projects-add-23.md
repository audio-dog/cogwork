# Projects add: the next sections of the area (part 23)

This file continues [projects-add.md](projects-add.md). It holds the next sections of that file.

## Project icon

The icon helps a person to know a Project in the lists and in the pickers.

<!-- decisions:features PJ-07 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **PJ-07** (feature, In, chat only, proof: scenario) Project icon · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: The person sets an icon, an emoji, a monogram, or an image.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/project-settings.md`
    - `.repos/t3code/apps/web/src/components/settings/ProjectSettingsPanel.tsx`
    - `.repos/t3code/apps/web/src/components/settings/ProjectIconPickerDialog.tsx`
    - `.repos/t3code/apps/web/src/components/settings/ProjectFaviconPickerDialog.tsx`
    - `.repos/t3code/apps/web/src/components/settings/ProjectFaviconThumbnail.tsx`
    - `.repos/t3code/apps/web/src/components/ProjectFavicon.tsx`
    - `.repos/t3code/apps/web/src/components/ProjectMonogram.tsx`
    - `.repos/t3code/apps/web/src/projectIconOptions.ts`
    - `.repos/t3code/apps/web/src/projectIconColors.ts`
    - `.repos/t3code/packages/shared/src/projectMonogram.ts`
    - `.repos/t3code/packages/shared/src/projectFavicon.ts`
    - `.repos/t3code/apps/server/src/project/ProjectFaviconResolver.ts`
    - `.repos/t3code/apps/server/src/assets/AssetAccess.ts`
    - `.repos/t3code/apps/desktop/src/ipc/methods/window.ts`
    - `.repos/t3code/apps/server/src/workspace/WorkspaceSearchIndex.ts`
  - Acceptance lines
    - In [projects-add-10.md](projects-add-10.md): PJ-07.61
    - In [projects-add-11.md](projects-add-11.md): PJ-07.62, PJ-07.63, PJ-07.64, PJ-07.65, PJ-07.66, PJ-07.67, PJ-07.68, PJ-07.69, PJ-07.70, PJ-07.71, PJ-07.72, PJ-07.73, PJ-07.74, PJ-07.75, PJ-07.76, PJ-07.1, PJ-07.2, PJ-07.3, PJ-07.4, PJ-07.5, PJ-07.6, PJ-07.7, PJ-07.8, PJ-07.9, PJ-07.10, PJ-07.11, PJ-07.12, PJ-07.13, PJ-07.14, PJ-07.15, PJ-07.16, PJ-07.17, PJ-07.18, PJ-07.19, PJ-07.20, PJ-07.21, PJ-07.22, PJ-07.23, PJ-07.24, PJ-07.25, PJ-07.26, PJ-07.27, PJ-07.28, PJ-07.29, PJ-07.30, PJ-07.31, PJ-07.32, PJ-07.33, PJ-07.34, PJ-07.35, PJ-07.36, PJ-07.37, PJ-07.38, PJ-07.39, PJ-07.40, PJ-07.41, PJ-07.42, PJ-07.43, PJ-07.44, PJ-07.45, PJ-07.46, PJ-07.47, PJ-07.48
    - In [projects-add-12.md](projects-add-12.md): PJ-07.49, PJ-07.50, PJ-07.51, PJ-07.52, PJ-07.53, PJ-07.54, PJ-07.55, PJ-07.56, PJ-07.57, PJ-07.58, PJ-07.59, PJ-07.60
  - Rows that bear on it
    - In [projects-add-12.md](projects-add-12.md): PF-19, SP-PR-10, SP-PR-11, SP-PR-13, SP-PR-14, SP-PR-15, SP-PR-16, SP-PR-28, SP-PR-29, SP-PR-30, SP-PR-31, SP-PR-32, SP-PR-33, SP-PR-34, SP-PR-35, SP-PR-36, SP-PR-37, SP-PR-38, SP-PR-39, SP-PR-40, SP-PR-41, SP-PR-42, SP-PR-43, SP-PR-44, SP-PR-45, SP-PR-46
    - In [diffs-files-4.md](diffs-files-4.md): SET-07
    - In [projects-add-13.md](projects-add-13.md): SP-PR-47, SP-PR-48, SP-PR-49, SP-PR-50, SP-PR-51, SP-PR-52, SP-PR-53, SP-PR-54, SP-PR-55, SP-PR-56, SP-PR-57, SP-PR-58, SP-PR-59, LP-30, LP-G6, MA-619, SP-PR-12, SP-PR-202, SP-PR-203, SP-PR-204, SP-PR-239, SP-PR-240, SP-Q233, SP-AR-31, SP-AR-56, AS-3705, AS-3710, AS-3719, AS-3720
    - In [git-branches-commit-4.md](git-branches-commit-4.md): SP-PR-7, PF-02
    - In [projects-add-10.md](projects-add-10.md): SP-PR-199, SP-PR-201, SP-PR-5, AS-3216, AS-3718
    - In [git-workspace-worktrees-3.md](git-workspace-worktrees-3.md): SP-PR-250
    - In [git-branches-commit-5.md](git-branches-commit-5.md): SP-PR-258, SP-PR-262, SP-PR-264, SP-PR-267, MA-1136, SP-PR-266, SP-PR-278, SP-PR-243
    - In [projects-add-9.md](projects-add-9.md): SP-PR-260, SP-PR-273, RD-2115
    - In [composer-input-mentions-2.md](composer-input-mentions-2.md): SP-FR-109
    - In [git-branches-commit-3.md](git-branches-commit-3.md): PF-05, PF-18
    - In [issues-4.md](issues-4.md): PM-35
    - In [git-branches-commit-8.md](git-branches-commit-8.md): FS-R2
    - In [mcp-settings-agent-8.md](mcp-settings-agent-8.md): SP-FR-260
    - In [deletion-desktop.md](deletion-desktop.md): MA-328
    - In [projects-add-3.md](projects-add-3.md): AS-7304
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Project actions

A person gives a name to a command that they use often, and runs it from a thread. An action can also
start by itself.

<!-- decisions:features PJ-08 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **PJ-08** (feature, In, chat only, proof: scenario) Project actions (named shell commands) · Reason: A preview URL opens the system browser · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md) [2](https://github.com/audio-dog/cogwork/issues/1710#issuecomment-7784791768)
  - In t3code: Named shell commands (setup, dev, test). The person runs them from the thread, the palette, or a shortcut. An action can run when a worktree is made or when a thread settles, and can open a preview URL.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/t3-json.md`
    - `.repos/t3code/apps/web/src/components/ProjectScriptsControl.tsx`
    - `.repos/t3code/apps/web/src/components/projectScriptEditor.tsx`
    - `.repos/t3code/apps/web/src/components/settings/ProjectActionsSettings.tsx`
    - `.repos/t3code/apps/web/src/components/settings/ProjectActionsList.tsx`
    - `.repos/t3code/apps/web/src/components/settings/useProjectScriptSettings.ts`
    - `.repos/t3code/apps/web/src/components/chat/useProjectScriptEditing.ts`
    - `.repos/t3code/apps/web/src/components/chat/useChatTerminalActions.ts`
    - `.repos/t3code/apps/web/src/projectScripts.ts`
    - `.repos/t3code/packages/shared/src/projectScripts.ts`
    - `.repos/t3code/apps/server/src/project/ProjectSetupScriptRunner.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ThreadSettlementService.ts`
    - `.repos/t3code/apps/web/src/components/terminal/useThreadTerminalActions.ts`
    - `.repos/t3code/apps/server/src/terminal/Manager.ts`
    - `.repos/t3code/apps/web/src/lib/projectScriptTerminal.ts`
    - `.repos/t3code/apps/web/src/lib/projectScriptKeybindings.ts`
    - `.repos/t3code/packages/shared/src/projectScriptsCopy.ts`
  - Acceptance lines
    - In [projects-add-13.md](projects-add-13.md): PJ-08.44, PJ-08.45, PJ-08.46, PJ-08.47, PJ-08.48
    - In [projects-add-14.md](projects-add-14.md): PJ-08.49, PJ-08.50, PJ-08.51, PJ-08.52, PJ-08.53, PJ-08.54, PJ-08.55, PJ-08.56, PJ-08.57, PJ-08.58, PJ-08.59, PJ-08.60, PJ-08.61, PJ-08.62, PJ-08.63, PJ-08.64, PJ-08.65, PJ-08.66, PJ-08.67, PJ-08.68, PJ-08.69, PJ-08.70, PJ-08.71, PJ-08.72, PJ-08.73, PJ-08.74, PJ-08.75, PJ-08.76, PJ-08.77, PJ-08.78, PJ-08.79, PJ-08.80, PJ-08.81, PJ-08.82, PJ-08.83, PJ-08.84, PJ-08.85, PJ-08.86, PJ-08.87, PJ-08.88, PJ-08.89, PJ-08.90, PJ-08.91, PJ-08.92, PJ-08.93, PJ-08.94, PJ-08.95, PJ-08.96, PJ-08.97, PJ-08.98, PJ-08.99, PJ-08.100, PJ-08.101, PJ-08.102
    - In [projects-add-15.md](projects-add-15.md): PJ-08.103, PJ-08.104, PJ-08.105, PJ-08.106, PJ-08.107, PJ-08.108, PJ-08.109, PJ-08.110, PJ-08.111, PJ-08.112, PJ-08.113, PJ-08.114, PJ-08.115, PJ-08.116, PJ-08.117, PJ-08.118, PJ-08.119, PJ-08.120, PJ-08.121, PJ-08.122, PJ-08.123, PJ-08.124, PJ-08.125, PJ-08.126, PJ-08.127, PJ-08.128, PJ-08.1, PJ-08.2, PJ-08.3, PJ-08.4, PJ-08.5, PJ-08.6, PJ-08.7, PJ-08.8, PJ-08.9, PJ-08.10, PJ-08.11, PJ-08.12, PJ-08.13, PJ-08.14, PJ-08.15, PJ-08.16, PJ-08.17, PJ-08.18, PJ-08.19, PJ-08.20, PJ-08.21, PJ-08.22, PJ-08.23, PJ-08.24, PJ-08.25, PJ-08.26, PJ-08.27, PJ-08.28, PJ-08.29, PJ-08.30, PJ-08.31
    - In [projects-add-16.md](projects-add-16.md): PJ-08.32, PJ-08.33, PJ-08.34, PJ-08.35, PJ-08.36, PJ-08.37, PJ-08.38, PJ-08.39, PJ-08.40, PJ-08.41, PJ-08.42, PJ-08.43
  - Rows that bear on it
    - In [git-branches-commit-3.md](git-branches-commit-3.md): PF-05, PF-18, PF-13, PF-14, GC-17
    - In [projects-add-16.md](projects-add-16.md): PF-09, SP-KB-24, SP-KB-34, SP-KB-103, SP-KB-73, SP-KB-74, SP-PR-1, SP-PR-252, SP-PR-60, SP-PR-61, SP-PR-64, SP-PR-65, SP-PR-66, SP-PR-67, SP-PR-68, SP-PR-69, SP-PR-70, SP-PR-71, SP-PR-72, SP-PR-73, SP-PR-74, SP-PR-90, SP-PR-91, SP-PR-92, SP-PR-93, SP-PR-94, SP-PR-95
    - In [git-workspace-worktrees-9.md](git-workspace-worktrees-9.md): PF-10, SP-PR-105
    - In [diffs-files-4.md](diffs-files-4.md): FS-A2
    - In [projects-add-17.md](projects-add-17.md): SP-PR-96, SP-PR-97, SP-PR-98, SP-PR-99, SP-PR-100, SP-PR-101, SP-PR-102, SP-PR-103, SP-PR-107, SP-PR-108, SP-PR-109, SP-PR-110, SP-PR-111, SP-PR-112, SP-PR-113, SP-PR-114, SP-PR-115, SP-PR-116, SP-PR-117, SP-PR-118, SP-PR-119, SP-PR-62, SP-PR-63, SP-PR-104, SP-PR-207, SP-PR-209, SP-PR-210, SP-PR-211, SP-PR-213, SP-PR-235, SP-PR-236, SP-PR-249
    - In [git-workspace-worktrees-10.md](git-workspace-worktrees-10.md): SP-PR-106, SP-PR-208, MA-1112, RD-409
    - In [projects-add-10.md](projects-add-10.md): SP-PR-5
    - In [git-branches-commit-4.md](git-branches-commit-4.md): SP-PR-7, SP-PR-251, SP-07
    - In [projects-add-5.md](projects-add-5.md): SP-PR-241
    - In [git-workspace-worktrees-3.md](git-workspace-worktrees-3.md): SP-PR-250
    - In [projects-add-18.md](projects-add-18.md): SP-PR-253, SP-PR-254, SP-Q231, SP-Q232, SP-Q504, SP-Q510, SP-KB-Q1, SP-KB-210, SP-KB-219, SP-KB-220, SP-KB-316, SP-KB-338, KB-74, KB-75, SP-FR-268, SP-D3, SP-AP-39, PF-07, AS-3709, AS-3712, AS-3713, AS-3714, AS-3715, SP-PR-3, SP-KB-68
    - In [git-branches-commit-5.md](git-branches-commit-5.md): SP-PR-258, SP-PR-266, SP-PR-269, MA-1124
    - In [projects-add-9.md](projects-add-9.md): SP-PR-260, SP-PR-261, SP-PR-273, LO-34, SP-PR-237, RD-2115
    - In [composer-input-mentions-2.md](composer-input-mentions-2.md): SP-FR-109
    - In [mcp-project-skills-4.md](mcp-project-skills-4.md): SP-FR-111
    - In [models-picker-permissions-11.md](models-picker-permissions-11.md): SET-21
    - In [git-branches-commit-2.md](git-branches-commit-2.md): AM-07
    - In [git-branches-commit-8.md](git-branches-commit-8.md): FS-R2
    - In [projects-add-13.md](projects-add-13.md): AS-3710
    - In [diffs-files-6.md](diffs-files-6.md): SP-FR-112
    - In [diffs-files-7.md](diffs-files-7.md): SP-FR-146
    - In [projects-add-19.md](projects-add-19.md): SP-KB-216, SP-KB-232, SP-KB-Q9, AS-3236, AS-3202, AS-3721, AS-3722, SP-PR-75, SP-PR-256
    - In [deletion-desktop.md](deletion-desktop.md): MA-328
    - In [diffs-files-10.md](diffs-files-10.md): AS-3201
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The Project file

The people who commit to a Project share its settings and its actions in one file.

<!-- decisions:features PJ-09 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **PJ-09** (feature, In, chat only, proof: scenario) Settings file in the Project folder · Reason: Commands are offers. ADR to write · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md) [2](https://github.com/audio-dog/cogwork/issues/1710#issuecomment-7784791768)
  - In t3code: A file in the repository gives actions, worktree defaults, and an icon to each person who opens it.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/t3-json.md`
    - `.repos/t3code/packages/contracts/src/t3ProjectFile.ts`
    - `.repos/t3code/packages/shared/src/t3ProjectFile.ts`
    - `.repos/t3code/apps/server/src/project/T3ProjectFileLoader.ts`
    - `.repos/t3code/apps/web/src/hooks/useT3ProjectFileScripts.ts`
    - `.repos/t3code/apps/web/src/lib/t3ProjectFileDefaults.ts`
    - `.repos/t3code/apps/web/src/components/settings/ProjectActionsSettings.tsx`
    - `.repos/t3code/packages/shared/src/projectSettings.ts`
    - `.repos/t3code/apps/web/src/hooks/useHandleNewThread.ts`
    - `.repos/t3code/apps/web/src/components/settings/SettingsScopeContext.tsx`
    - `.repos/t3code/apps/server/src/workspace/WorkspaceFolders.ts`
    - `.repos/t3code/apps/server/src/vcs/GitVcsDriverCore.ts`
    - `.repos/t3code/apps/server/src/project/ProjectFaviconResolver.ts`
  - Acceptance lines
    - In [projects-add-19.md](projects-add-19.md): PJ-09.1, PJ-09.2, PJ-09.3, PJ-09.4, PJ-09.5, PJ-09.6, PJ-09.7, PJ-09.8, PJ-09.9, PJ-09.10, PJ-09.11, PJ-09.12, PJ-09.13, PJ-09.14, PJ-09.15, PJ-09.16, PJ-09.17, PJ-09.18, PJ-09.19, PJ-09.20, PJ-09.21, PJ-09.22, PJ-09.23, PJ-09.24, PJ-09.25, PJ-09.26, PJ-09.27, PJ-09.28, PJ-09.29, PJ-09.30, PJ-09.31, PJ-09.32, PJ-09.33, PJ-09.34, PJ-09.35
    - In [projects-add-20.md](projects-add-20.md): PJ-09.36, PJ-09.37, PJ-09.38, PJ-09.39, PJ-09.40, PJ-09.41, PJ-09.42, PJ-09.43, PJ-09.44, PJ-09.45, PJ-09.46, PJ-09.47, PJ-09.48, PJ-09.49, PJ-09.50, PJ-09.51, PJ-09.52, PJ-09.53, PJ-09.54, PJ-09.55, PJ-09.56, PJ-09.57, PJ-09.58, PJ-09.59
  - Rows that bear on it
    - In [git-branches-commit-4.md](git-branches-commit-4.md): PF-01, PF-02, PF-16, SP-PR-251
    - In [projects-add-20.md](projects-add-20.md): PF-03, PF-17, SP-PR-76, SP-PR-77, SP-PR-86, SET-15, SET-03, SF-02, MA-1113, MA-1120, MA-1125, MA-1141, SP-PR-78, SP-PR-79, SP-PR-80, SP-PR-81, SP-PR-82
    - In [models-picker-permissions-6.md](models-picker-permissions-6.md): PF-04
    - In [git-branches-commit-3.md](git-branches-commit-3.md): PF-05, PF-14, PF-11, PF-18
    - In [git-workspace-worktrees-13.md](git-workspace-worktrees-13.md): PF-06
    - In [projects-add-18.md](projects-add-18.md): PF-07, SP-PR-253, AS-3712, AS-3714, AS-3715
    - In [git-branches-commit-7.md](git-branches-commit-7.md): PF-08
    - In [git-branches-commit-2.md](git-branches-commit-2.md): FS-D2, AM-07
    - In [git-branches-commit-8.md](git-branches-commit-8.md): FS-R2
    - In [projects-add-16.md](projects-add-16.md): PF-09
    - In [composer-commands-drafts-4.md](composer-commands-drafts-4.md): PM-36
    - In [mcp-project-skills-4.md](mcp-project-skills-4.md): SET-02, SET-20, SP-FR-133
    - In [mcp-settings-agent-8.md](mcp-settings-agent-8.md): SET-08, SET-24, SET-10
    - In [git-branches-commit-5.md](git-branches-commit-5.md): MA-1124, MA-1136, SP-PR-243, SP-PR-262, SP-PR-264, SP-PR-266, SP-PR-267, SP-PR-278
    - In [projects-add-21.md](projects-add-21.md): SP-PR-83, SP-PR-84, SP-PR-87, SP-PR-88, SP-PR-89, SP-PR-212, SP-PR-228, SP-PR-234, SP-PR-247, SP-PR-263, SP-PR-265, SP-PR-268, SP-Q7, SP-Q228, SP-Q229, SP-Q230, SP-FR-131, SP-FR-190, SP-FR-199, SP-FR-242, SP-FR-255, SP-FR-264, SP-TH-102, AS-3708
    - In [projects-add-17.md](projects-add-17.md): SP-PR-211, SP-PR-249, SP-PR-62, SP-PR-63, SP-PR-107, SP-PR-108
    - In [git-workspace-worktrees-3.md](git-workspace-worktrees-3.md): SP-PR-226, SP-PR-277, SP-D19
    - In [projects-add-9.md](projects-add-9.md): SP-PR-260, SP-PR-261
    - In [diffs-files-6.md](diffs-files-6.md): SP-FR-132, SP-FR-144
    - In [git-guards-5.md](git-guards-5.md): SP-FR-134
    - In [git-guards-6.md](git-guards-6.md): SP-FR-136
    - In [diffs-files-7.md](diffs-files-7.md): SP-FR-146
    - In [models-list-meter-8.md](models-list-meter-8.md): SP-TH-118
    - In [models-picker-permissions-4.md](models-picker-permissions-4.md): SP-TH-128
    - In [git-workspace-worktrees-11.md](git-workspace-worktrees-11.md): SP-WT-98, SP-WT-90, RD-1423
    - In [git-workspace-worktrees-10.md](git-workspace-worktrees-10.md): RD-409
    - In [projects-add-13.md](projects-add-13.md): AS-3710
    - In [git-branches-commit-9.md](git-branches-commit-9.md): SP-SC-115
    - In [projects-add-22.md](projects-add-22.md): SP-FR-256, QG-1, SP-FR-170, SP-FR-174, SP-FR-196, SP-FR-130, SP-FR-139, SP-PR-183, SP-PR-184, SP-PR-185, SP-PR-189, SP-PR-223, SP-Q6, SP-D4, SP-PR-85
    - In [git-workspace-worktrees-9.md](git-workspace-worktrees-9.md): PF-10
    - In [projects-add-12.md](projects-add-12.md): PF-19
    - In [projects-add-19.md](projects-add-19.md): AS-3236, AS-3722
    - In [verification-proof-12.md](verification-proof-12.md): AS-2334
<!-- prettier-ignore-end -->
<!-- decisions:end -->
