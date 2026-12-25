# Settings frame: the next sections of the area (part 20)

This file continues [settings-frame.md](settings-frame.md). It holds the next sections of that file.

## The agent reads and changes the settings

A person asks an agent to find or change a setting, in the place of a search through the pages.

<!-- decisions:features ST-31 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **ST-31** (feature, In, chat only, proof: scenario) The agent reads and changes preferences (N) (T) · Reason: SET-21 of #1709. The Tool has the name `settings`. It cannot change the default Permission mode. A change needs Full access outside plan mode (AM-02). · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697) [3](https://github.com/audio-dog/cogwork/issues/1709#issuecomment-7745832086)
  - In t3code: An agent reads and changes machine preferences: default workspace mode, start from remote, provider update checks, background activity profile, commit writing style (`t3_environment_preferences_update`; "live full-access or default caller thread only").
  - Files of t3code to read before the build
    - `.repos/t3code/apps/server/src/mcp/toolkits/environment/tools.ts`
    - `.repos/t3code/apps/server/src/mcp/toolkits/environment/handlers.ts`
  - Acceptance lines
    - In [settings-frame-15.md](settings-frame-15.md): ST-31.23, ST-31.24, ST-31.25, ST-31.26, ST-31.27, ST-31.28, ST-31.29, ST-31.1, ST-31.2, ST-31.3, ST-31.4, ST-31.5, ST-31.6, ST-31.7, ST-31.8, ST-31.9, ST-31.10, ST-31.11, ST-31.12, ST-31.13, ST-31.14, ST-31.15, ST-31.16, ST-31.17, ST-31.18, ST-31.19, ST-31.20, ST-31.21, ST-31.22
  - Rows that bear on it
    - In [settings-appearance-12.md](settings-appearance-12.md): SET-13
    - In [models-picker-permissions-11.md](models-picker-permissions-11.md): SET-21, SP-TH-16, SP-Q206, SP-TH-82
    - In [approvals-questions-8.md](approvals-questions-8.md): TO-11
    - In [harness-setup-accounts-19.md](harness-setup-accounts-19.md): AM-02
    - In [mcp-project-skills-5.md](mcp-project-skills-5.md): AM-03, TO-24
    - In [notifications-3.md](notifications-3.md): SET-01
    - In [git-branches-commit-2.md](git-branches-commit-2.md): AM-07
    - In [projects-settings-5.md](projects-settings-5.md): SP-FR-263, SET-14
    - In [settings-frame-13.md](settings-frame-13.md): SP-FR-220, MA-1140
    - In [settings-frame-15.md](settings-frame-15.md): SP-KB-222, AS-5709
    - In [projects-add-18.md](projects-add-18.md): SP-KB-338
    - In [projects-add-17.md](projects-add-17.md): SP-PR-213, SP-PR-207
    - In [git-branches-commit-3.md](git-branches-commit-3.md): PF-13
    - In [projects-add-20.md](projects-add-20.md): PF-17, SET-03, MA-1125
    - In [git-branches-commit-8.md](git-branches-commit-8.md): FS-R2
    - In [issues-6.md](issues-6.md): TO-22, TO-23, TO-30
    - In [approvals-questions-12.md](approvals-questions-12.md): TO-40
    - In [settings-frame-8.md](settings-frame-8.md): SET-17
    - In [mcp-project-skills-4.md](mcp-project-skills-4.md): SET-20
    - In [git-branches-commit-5.md](git-branches-commit-5.md): MA-1124, AS-3250
    - In [git-workspace-worktrees-16.md](git-workspace-worktrees-16.md): AS-3224
    - In [issues-8.md](issues-8.md): AS-6504
    - In [approvals-questions-5.md](approvals-questions-5.md): AM-04
    - In [mcp-settings-agent-8.md](mcp-settings-agent-8.md): SET-24
    - In [settings-frame-12.md](settings-frame-12.md): SP-FR-183, SP-FR-184, SP-FR-187
    - In [settings-appearance-11.md](settings-appearance-11.md): MA-Q11
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The command palette

The palette is one field for the actions, the threads, the Projects and the settings. Its surface has no UI
prototype, so its lines come from the UI of t3code (CD-04). The search in the messages of a thread is in the
spec of the search.

<!-- decisions:features ST-04 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **ST-04** (feature, In, chat only, proof: scenario) Command palette · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: `Cmd/Ctrl+K` searches threads, projects, actions, settings, and themes.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/thread-sidebar.md`
    - `.repos/t3code/apps/web/src/components/CommandPalette.tsx`
    - `.repos/t3code/apps/web/src/components/CommandPalette.logic.ts`
    - `.repos/t3code/apps/web/src/components/CommandPaletteContent.tsx`
    - `.repos/t3code/apps/web/src/components/CommandPaletteResults.tsx`
    - `.repos/t3code/apps/web/src/components/CommandPaletteLookups.ts`
    - `.repos/t3code/apps/web/src/components/CommandPaletteThreadItems.tsx`
    - `.repos/t3code/apps/web/src/components/CommandPaletteThreadActions.tsx`
    - `.repos/t3code/apps/web/src/components/CommandPaletteProjectItems.tsx`
    - `.repos/t3code/apps/web/src/components/CommandPaletteSettingsItems.tsx`
    - `.repos/t3code/apps/web/src/components/CommandPaletteThemeItems.tsx`
    - `.repos/t3code/apps/web/src/components/CommandPalette.drag.ts`
    - `.repos/t3code/apps/web/src/components/ThreadCommandSubtitle.tsx`
    - `.repos/t3code/apps/web/src/components/ui/command.tsx`
    - `.repos/t3code/apps/web/src/commandPaletteStore.ts`
    - `.repos/t3code/packages/shared/src/paletteSearch.ts`
  - Acceptance lines
    - In [settings-frame-15.md](settings-frame-15.md): ST-04.73, ST-04.74, ST-04.75, ST-04.76, ST-04.77, ST-04.78, ST-04.79, ST-04.80
    - In [settings-frame-16.md](settings-frame-16.md): ST-04.81, ST-04.82, ST-04.83, ST-04.84, ST-04.85, ST-04.86, ST-04.87, ST-04.88, ST-04.89, ST-04.1, ST-04.2, ST-04.3, ST-04.4, ST-04.5, ST-04.6, ST-04.7, ST-04.8, ST-04.9, ST-04.10, ST-04.11, ST-04.12, ST-04.13, ST-04.14, ST-04.15, ST-04.16, ST-04.17, ST-04.18, ST-04.19, ST-04.20, ST-04.21, ST-04.22, ST-04.23, ST-04.24, ST-04.25, ST-04.26, ST-04.27, ST-04.28, ST-04.29, ST-04.30, ST-04.31, ST-04.32, ST-04.33, ST-04.34, ST-04.35, ST-04.36, ST-04.37, ST-04.38, ST-04.39, ST-04.40, ST-04.41, ST-04.42, ST-04.43, ST-04.44
    - In [settings-frame-17.md](settings-frame-17.md): ST-04.45, ST-04.46, ST-04.47, ST-04.48, ST-04.49, ST-04.50, ST-04.51, ST-04.52, ST-04.53, ST-04.54, ST-04.55, ST-04.56, ST-04.57, ST-04.58, ST-04.59, ST-04.60, ST-04.61, ST-04.62, ST-04.63, ST-04.64, ST-04.65, ST-04.66, ST-04.67, ST-04.68, ST-04.69, ST-04.70, ST-04.71, ST-04.72
  - Rows that bear on it
    - In [settings-frame-17.md](settings-frame-17.md): SET-11, WR-Q11, KB-1, FS-A5, MA-1307, AS-3203, AS-7109
    - In [composer-send-5.md](composer-send-5.md): SP-KB-224
    - In [projects-add-19.md](projects-add-19.md): SP-KB-232, AS-3202
    - In [pull-requests-link-7.md](pull-requests-link-7.md): MA-620
    - In [projects-settings-10.md](projects-settings-10.md): SP-GE-18, AS-416
    - In [mcp-settings-agent-8.md](mcp-settings-agent-8.md): SET-09
    - In [diffs-files-10.md](diffs-files-10.md): AS-3201
    - In [settings-frame-9.md](settings-frame-9.md): AS-3215
    - In [issues-6.md](issues-6.md): AS-5108
    - In [composer-commands-drafts-2.md](composer-commands-drafts-2.md): AS-6002
    - In [settings-appearance-4.md](settings-appearance-4.md): KB-71, KB-72
    - In [composer-input-mentions-4.md](composer-input-mentions-4.md): SP-PR-200
    - In [projects-add-18.md](projects-add-18.md): SP-KB-Q1
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The keyboard focus

A person who does not use a pointer moves between the areas of the window, and through the thread list,
with keys.

<!-- decisions:features ST-05 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **ST-05** (feature, In, chat only, proof: scenario) Keyboard focus · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: `F6` moves between the sidebar, the conversation, the composer, and the panels. Arrow keys move in lists.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/keyboard-focus.md`
    - `.repos/t3code/apps/web/src/lib/workspaceFocus.ts`
    - `.repos/t3code/apps/web/src/lib/sidebarTree.ts`
    - `.repos/t3code/apps/web/src/components/settings/settingsSectionNavigation.ts`
    - `.repos/t3code/apps/web/src/components/AppSidebarLayout.tsx`
    - `.repos/t3code/apps/web/src/components/Sidebar.tsx`
    - `.repos/t3code/apps/web/src/components/ChatView.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ThreadDetailsCard.tsx`
    - `.repos/t3code/apps/web/src/components/preview/PreviewPanelShell.tsx`
    - `.repos/t3code/apps/web/src/components/ThreadTerminalDrawer.tsx`
    - `.repos/t3code/apps/web/src/components/RightPanelTabs.tsx`
    - `.repos/t3code/apps/web/src/components/chat/useRightPanelActions.ts`
    - `.repos/t3code/apps/web/src/index.css`
    - `.repos/t3code/packages/shared/src/keybindings.ts`
  - Acceptance lines
    - In [settings-frame-17.md](settings-frame-17.md): ST-05.33
    - In [settings-frame-18.md](settings-frame-18.md): ST-05.1, ST-05.2, ST-05.3, ST-05.4, ST-05.5, ST-05.6, ST-05.7, ST-05.8, ST-05.9, ST-05.10, ST-05.11, ST-05.12, ST-05.13, ST-05.14, ST-05.15, ST-05.16, ST-05.17, ST-05.18, ST-05.19, ST-05.20, ST-05.21, ST-05.22, ST-05.23, ST-05.24, ST-05.25, ST-05.26, ST-05.27, ST-05.28, ST-05.29, ST-05.30, ST-05.31, ST-05.32
  - Rows that bear on it
    - In [settings-frame-18.md](settings-frame-18.md): KB-86, KB-87, KB-88, KB-89, SP-Q509, AS-3204, SP-KB-334, AS-3205
    - In [git-workspace-worktrees-3.md](git-workspace-worktrees-3.md): SP-Q507
    - In [composer-send-5.md](composer-send-5.md): SP-KB-224
    - In [settings-frame-17.md](settings-frame-17.md): SET-11
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The messages of a Harness process

This is a diagnostic setting. A person turns it on to give the cause of a problem to the people who build
Cogwork. The two diagnostic rows of the page General, which `main` has today, are here also.

<!-- decisions:features ST-33 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **ST-33** (feature, In, shared, proof: scenario) Diagnostic setting "Save the messages of each Harness process", off by default (N) (S) · Reason: TS-33 and TS-34 of #1531. The maintainer accepted it as one new feature for the feature list. · Sources: [1](https://github.com/audio-dog/cogwork/issues/1531#issuecomment-7849449607) [2](https://github.com/audio-dog/cogwork/issues/1537#issuecomment-7849471083)
  - Acceptance lines
    - In [settings-frame-19.md](settings-frame-19.md): ST-33.1, ST-33.2, ST-33.3, ST-33.4, ST-33.5, ST-33.6, ST-33.7, ST-33.8, ST-33.9, ST-33.10, ST-33.11, ST-33.12, ST-33.13, ST-33.14, ST-33.15
  - Rows that bear on it
    - In [settings-frame-19.md](settings-frame-19.md): TS-33, TS-34, MA-1306, AS-3260, AS-3261, AS-3262
    - In [verification-proof-2.md](verification-proof-2.md): RC-01, RC-02
    - In [verification-proof-9.md](verification-proof-9.md): TS-16, TS-18, FK-21, EP-04
    - In [verification-proof-10.md](verification-proof-10.md): CR-04
    - In [notifications-3.md](notifications-3.md): SET-01
    - In [mcp-settings-agent-8.md](mcp-settings-agent-8.md): SET-09
    - In [process-rules-4.md](process-rules-4.md): DF-03, DF-04
    - In [git-guards-5.md](git-guards-5.md): SP-FR-115
    - In [harness-setup-options-5.md](harness-setup-options-5.md): SP-HA-209
    - In [harness-setup-accounts-4.md](harness-setup-accounts-4.md): SP-HA-3
    - In [verification-proof-8.md](verification-proof-8.md): TS-36
    - In [out-of-scope-groups-3.md](out-of-scope-groups-3.md): RD-1005, RD-1012
    - In [out-of-scope-groups-2.md](out-of-scope-groups-2.md): RD-1020, RD-917
    - In [deletion-desktop.md](deletion-desktop.md): AS-7401
<!-- prettier-ignore-end -->
<!-- decisions:end -->
