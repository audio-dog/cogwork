# The settings of a Project

This area holds what a person sets for a Project after the Project is in the app. Settings has two
levels: the machine and one Project. A picker at the top of a page selects the level. The area also holds
the acts on the Project itself: the import from the history of a Harness, the rename and the remove. Three
settings of the machine belong here, because they are about Projects or about new threads: the order of
the Projects, the fallback model, and the folder for new and cloned Projects. How a person adds a Project,
its icon, its actions and its Project file are in the spec of the Projects themselves.

## The machine and one Project

A person who works on many Projects needs one place for the values that are the same in each Project, and
a way to change a value for one Project.

<!-- decisions:features PJ-10 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **PJ-10** (feature, In, chat only, proof: scenario) Settings for the machine and for one Project · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: A selector sets the machine and the project that the person edits. A layers icon shows where a value comes from.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/project-settings.md`
    - `.repos/t3code/apps/web/src/components/settings/SettingsScopeSentence.tsx`
    - `.repos/t3code/apps/web/src/components/settings/SettingsScopeContext.tsx`
    - `.repos/t3code/apps/web/src/components/settings/settingsScope.ts`
    - `.repos/t3code/apps/web/src/components/settings/settingsScopeAxis.ts`
    - `.repos/t3code/apps/web/src/components/settings/settingsScopeNavigation.ts`
    - `.repos/t3code/apps/web/src/components/settings/useSettingsProjectGroups.ts`
    - `.repos/t3code/apps/web/src/components/settings/scopedSettings.ts`
    - `.repos/t3code/apps/web/src/components/settings/settingsLayout.tsx`
    - `.repos/t3code/apps/web/src/components/settings/ProjectDefaultsSettings.tsx`
    - `.repos/t3code/apps/web/src/components/settings/ProjectSettingsPanel.tsx`
    - `.repos/t3code/packages/shared/src/projectSettings.ts`
    - `.repos/t3code/packages/contracts/src/settings.ts`
    - `.repos/t3code/apps/web/src/components/settings/useScopedSettings.ts`
    - `.repos/t3code/apps/web/src/components/settings/ProjectsSettings.tsx`
  - Acceptance lines
    - In [projects-settings-2.md](projects-settings-2.md): PJ-10.1, PJ-10.2, PJ-10.3, PJ-10.4, PJ-10.5, PJ-10.6, PJ-10.7, PJ-10.8, PJ-10.9, PJ-10.10, PJ-10.11, PJ-10.12, PJ-10.13, PJ-10.14, PJ-10.15, PJ-10.16, PJ-10.17, PJ-10.18, PJ-10.19, PJ-10.20, PJ-10.21, PJ-10.22, PJ-10.23, PJ-10.24, PJ-10.25, PJ-10.26, PJ-10.27, PJ-10.28, PJ-10.29, PJ-10.30, PJ-10.31, PJ-10.32, PJ-10.33, PJ-10.34, PJ-10.85, PJ-10.86, PJ-10.87, PJ-10.88, PJ-10.89, PJ-10.90, PJ-10.91, PJ-10.92, PJ-10.93, PJ-10.94, PJ-10.95, PJ-10.96, PJ-10.97, PJ-10.98, PJ-10.99, PJ-10.100, PJ-10.101, PJ-10.102, PJ-10.103, PJ-10.104, PJ-10.35, PJ-10.36, PJ-10.37, PJ-10.38, PJ-10.39, PJ-10.40, PJ-10.41, PJ-10.42, PJ-10.43, PJ-10.44
    - In [projects-settings-3.md](projects-settings-3.md): PJ-10.45, PJ-10.46, PJ-10.47, PJ-10.48, PJ-10.49, PJ-10.50, PJ-10.51, PJ-10.52, PJ-10.53, PJ-10.54, PJ-10.55, PJ-10.56, PJ-10.57, PJ-10.58, PJ-10.59, PJ-10.60, PJ-10.61, PJ-10.62, PJ-10.63, PJ-10.64, PJ-10.65, PJ-10.66, PJ-10.67, PJ-10.68, PJ-10.69, PJ-10.70, PJ-10.71, PJ-10.105, PJ-10.72, PJ-10.73, PJ-10.74, PJ-10.75, PJ-10.76, PJ-10.77, PJ-10.78, PJ-10.79, PJ-10.80, PJ-10.81, PJ-10.82, PJ-10.83, PJ-10.84, PJ-10.106, PJ-10.107, PJ-10.108, PJ-10.109, PJ-10.110
  - Rows that bear on it
    - In [mcp-project-skills-4.md](mcp-project-skills-4.md): SET-02, SP-FR-111, SET-20, SP-FR-172
    - In [projects-settings-3.md](projects-settings-3.md): SET-04, SP-FR-67, SP-FR-68, SP-FR-70, SP-FR-71, SP-FR-72, SP-FR-73
    - In [harness-setup-accounts-17.md](harness-setup-accounts-17.md): SET-06
    - In [diffs-files-6.md](diffs-files-6.md): SP-FR-69, SP-FR-112, SP-FR-110, SP-FR-117, SP-FR-116, SP-FR-144
    - In [projects-settings-4.md](projects-settings-4.md): SP-FR-74, SP-FR-75, SP-FR-197, SP-PR-21, SP-TH-123, SET-05, SP-Q1, SP-Q3, SP-Q4, SP-Q5, SP-Q14, SP-FR-161, SP-FR-162, SP-FR-163, SP-FR-164, SP-FR-165, SP-FR-166, SP-FR-171, SP-FR-201, SP-FR-245, SP-FR-246, SP-FR-247, SP-PR-242, LO-7, LO-8, LO-9, LO-36, SP-TH-109, SP-TH-117, SP-PR-182, SP-PR-187, SET-18, SP-FR-232, LP-85
    - In [models-picker-permissions-3.md](models-picker-permissions-3.md): SP-PR-22, SP-TH-13, SP-PR-23
    - In [git-workspace-worktrees-2.md](git-workspace-worktrees-2.md): SP-PR-24, SP-TH-23, SP-PR-25
    - In [git-guards-5.md](git-guards-5.md): SP-SC-2, SET-19, SP-FR-115, SP-FR-134
    - In [git-workspace-worktrees-11.md](git-workspace-worktrees-11.md): SP-WT-2, RD-730, RD-410
    - In [projects-add-20.md](projects-add-20.md): SET-03, SF-02
    - In [models-picker-permissions-11.md](models-picker-permissions-11.md): SET-21
    - In [harness-setup-accounts-18.md](harness-setup-accounts-18.md): SP-D1
    - In [git-workspace-worktrees-16.md](git-workspace-worktrees-16.md): SP-D15
    - In [git-workspace-worktrees-3.md](git-workspace-worktrees-3.md): SP-D19, SP-Q208, SP-PR-245, LO-44, SP-TH-112, SP-TH-113, SP-PR-277, SP-PR-226, SP-PR-280, AS-3808, SP-PR-250, AS-4620
    - In [projects-add-21.md](projects-add-21.md): SP-Q7, SP-FR-242, SP-FR-255, SP-PR-247, SP-FR-199, SP-FR-190, SP-PR-268, SP-FR-264, SP-PR-228
    - In [git-guards-6.md](git-guards-6.md): SP-FR-168, SP-FR-136
    - In [mcp-settings-agent-8.md](mcp-settings-agent-8.md): SP-FR-241, SET-10, SP-FR-207
    - In [projects-add-22.md](projects-add-22.md): SP-FR-256, QG-1, SP-PR-183, SP-FR-139, SP-PR-184, SP-PR-185, SP-PR-223, SP-PR-189
    - In [projects-add-10.md](projects-add-10.md): SP-PR-248, SP-PR-246, SP-FR-257, AS-3807, LO-53, LP-25, SP-PR-5, LP-26, AS-3216
    - In [projects-add-9.md](projects-add-9.md): SP-PR-237, SP-PR-225, AS-3812, SP-PR-273, SP-PR-271, RD-2115
    - In [mcp-project-skills-3.md](mcp-project-skills-3.md): SP-TO-2
    - In [composer-input-mentions-4.md](composer-input-mentions-4.md): SP-PR-200
    - In [composer-commands-drafts-8.md](composer-commands-drafts-8.md): SP-FR-258
    - In [projects-settings-5.md](projects-settings-5.md): SP-FR-202, SP-FR-200, SP-FR-203, SP-FR-189, SP-FR-137, SP-FR-263, SP-PR-227, SP-PR-186, SP-PR-188, SP-FR-213, SP-FR-206, SET-14, SP-FR-212, AS-3230, SP-FR-65, RD-727, RD-728, RD-729, RD-732, RD-852, RD-914, RD-920, PM-37, SP-D2, SP-KB-6, SP-KB-300, AS-3818, RD-313, RD-412
    - In [git-branches-commit-3.md](git-branches-commit-3.md): PF-14
    - In [composer-input-mentions-2.md](composer-input-mentions-2.md): SP-FR-109
    - In [git-branches-commit-4.md](git-branches-commit-4.md): SP-PR-251, SP-PR-7
    - In [git-branches-commit-5.md](git-branches-commit-5.md): SP-PR-267
    - In [models-picker-permissions-6.md](models-picker-permissions-6.md): SP-PR-244, PF-04
    - In [git-branches-commit-7.md](git-branches-commit-7.md): PM-21, PM-10, PM-31
    - In [projects-add-16.md](projects-add-16.md): SP-PR-1
    - In [projects-add-8.md](projects-add-8.md): SP-PR-6
    - In [projects-add-7.md](projects-add-7.md): SP-PR-2
    - In [projects-add-3.md](projects-add-3.md): SP-PR-206
    - In [deletion-desktop.md](deletion-desktop.md): MA-305, MA-328
    - In [projects-add-18.md](projects-add-18.md): SP-PR-3
    - In [mcp-settings-agent-10.md](mcp-settings-agent-10.md): RD-406
    - In [diffs-files-7.md](diffs-files-7.md): SP-Q15
    - In [harness-setup-accounts-4.md](harness-setup-accounts-4.md): SP-HA-3
    - In [models-picker-permissions-4.md](models-picker-permissions-4.md): SP-MP-52
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## A Harness for one Project

A person can keep an account of a Harness away from one Project, or use it in one Project only.

<!-- decisions:features PJ-11 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **PJ-11** (feature, In, chat only, proof: scenario) A Harness on or off for one Project (S) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: A project can disable a provider that the machine enables.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/project-settings.md`
    - `.repos/t3code/apps/web/src/components/settings/ProviderSettingsPanel.tsx`
    - `.repos/t3code/apps/web/src/components/settings/ProviderSettingsPanel.logic.ts`
    - `.repos/t3code/apps/web/src/components/settings/ProviderInstanceCard.tsx`
    - `.repos/t3code/apps/web/src/providerInstances.ts`
    - `.repos/t3code/packages/contracts/src/settings.ts`
    - `.repos/t3code/packages/shared/src/projectSettings.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Orchestrator.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ThreadManagementService.ts`
    - `.repos/t3code/apps/server/src/provider/ProjectSettingsOverrideSweep.ts`
  - Acceptance lines
    - In [projects-settings-5.md](projects-settings-5.md): PJ-11.21, PJ-11.22, PJ-11.23, PJ-11.24, PJ-11.25, PJ-11.26, PJ-11.27
    - In [projects-settings-6.md](projects-settings-6.md): PJ-11.28, PJ-11.29, PJ-11.30, PJ-11.1, PJ-11.2, PJ-11.3, PJ-11.4, PJ-11.5, PJ-11.6, PJ-11.7, PJ-11.8, PJ-11.9, PJ-11.10, PJ-11.11, PJ-11.12, PJ-11.13, PJ-11.14, PJ-11.15, PJ-11.16, PJ-11.17, PJ-11.18, PJ-11.19, PJ-11.20
  - Rows that bear on it
    - In [harness-setup-accounts-17.md](harness-setup-accounts-17.md): SET-06, HA-04, SP-HA-277, SP-HA-276, SP-HA-38, SP-HA-275, SP-HA-253
    - In [harness-setup-accounts-18.md](harness-setup-accounts-18.md): SP-FR-193, SP-Q402, SP-HA-322, SP-HA-323
    - In [projects-settings-6.md](projects-settings-6.md): HA-22
    - In [git-guards-5.md](git-guards-5.md): SET-19, SP-FR-134
    - In [harness-setup-accounts-6.md](harness-setup-accounts-6.md): SP-HA-35, SP-HA-252, SP-HA-37, SP-HA-36, SP-HA-39
    - In [harness-setup-accounts-4.md](harness-setup-accounts-4.md): SP-HA-3
    - In [harness-setup-accounts-14.md](harness-setup-accounts-14.md): SP-HA-324, AS-3525
    - In [models-picker-permissions-4.md](models-picker-permissions-4.md): SP-TH-91, AS-3902, SP-MP-32
    - In [harness-setup-options-3.md](harness-setup-options-3.md): SP-HA-215
    - In [diffs-files-6.md](diffs-files-6.md): SP-FR-132
    - In [diffs-files-7.md](diffs-files-7.md): SP-FR-146
    - In [mcp-project-skills-4.md](mcp-project-skills-4.md): SP-FR-133
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Import from the history of a Harness

A person who used Claude Code or Codex before gets the folders and the conversations of that time. The
import has no UI prototype, so its lines come from the UI of t3code (CD-04). The other parts of the
Welcome page are in the spec of the setup of a Harness.

<!-- decisions:features PJ-12 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **PJ-12** (feature, In, chat only, proof: scenario) Import Projects and conversations · Reason: From Claude Code and Codex history · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: First run scans the folders of Claude Code, Codex, and Pi. It imports recent projects and up to 200 messages for each conversation. ACP agents have List sessions. Changed: Import sources are Claude, Codex, and Pi. Cursor SDK is not a source. Changed: "ACP agents have List sessions" is not in `user/welcome-page.md`. `web/components/settings/AcpSessionManagementSection.tsx` exists. I did not read it.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/welcome-page.md`
    - `.repos/t3code/apps/web/src/components/settings/ProjectsSettings.tsx`
    - `.repos/t3code/apps/web/src/routes/welcome.tsx`
    - `.repos/t3code/apps/web/src/components/onboarding/WelcomePage.tsx`
    - `.repos/t3code/apps/web/src/onboarding/projectImport.logic.ts`
    - `.repos/t3code/apps/web/src/onboarding/useProjectScans.ts`
    - `.repos/t3code/apps/web/src/onboarding/welcomeState.ts`
    - `.repos/t3code/apps/server/src/project/AgentSessionScanner.ts`
    - `.repos/t3code/apps/server/src/project/AgentSessionImporter.ts`
    - `.repos/t3code/apps/server/src/project/AgentSessionJson.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/importedHistory.ts`
  - Acceptance lines
    - In [projects-settings-6.md](projects-settings-6.md): PJ-12.39, PJ-12.40, PJ-12.41, PJ-12.42, PJ-12.43, PJ-12.44, PJ-12.45, PJ-12.46, PJ-12.47, PJ-12.48, PJ-12.49, PJ-12.50, PJ-12.51, PJ-12.52, PJ-12.53, PJ-12.54, PJ-12.55, PJ-12.56, PJ-12.57, PJ-12.58, PJ-12.59, PJ-12.60, PJ-12.61
    - In [projects-settings-7.md](projects-settings-7.md): PJ-12.62, PJ-12.63, PJ-12.64, PJ-12.1, PJ-12.2, PJ-12.3, PJ-12.4, PJ-12.5, PJ-12.6, PJ-12.7, PJ-12.8, PJ-12.9, PJ-12.10, PJ-12.11, PJ-12.12, PJ-12.13, PJ-12.14, PJ-12.15, PJ-12.16, PJ-12.17, PJ-12.18, PJ-12.19, PJ-12.20, PJ-12.21, PJ-12.22, PJ-12.23, PJ-12.24, PJ-12.25, PJ-12.26, PJ-12.27, PJ-12.28, PJ-12.29, PJ-12.30, PJ-12.31, PJ-12.32, PJ-12.33, PJ-12.34, PJ-12.35, PJ-12.36, PJ-12.37, PJ-12.38
  - Rows that bear on it
    - In [projects-settings-7.md](projects-settings-7.md): PH-A4, FS-A4, SP-PR-4
    - In [projects-add-18.md](projects-add-18.md): SP-PR-3
    - In [diffs-files-3.md](diffs-files-3.md): CD-04
    - In [projects-settings-8.md](projects-settings-8.md): SP-Q234, SP-PR-230, AS-3813, SP-PR-205, SP-HA-302
    - In [harness-setup-accounts-9.md](harness-setup-accounts-9.md): SP-AB-28
    - In [harness-setup-accounts-8.md](harness-setup-accounts-8.md): SP-AB-13
    - In [git-branches-commit-4.md](git-branches-commit-4.md): SP-PR-7
    - In [verification-proof-13.md](verification-proof-13.md): AS-2360
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Remove a Project

A remove takes a Project out of the app. The folder of the person is not a part of it.

<!-- decisions:features PJ-13 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **PJ-13** (feature, In, chat only, proof: scenario) Remove a Project (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: Settings → Projects → Danger removes the project entry and its threads. Files stay. One checkout can be removed alone. Also `t3 project remove` and the `t3_project_delete` tool.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/settings/ProjectSettingsPanel.tsx`
    - `.repos/t3code/packages/client-runtime/src/state/projectRemoval.ts`
    - `.repos/t3code/apps/web/src/state/entities.ts`
    - `.repos/t3code/apps/server/src/project/ProjectService.ts`
    - `.repos/t3code/apps/server/src/provider/ProjectSettingsOverrideSweep.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ThreadDeletion.ts`
    - `.repos/t3code/apps/server/src/mcp/toolkits/project/tools.ts`
    - `.repos/t3code/apps/server/src/mcp/toolkits/project/handlers.ts`
    - `.repos/t3code/apps/server/src/cli/project.ts`
  - Acceptance lines
    - In [projects-settings-8.md](projects-settings-8.md): PJ-13.36, PJ-13.37, PJ-13.38, PJ-13.39, PJ-13.1, PJ-13.2, PJ-13.3, PJ-13.4, PJ-13.5, PJ-13.6, PJ-13.7, PJ-13.8, PJ-13.9, PJ-13.10, PJ-13.11, PJ-13.12, PJ-13.13, PJ-13.14, PJ-13.15, PJ-13.16, PJ-13.17, PJ-13.18, PJ-13.19, PJ-13.20, PJ-13.21, PJ-13.22, PJ-13.23, PJ-13.24, PJ-13.25, PJ-13.26, PJ-13.27, PJ-13.28, PJ-13.29, PJ-13.30, PJ-13.31, PJ-13.32, PJ-13.33, PJ-13.34, PJ-13.35
  - Rows that bear on it
    - In [projects-add-5.md](projects-add-5.md): PM-12, SP-PR-241
    - In [projects-settings-8.md](projects-settings-8.md): SP-PR-26, SP-PR-190, SP-PR-191, SP-PR-192, SP-PR-193, SP-PR-194, SP-PR-195
    - In [projects-settings-9.md](projects-settings-9.md): SP-PR-196, SP-PR-197, SP-PR-198, SP-PR-279, PM-A2, PO-03, SS-03, SS-A5, CD-01, LO-35, RD-550, AS-3801, AS-3803, AS-3804, LP-90, AS-3805, SP-PR-27
    - In [issues-4.md](issues-4.md): PM-35
    - In [git-branches-commit-3.md](git-branches-commit-3.md): PF-12
    - In [git-branches-commit-5.md](git-branches-commit-5.md): GC-30, SP-PR-258
    - In [git-workspace-worktrees-13.md](git-workspace-worktrees-13.md): GC-32
    - In [process-rules-4.md](process-rules-4.md): DF-02
    - In [projects-add-9.md](projects-add-9.md): LO-34, AS-3812, SP-PR-260, SP-PR-273
    - In [git-branches-commit-4.md](git-branches-commit-4.md): SP-PR-224, SP-PR-7
    - In [projects-add-10.md](projects-add-10.md): SP-AR-35, AS-3216
    - In [projects-settings-4.md](projects-settings-4.md): SP-FR-75, SP-FR-232
    - In [git-workspace-worktrees-16.md](git-workspace-worktrees-16.md): AS-3806
    - In [projects-add-3.md](projects-add-3.md): AS-7304
    - In [projects-add-7.md](projects-add-7.md): SP-PR-2
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The next sections

The sections that come after this point are in these files:

- [projects-settings-14.md](projects-settings-14.md)
