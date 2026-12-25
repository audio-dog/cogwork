# Settings, the command palette and the keyboard focus

This area is the way to the settings of Cogwork, and the way through the window without a pointer. It has
the Settings window: its sidebar, its search, and the parts that each page uses (a section, a row, a
control, a reset button). It has the Settings files on the disk, which a person can edit by hand, and the
display of a problem in one of them. It has the Tool with which an agent reads and changes the settings.
It also has the command palette and the keys that move the focus between the areas of the window. The
rows of each page are in the specs of the features that they change.

The words are those of the glossaries. A **Setting definition**, a **Settings file**, the **Project file**,
an **App command** and a **Keybinding rule** are terms of ADR 0062 and ADR 0069.

## Settings with search

A person opens Settings to change how Cogwork works, and finds a setting by its page or by its name. This
feature is the frame that each page of Settings uses.

<!-- decisions:features ST-01 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **ST-01** (feature, In, chat only, proof: scenario) Settings with search · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: Settings have sections, a search field, and a breadcrumb.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/settings/SettingsSidebarNav.tsx`
    - `.repos/t3code/apps/web/src/components/settings/settingsSectionNavigation.ts`
    - `.repos/t3code/apps/web/src/components/settings/settingsSearch.ts`
    - `.repos/t3code/apps/web/src/components/settings/useAvailableSettingsSearchItems.ts`
    - `.repos/t3code/apps/web/src/components/settings/settingsLayout.tsx`
    - `.repos/t3code/apps/web/src/components/settings/SettingsGroup.tsx`
    - `.repos/t3code/apps/web/src/components/settings/AdvancedSettings.tsx`
    - `.repos/t3code/apps/web/src/components/settings/SettingsPanels.tsx`
    - `.repos/t3code/apps/web/src/components/settings/StorageSettings.tsx`
    - `.repos/t3code/apps/web/src/components/settings/BranchNamingSettings.tsx`
    - `.repos/t3code/apps/web/src/routes/_chat.settings.tsx`
    - `.repos/t3code/apps/web/src/components/AppRouteModal.tsx`
    - `.repos/t3code/apps/web/src/components/sidebar/mainAppLocation.ts`
    - `.repos/t3code/apps/web/src/components/ConfirmDialogHost.tsx`
  - Acceptance lines
    - In [settings-frame-2.md](settings-frame-2.md): ST-01.1, ST-01.2, ST-01.3, ST-01.4, ST-01.5, ST-01.6, ST-01.7, ST-01.8, ST-01.9, ST-01.10, ST-01.11, ST-01.12, ST-01.13, ST-01.14, ST-01.15, ST-01.16, ST-01.17, ST-01.18, ST-01.19, ST-01.20, ST-01.21, ST-01.22, ST-01.23, ST-01.24, ST-01.25, ST-01.26, ST-01.27, ST-01.28, ST-01.29, ST-01.30, ST-01.31, ST-01.32, ST-01.33, ST-01.34, ST-01.35, ST-01.36, ST-01.37, ST-01.38, ST-01.39, ST-01.156, ST-01.157, ST-01.158, ST-01.159, ST-01.160, ST-01.161, ST-01.162, ST-01.163, ST-01.164, ST-01.165, ST-01.166, ST-01.167, ST-01.168, ST-01.169, ST-01.170, ST-01.171, ST-01.172, ST-01.173, ST-01.174, ST-01.175, ST-01.176, ST-01.177, ST-01.178, ST-01.179, ST-01.180, ST-01.181, ST-01.182, ST-01.183, ST-01.184, ST-01.185, ST-01.186, ST-01.187, ST-01.40, ST-01.41, ST-01.42
    - In [settings-frame-3.md](settings-frame-3.md): ST-01.43, ST-01.44, ST-01.45, ST-01.46, ST-01.47, ST-01.48, ST-01.49, ST-01.50, ST-01.51, ST-01.52, ST-01.53, ST-01.54, ST-01.55, ST-01.56, ST-01.57, ST-01.58, ST-01.59, ST-01.60, ST-01.61, ST-01.62, ST-01.63, ST-01.64, ST-01.65, ST-01.66, ST-01.67, ST-01.68, ST-01.69, ST-01.70, ST-01.71, ST-01.72, ST-01.73, ST-01.74, ST-01.75, ST-01.76, ST-01.77, ST-01.78, ST-01.79, ST-01.80, ST-01.81, ST-01.82, ST-01.83, ST-01.84, ST-01.85, ST-01.86, ST-01.87, ST-01.88, ST-01.89, ST-01.90, ST-01.91, ST-01.92, ST-01.93, ST-01.94, ST-01.95, ST-01.96, ST-01.97, ST-01.98, ST-01.99, ST-01.100, ST-01.101, ST-01.102, ST-01.103, ST-01.104, ST-01.105, ST-01.106, ST-01.107, ST-01.108, ST-01.109, ST-01.110, ST-01.111, ST-01.112, ST-01.113, ST-01.114, ST-01.115, ST-01.116, ST-01.117
    - In [settings-frame-4.md](settings-frame-4.md): ST-01.118, ST-01.119, ST-01.120, ST-01.121, ST-01.122, ST-01.123, ST-01.124, ST-01.125, ST-01.126, ST-01.127, ST-01.128, ST-01.129, ST-01.130, ST-01.131, ST-01.132, ST-01.133, ST-01.134, ST-01.135, ST-01.136, ST-01.137, ST-01.138, ST-01.139, ST-01.140, ST-01.141, ST-01.142, ST-01.143, ST-01.144, ST-01.145, ST-01.146, ST-01.147, ST-01.148, ST-01.149, ST-01.150, ST-01.151, ST-01.152, ST-01.153, ST-01.154, ST-01.155
  - Rows that bear on it
    - In [mcp-settings-agent-8.md](mcp-settings-agent-8.md): SET-09, SP-FR-27, SP-FR-60, SP-FR-241, SP-FR-243, SP-FR-248, SP-FR-260, SET-10
    - In [settings-frame-4.md](settings-frame-4.md): UP-10, SP-FR-1, SP-FR-2, SP-FR-3, SP-FR-4, SP-FR-5, SP-FR-6, SP-FR-12, SP-FR-13, SP-FR-14, SP-FR-15
    - In [settings-frame-5.md](settings-frame-5.md): SP-FR-16, SP-FR-17, SP-FR-18, SP-FR-19, SP-FR-20, SP-FR-21, SP-FR-22, SP-FR-23, SP-FR-25, SP-FR-26, SP-FR-28, SP-FR-29, SP-FR-30, SP-FR-31, SP-FR-32, SP-FR-33, SP-FR-34, SP-FR-35, SP-FR-36, SP-FR-37, SP-FR-39, SP-FR-40, SP-FR-41, SP-FR-42, SP-FR-43, SP-FR-44, SP-FR-45, SP-FR-46, SP-FR-47, SP-FR-48, SP-FR-49
    - In [diffs-files-6.md](diffs-files-6.md): SP-FR-24, SP-FR-64, SP-FR-99, SP-FR-110, SP-FR-112, SP-FR-117, SP-FR-116
    - In [settings-frame-6.md](settings-frame-6.md): SP-FR-50, SP-FR-51, SP-FR-66, SP-FR-76, SP-FR-77, SP-FR-78, SP-FR-79, SP-FR-80, SP-FR-84, SP-FR-85, SP-FR-86, SP-FR-89, SP-FR-90, SP-FR-92, SP-FR-93, SP-FR-95, SP-FR-96, SP-FR-120, SP-FR-121, SP-FR-122, SP-AB-1, SP-FR-7, SP-FR-8, SP-FR-9, SP-FR-10, SP-FR-11, SP-FR-38, SP-FR-52, SP-FR-53
    - In [settings-appearance-17.md](settings-appearance-17.md): SP-FR-94
    - In [git-guards-5.md](git-guards-5.md): SP-FR-113, SP-SC-1, SP-FR-102, SP-FR-103, SP-FR-104, SP-FR-105, SP-FR-108, SP-FR-115, SP-FR-226, SET-19
    - In [git-branches-commit-5.md](git-branches-commit-5.md): SP-PR-258
    - In [git-workspace-worktrees-11.md](git-workspace-worktrees-11.md): SP-WT-1
    - In [notifications-3.md](notifications-3.md): SET-01, SP-GE-51
    - In [settings-frame-7.md](settings-frame-7.md): SP-FR-54, SP-FR-55, SP-FR-56, SP-FR-57, SP-FR-58, SP-FR-59, SP-FR-61, SP-FR-63, SP-FR-81, SP-FR-82, SP-FR-83, SP-FR-87, SP-FR-91, SP-FR-97, SP-FR-98, SP-FR-100, SP-FR-101, SP-FR-106, SP-FR-107, SP-FR-118, SP-FR-123, SP-FR-167, SP-FR-191, SP-FR-192, SP-FR-194, SP-FR-204, SP-FR-216, SP-FR-217, SP-FR-218, SP-FR-219, SP-FR-222
    - In [settings-appearance-14.md](settings-appearance-14.md): SP-FR-62, SP-FR-114
    - In [composer-input-mentions-2.md](composer-input-mentions-2.md): SP-FR-109
    - In [mcp-project-skills-4.md](mcp-project-skills-4.md): SP-FR-111
    - In [projects-add-9.md](projects-add-9.md): SP-FR-119
    - In [diffs-files-7.md](diffs-files-7.md): SP-FR-138, SP-FR-214, SP-Q15, SP-GE-45, SP-GE-58
    - In [projects-settings-4.md](projects-settings-4.md): SP-FR-164, SP-FR-165, SP-FR-166, SP-FR-201, SP-FR-247, SP-Q3, SP-Q5, LO-9, SET-18
    - In [git-guards-6.md](git-guards-6.md): SP-FR-168, AS-3210, AS-3211
    - In [projects-settings-10.md](projects-settings-10.md): SP-FR-208, LO-15
    - In [notifications-5.md](notifications-5.md): SP-FR-215
    - In [settings-frame-8.md](settings-frame-8.md): SP-FR-223, SP-FR-224, SP-FR-227, SP-FR-228, SP-FR-229, SP-FR-230, SP-FR-231, SP-FR-234, SP-FR-237, SP-FR-238, SP-FR-239, SP-FR-240, SP-FR-244, SP-FR-252, SP-FR-254, SP-FR-259, SP-FR-265, SP-FR-270, SP-FR-271, SP-FR-272, SP-FR-274, SP-D9, SP-D14, SP-Q9, SP-Q12, SP-Q13, LO-10, LO-11, LO-12, LO-13, LO-14, SET-17, LP-9
    - In [projects-settings-13.md](projects-settings-13.md): SP-FR-225
    - In [issues-4.md](issues-4.md): SP-FR-253, SP-D5
    - In [projects-add-22.md](projects-add-22.md): SP-FR-256, QG-1
    - In [composer-commands-drafts-8.md](composer-commands-drafts-8.md): SP-FR-258
    - In [harness-setup-accounts-18.md](harness-setup-accounts-18.md): SP-FR-266, SP-D1
    - In [models-picker-permissions-11.md](models-picker-permissions-11.md): SP-D7
    - In [harness-setup-accounts-5.md](harness-setup-accounts-5.md): SP-D8, MA-1144
    - In [git-workspace-worktrees-16.md](git-workspace-worktrees-16.md): SP-D15, AS-3224
    - In [git-workspace-worktrees-3.md](git-workspace-worktrees-3.md): SP-D19
    - In [diffs-files-4.md](diffs-files-4.md): SET-07
    - In [mcp-settings-agent-5.md](mcp-settings-agent-5.md): SP-TO-1
    - In [settings-frame-9.md](settings-frame-9.md): WR-70, MA-Q18, SP-GE-13, SP-GE-44, SP-GE-1, SP-GE-2, SP-GE-3, SP-GE-4, SP-GE-5, SP-GE-6, SP-GE-9, SP-GE-10, SP-GE-11, SP-GE-52, SP-GE-53, SP-GE-54, RD-635, RD-712, RD-713, RD-831, RD-838, RD-915, RD-918, RD-1032, RD-2105, RD-2111, AS-106, AS-209, AS-412, AS-3212, AS-3215, AS-3217, AS-3218
    - In [settings-appearance-5.md](settings-appearance-5.md): SP-GE-42, AS-3213
    - In [settings-appearance-16.md](settings-appearance-16.md): SP-GE-12
    - In [projects-settings-5.md](projects-settings-5.md): RD-920
    - In [deletion-desktop.md](deletion-desktop.md): RD-2203, MA-328, AS-7402, AS-7403
    - In [projects-add-10.md](projects-add-10.md): AS-3216
    - In [settings-frame-10.md](settings-frame-10.md): AS-3219, AS-3220, AS-3223, SP-FR-261, SP-WT-69, SP-D18, UP-16, AS-6402, AS-3225, AS-3240
    - In [git-workspace-worktrees-6.md](git-workspace-worktrees-6.md): SP-WT-12, SP-WT-13, SP-WT-14
    - In [git-workspace-worktrees-14.md](git-workspace-worktrees-14.md): SP-WT-31, SP-WT-50
    - In [git-workspace-worktrees-15.md](git-workspace-worktrees-15.md): SP-WT-52, SP-WT-53
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The Settings files

Each setting is in a file that a person can read, edit and keep. The pages of Settings are a second way to
the same files.

<!-- decisions:features ST-32 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **ST-32** (feature, In, chat only, proof: scenario) Settings files and a keybindings file that a person edits by hand · Reason: SET-02 and SET-12 of #1709. As in t3code · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1709#issuecomment-7745832086)
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/keybindings.md`
    - `.repos/t3code/apps/server/src/serverSettings.ts`
    - `.repos/t3code/apps/server/src/keybindings.ts`
    - `.repos/t3code/apps/server/src/watchDirectoryReplacements.ts`
    - `.repos/t3code/packages/shared/src/atomicWrite.ts`
    - `.repos/t3code/apps/web/src/components/settings/KeybindingsSettings.tsx`
    - `.repos/t3code/apps/web/src/editorPreferences.ts`
    - `.repos/t3code/apps/server/src/project/T3ProjectFileLoader.ts`
    - `.repos/t3code/packages/contracts/src/t3ProjectFile.ts`
    - `.repos/t3code/packages/shared/src/keybindings.ts`
    - `.repos/t3code/packages/shared/src/serverSettings.ts`
  - Acceptance lines
    - In [settings-frame-10.md](settings-frame-10.md): ST-32.33, ST-32.34, ST-32.35, ST-32.36, ST-32.37, ST-32.38, ST-32.39, ST-32.40, ST-32.41, ST-32.42, ST-32.43, ST-32.44, ST-32.45, ST-32.46, ST-32.47, ST-32.48, ST-32.49, ST-32.50, ST-32.51, ST-32.52, ST-32.53, ST-32.54, ST-32.55, ST-32.56, ST-32.57, ST-32.58, ST-32.59, ST-32.60, ST-32.61, ST-32.62, ST-32.63, ST-32.64, ST-32.65, ST-32.66, ST-32.67, ST-32.68, ST-32.69
    - In [settings-frame-11.md](settings-frame-11.md): ST-32.70, ST-32.71, ST-32.72, ST-32.73, ST-32.74, ST-32.75, ST-32.76, ST-32.77, ST-32.78, ST-32.79, ST-32.80, ST-32.81, ST-32.82, ST-32.83, ST-32.84, ST-32.85, ST-32.86, ST-32.87, ST-32.88, ST-32.89, ST-32.90, ST-32.91, ST-32.92, ST-32.93, ST-32.94, ST-32.95, ST-32.96, ST-32.97, ST-32.98, ST-32.1, ST-32.2, ST-32.3, ST-32.4, ST-32.5, ST-32.6, ST-32.7, ST-32.8, ST-32.9, ST-32.10, ST-32.11, ST-32.12, ST-32.13, ST-32.14, ST-32.15, ST-32.16, ST-32.17, ST-32.18, ST-32.19, ST-32.20, ST-32.21, ST-32.22, ST-32.23, ST-32.24, ST-32.25, ST-32.26, ST-32.27, ST-32.28, ST-32.29, ST-32.30, ST-32.31, ST-32.32
  - Rows that bear on it
    - In [mcp-project-skills-4.md](mcp-project-skills-4.md): SET-02, SET-20, SP-FR-133, SP-FR-141, SP-FR-172, MA-Q12
    - In [mcp-settings-agent-8.md](mcp-settings-agent-8.md): SET-08, SET-24, SP-FR-207, MA-1119
    - In [settings-frame-12.md](settings-frame-12.md): SET-12, SET-16, SP-FR-124, SP-FR-125, SP-FR-126, SP-FR-127, SP-FR-128, SP-FR-129, SP-FR-143, SP-KB-12, SP-KB-13, SP-KB-14, SP-FR-135, SP-FR-140, SP-FR-145, SP-FR-169, SP-FR-173, SP-FR-175, SP-FR-177, SP-FR-178, SP-FR-179, SP-FR-180, SP-FR-181, SP-FR-183, SP-FR-184, SP-FR-185, SP-FR-186, SP-FR-187, SP-FR-188, SP-FR-195, SP-FR-209, SP-FR-210, SP-FR-211
    - In [projects-settings-5.md](projects-settings-5.md): SET-14, SP-FR-65, SP-FR-137, SP-FR-189, SP-FR-200, SP-FR-202, SP-FR-203, SP-FR-206, SP-FR-212, SP-FR-213, AS-3230, SP-PR-186, SP-PR-188
    - In [projects-add-20.md](projects-add-20.md): SET-15, SF-02, SET-03, MA-1113, MA-1120, MA-1125, MA-1141, PF-03, PF-17
    - In [projects-add-22.md](projects-add-22.md): SP-D4, SP-FR-130, SP-FR-139, SP-FR-170, SP-FR-174, SP-FR-196, SP-Q6, SP-PR-183, SP-PR-184, SP-PR-185, SP-PR-189, SP-PR-223
    - In [diffs-files-6.md](diffs-files-6.md): SP-FR-116, SP-FR-132, SP-FR-144
    - In [projects-add-21.md](projects-add-21.md): SP-FR-131, SP-FR-190, SP-FR-199, SP-FR-242, SP-FR-255, SP-FR-264, SP-Q7, SP-PR-247
    - In [git-guards-5.md](git-guards-5.md): SP-FR-134, SP-FR-115
    - In [git-guards-6.md](git-guards-6.md): SP-FR-136
    - In [mcp-settings-agent-9.md](mcp-settings-agent-9.md): SP-FR-142
    - In [diffs-files-7.md](diffs-files-7.md): SP-FR-146, SP-FR-251
    - In [projects-settings-4.md](projects-settings-4.md): SP-FR-171, SP-FR-197, SP-Q14, SET-05, SP-PR-182, SP-PR-187, SP-PR-242
    - In [harness-setup-accounts-18.md](harness-setup-accounts-18.md): SP-FR-193, SP-FR-266, SP-D16, SP-HA-323
    - In [settings-frame-13.md](settings-frame-13.md): SP-FR-220, SP-FR-221, SP-FR-233, SP-FR-249, SP-FR-250, SP-FR-267, SP-FR-269, SP-FR-273, SP-FR-275, SP-Q2, SP-Q8, SP-Q512, SF-03, SF-04, SF-05, SF-06, MA-1116, MA-1117, MA-1118, MA-1121, MA-1122, MA-1123, MA-1126, MA-1137, MA-1138, MA-1139, MA-1140, MA-1142, MA-1143, SP-KB-201
    - In [settings-frame-10.md](settings-frame-10.md): SP-FR-261, AS-6402
    - In [projects-add-18.md](projects-add-18.md): SP-FR-268
    - In [diffs-rewind-toolbar-9.md](diffs-rewind-toolbar-9.md): SP-Q511
    - In [notifications-3.md](notifications-3.md): SET-01
    - In [projects-settings-3.md](projects-settings-3.md): SET-04
    - In [harness-setup-accounts-17.md](harness-setup-accounts-17.md): SET-06
    - In [diffs-files-4.md](diffs-files-4.md): SET-07
    - In [settings-frame-8.md](settings-frame-8.md): SET-17, SP-FR-265
    - In [settings-appearance-3.md](settings-appearance-3.md): SET-23
    - In [projects-add-8.md](projects-add-8.md): SF-01
    - In [git-branches-commit-5.md](git-branches-commit-5.md): MA-1124, MA-1136
    - In [git-branches-commit-4.md](git-branches-commit-4.md): PF-01, PF-16, PF-02
    - In [git-branches-commit-3.md](git-branches-commit-3.md): PF-05
    - In [settings-frame-14.md](settings-frame-14.md): SP-KB-203, SP-KB-208, SP-KB-209, SP-KB-332, SP-GE-31, SP-GE-32, SP-GE-33, SP-GE-40, SP-GE-41, SP-GE-43, SP-GE-47, SP-GE-7, SP-GE-8, SP-GE-30, SP-GE-34, RD-309, RD-322, RD-503, RD-538, RD-1403, RD-1404, RD-1405, RD-1505, AS-407, AS-3231, AS-3232, AS-3233, AS-3234, AS-3235, AS-3237, AS-3238
    - In [process-rules-2.md](process-rules-2.md): CS-05, CS-11
    - In [process-rules-4.md](process-rules-4.md): MA-1101
    - In [mcp-settings-agent-10.md](mcp-settings-agent-10.md): RD-406, RD-536, RD-1503
    - In [git-workspace-worktrees-11.md](git-workspace-worktrees-11.md): RD-410
    - In [harness-setup-accounts-7.md](harness-setup-accounts-7.md): RD-537
    - In [out-of-scope-groups-3.md](out-of-scope-groups-3.md): RD-839, RD-1012, RD-1023, RD-1024
    - In [out-of-scope-groups-2.md](out-of-scope-groups-2.md): RD-1020
    - In [harness-setup-accounts-6.md](harness-setup-accounts-6.md): RD-1504
    - In [projects-add-3.md](projects-add-3.md): RD-1756, RD-308
    - In [projects-add-19.md](projects-add-19.md): AS-3236
    - In [settings-frame-15.md](settings-frame-15.md): AS-3239, RD-321, SP-KB-204, SP-KB-312, SP-AB-32
    - In [git-workspace-worktrees-3.md](git-workspace-worktrees-3.md): SP-D19
    - In [projects-add-9.md](projects-add-9.md): SP-PR-261
    - In [git-workspace-worktrees-16.md](git-workspace-worktrees-16.md): AS-3224
    - In [settings-frame-9.md](settings-frame-9.md): RD-2105
    - In [deletion-desktop.md](deletion-desktop.md): MA-328
    - In [deletion-packages-2.md](deletion-packages-2.md): AS-7602
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The next sections

The sections that come after this point are in these files:

- [settings-frame-20.md](settings-frame-20.md)
- [settings-frame-21.md](settings-frame-21.md)
