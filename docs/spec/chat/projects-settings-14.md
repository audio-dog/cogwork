# Projects settings: the next sections of the area (part 14)

This file continues [projects-settings.md](projects-settings.md). It holds the next sections of that
file.

## The name of a Project

The name is how a person finds a Project in each list.

<!-- decisions:features PJ-14 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **PJ-14** (feature, In, chat only, proof: scenario) Rename a Project (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: A name field in the project settings. Also `t3 project rename`.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/settings/ProjectSettingsPanel.tsx`
    - `.repos/t3code/apps/web/src/components/settings/ProjectSettingsPanel.logic.ts`
    - `.repos/t3code/apps/web/src/hooks/useProjectGroupUpdate.ts`
    - `.repos/t3code/apps/server/src/project/ProjectService.ts`
    - `.repos/t3code/apps/server/src/mcp/toolkits/project/tools.ts`
    - `.repos/t3code/apps/server/src/mcp/toolkits/project/handlers.ts`
    - `.repos/t3code/apps/server/src/cli/project.ts`
  - Acceptance lines
    - In [projects-settings-9.md](projects-settings-9.md): PJ-14.22, PJ-14.23, PJ-14.1, PJ-14.2, PJ-14.3, PJ-14.4, PJ-14.5, PJ-14.6, PJ-14.7, PJ-14.8, PJ-14.9, PJ-14.10, PJ-14.11, PJ-14.12, PJ-14.13, PJ-14.14, PJ-14.15, PJ-14.16, PJ-14.17, PJ-14.18, PJ-14.19, PJ-14.20, PJ-14.21
  - Rows that bear on it
    - In [projects-settings-9.md](projects-settings-9.md): PM-11, SP-PR-8, SP-PR-9, SP-PR-257
    - In [projects-add-7.md](projects-add-7.md): SP-PR-2
    - In [issues-4.md](issues-4.md): PM-35
    - In [projects-add-9.md](projects-add-9.md): LO-34, AS-3812, SP-PR-273
    - In [projects-settings-10.md](projects-settings-10.md): AS-3802, SP-PR-259, SP-FR-208, RD-540, AS-7015
    - In [diffs-files-4.md](diffs-files-4.md): SET-07
    - In [projects-add-10.md](projects-add-10.md): SP-PR-199, SP-PR-201, AS-3216
    - In [git-branches-commit-4.md](git-branches-commit-4.md): SP-PR-7
    - In [projects-add-13.md](projects-add-13.md): SP-AR-31
    - In [projects-add-3.md](projects-add-3.md): AS-7304
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The order of the Projects

A person with many Projects wants the ones in use at the top of the list.

<!-- decisions:features PJ-16 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **PJ-16** (feature, In, chat only, proof: scenario) Project order (N) (S) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: A setting orders projects in the pickers: last update, creation, or manual.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/settings/SettingsPanels.tsx`
    - `.repos/t3code/packages/contracts/src/settings.ts`
    - `.repos/t3code/apps/web/src/hooks/useSidebarProjectGroups.ts`
    - `.repos/t3code/apps/web/src/components/Sidebar.logic.ts`
    - `.repos/t3code/apps/web/src/components/CommandPaletteLookups.ts`
    - `.repos/t3code/apps/web/src/uiStateStore.ts`
    - `.repos/t3code/packages/client-runtime/src/state/threadSort.ts`
  - Acceptance lines
    - In [projects-settings-10.md](projects-settings-10.md): PJ-16.15, PJ-16.16, PJ-16.17, PJ-16.1, PJ-16.2, PJ-16.3, PJ-16.4, PJ-16.5, PJ-16.6, PJ-16.7, PJ-16.8, PJ-16.9, PJ-16.10, PJ-16.11, PJ-16.12, PJ-16.13, PJ-16.14
  - Rows that bear on it
    - In [projects-settings-10.md](projects-settings-10.md): SP-GE-17, SP-GE-18, LO-15, SP-GE-38, AS-416, AS-418
    - In [projects-add-10.md](projects-add-10.md): LP-26
    - In [notifications-3.md](notifications-3.md): SP-GE-35
    - In [composer-input-mentions-4.md](composer-input-mentions-4.md): SP-PR-200
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The fallback model

A usage limit of one account does not stop the work of a person who has a second model.

<!-- decisions:features PJ-17 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **PJ-17** (feature, In, chat only, proof: scenario) Fallback model (N) (+) · Reason: See the index, "Fallback model" · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: A model for new threads when the provider of the default model is out of usage. A project can override it.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/settings/ProjectDefaultsSettings.tsx`
    - `.repos/t3code/apps/web/src/components/settings/ProjectDefaultsSettings.logic.ts`
    - `.repos/t3code/apps/web/src/components/settings/useScopedModelAvailability.ts`
    - `.repos/t3code/packages/shared/src/usageLimits.ts`
    - `.repos/t3code/apps/web/src/lib/seedDraftModelSelection.ts`
    - `.repos/t3code/apps/web/src/hooks/useHandleNewThread.ts`
    - `.repos/t3code/apps/web/src/components/ChatView.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ComposerUsageLimits.tsx`
    - `.repos/t3code/apps/web/src/components/chat/UsageLimitRecoveryBanner.tsx`
    - `.repos/t3code/apps/server/src/workflows/WorkflowAgentThreads.ts`
    - `.repos/t3code/apps/server/src/mcp/toolkits/project/handlers.ts`
  - Acceptance lines
    - In [projects-settings-10.md](projects-settings-10.md): PJ-17.38, PJ-17.39, PJ-17.40, PJ-17.41, PJ-17.42, PJ-17.43, PJ-17.44, PJ-17.45, PJ-17.46, PJ-17.47, PJ-17.48, PJ-17.49, PJ-17.50, PJ-17.51, PJ-17.52, PJ-17.53, PJ-17.54, PJ-17.1, PJ-17.2
    - In [projects-settings-11.md](projects-settings-11.md): PJ-17.3, PJ-17.4, PJ-17.5, PJ-17.6, PJ-17.7, PJ-17.8, PJ-17.9, PJ-17.10, PJ-17.11, PJ-17.12, PJ-17.13, PJ-17.14, PJ-17.15, PJ-17.16, PJ-17.17, PJ-17.18, PJ-17.19, PJ-17.20, PJ-17.21, PJ-17.22, PJ-17.23, PJ-17.24, PJ-17.25, PJ-17.26, PJ-17.27, PJ-17.28, PJ-17.29, PJ-17.30, PJ-17.31, PJ-17.32, PJ-17.33, PJ-17.34, PJ-17.35, PJ-17.36, PJ-17.37
  - Rows that bear on it
    - In [composer-input-mentions-5.md](composer-input-mentions-5.md): HA-03
    - In [projects-settings-6.md](projects-settings-6.md): HA-22
    - In [projects-settings-11.md](projects-settings-11.md): HA-23, HA-25, HA-29, HA-30, FS-D4, LP-268, SP-TH-120, SP-TH-26, SP-TH-27, SP-TH-28, HA-26, HA-31
    - In [composer-send-4.md](composer-send-4.md): PH-04
    - In [models-picker-permissions-7.md](models-picker-permissions-7.md): SL-17
    - In [harness-setup-accounts-3.md](harness-setup-accounts-3.md): HA-18
    - In [harness-setup-accounts-5.md](harness-setup-accounts-5.md): HA-20
    - In [notifications-4.md](notifications-4.md): HA-27, HA-28, SL-31, HA-32
    - In [projects-settings-12.md](projects-settings-12.md): WM-42, HA-33, SP-Q201, SP-Q202, SP-Q203, SP-TH-25, SP-TH-29, SP-TH-106, SP-TH-107, SP-TH-108, AS-213, AS-227, AS-3814, SP-TH-84, AS-3811, AS-3810, SP-TH-85, AS-3815, AS-6803, MA-313
    - In [models-picker-permissions-5.md](models-picker-permissions-5.md): SP-Q204, SP-TH-110, LO-42, LO-31, SP-TH-6
    - In [models-picker-permissions-12.md](models-picker-permissions-12.md): SP-Q207, SP-MP-25, SP-MP-28, SP-MP-67, SP-MP-53, SP-TH-101, SP-MP-30, SP-TH-130
    - In [models-picker-permissions-4.md](models-picker-permissions-4.md): SP-TH-111, SP-MP-3, SP-MP-6, SP-MP-10, SP-MP-52, SP-TH-91, SP-TH-92, SP-MP-33, SP-TH-129, SP-MP-2, SP-MP-51, AS-3902, SP-MP-32
    - In [models-list-meter-4.md](models-list-meter-4.md): SP-MP-41, SP-MP-8, SP-HA-320
    - In [models-picker-permissions-9.md](models-picker-permissions-9.md): SP-MP-42, LO-55
    - In [git-workspace-worktrees-3.md](git-workspace-worktrees-3.md): LO-44, SP-TH-4
    - In [diffs-rewind-toolbar-4.md](diffs-rewind-toolbar-4.md): PH-61
    - In [models-picker-permissions-6.md](models-picker-permissions-6.md): AS-210, SP-MP-38, SP-TH-93
    - In [models-list-meter-9.md](models-list-meter-9.md): AS-211, AS-212, SP-MP-24, SP-MP-23, SP-MP-48, SP-D6
    - In [models-list-meter-8.md](models-list-meter-8.md): SP-MP-36
    - In [harness-setup-accounts-19.md](harness-setup-accounts-19.md): AS-3809
    - In [harness-setup-accounts-14.md](harness-setup-accounts-14.md): SP-HA-324
    - In [models-picker-permissions-3.md](models-picker-permissions-3.md): SP-TH-124
    - In [composer-input-mentions-2.md](composer-input-mentions-2.md): SP-FR-109
    - In [composer-commands-drafts-2.md](composer-commands-drafts-2.md): PO-04
    - In [mcp-project-skills-5.md](mcp-project-skills-5.md): PO-22
    - In [models-picker-permissions-8.md](models-picker-permissions-8.md): SP-MP-29
    - In [harness-setup-accounts-13.md](harness-setup-accounts-13.md): SP-HA-254
    - In [harness-setup-accounts-7.md](harness-setup-accounts-7.md): MA-227
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The folder for new and cloned Projects

A person who keeps all code in one folder sets it one time.

<!-- decisions:features PJ-18 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **PJ-18** (feature, In, chat only, proof: scenario) Settings for new and cloned Projects (N) (S) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: A base folder for the Add Project browser, and "Clone into host folders" (`host/owner/repo`, as ghq).
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/settings/SettingsPanels.tsx`
    - `.repos/t3code/packages/contracts/src/settings.ts`
    - `.repos/t3code/apps/web/src/components/CommandPalette.tsx`
    - `.repos/t3code/apps/web/src/components/CommandPaletteAddProject.tsx`
    - `.repos/t3code/packages/client-runtime/src/operations/projects.ts`
    - `.repos/t3code/packages/shared/src/cloneUrl.ts`
  - Acceptance lines
    - In [projects-settings-12.md](projects-settings-12.md): PJ-18.19, PJ-18.20, PJ-18.21, PJ-18.22, PJ-18.23, PJ-18.24, PJ-18.1, PJ-18.2, PJ-18.3, PJ-18.4, PJ-18.5, PJ-18.6, PJ-18.7, PJ-18.8, PJ-18.9, PJ-18.10, PJ-18.11
    - In [projects-settings-13.md](projects-settings-13.md): PJ-18.12, PJ-18.13, PJ-18.14, PJ-18.15, PJ-18.16, PJ-18.17, PJ-18.18
  - Rows that bear on it
    - In [projects-settings-13.md](projects-settings-13.md): SP-TH-7, SP-TH-9, SP-TH-11, SP-TH-136, SP-FR-225, SP-TH-3, AS-3816, AS-3817
    - In [projects-add-3.md](projects-add-3.md): SP-TH-8, SP-TH-79
    - In [projects-add-5.md](projects-add-5.md): SP-TH-10, SP-TH-80
    - In [projects-add-4.md](projects-add-4.md): MA-Q6
    - In [projects-settings-12.md](projects-settings-12.md): SP-TH-107
    - In [projects-settings-10.md](projects-settings-10.md): AS-3802
    - In [models-picker-permissions-5.md](models-picker-permissions-5.md): SP-TH-6
    - In [git-workspace-worktrees-3.md](git-workspace-worktrees-3.md): SP-TH-4
    - In [composer-input-mentions-2.md](composer-input-mentions-2.md): SP-FR-109
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Not in this spec

<!-- decisions:out-of-scope PJ-15, PJ-19 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **PJ-15** (feature, Out (map), chat only, proof: none, the answer is Out (map)) Group equal Repositories from different machines (N) · Reason: Remote access · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: A setting, and a rule for each project: group by repository, group by repository path, or keep separate.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/sidebarProjectGrouping.ts`
    - `.repos/t3code/packages/contracts/src/settings.ts`
  - Rows that bear on it
    - In [projects-settings-5.md](projects-settings-5.md): SP-PR-227
    - In [projects-settings-10.md](projects-settings-10.md): LO-15
- **PJ-19** (feature, Out (map), chat only, proof: none, the answer is Out (map)) Add a Project to a second machine (N) · Reason: Remote access · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: A dialog clones the project on a second machine and can copy ignored files.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/AddProjectToMachineDialog.tsx`
<!-- prettier-ignore-end -->
<!-- decisions:end -->
