# Threads sidebar tools: the next sections of the area (part 16)

This file continues [threads-sidebar-tools.md](threads-sidebar-tools.md). It holds the next sections of
that file.

## Editor for the thread rows

The row "Sidebar thread rows" of the Appearance page opens an editor. A person uses it to arrange the thread rows of the sidebar.

<!-- decisions:features TH-40 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TH-40** (feature, In, chat only, proof: scenario) Editor for what a thread row shows (N) (S) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: Settings → Appearance → "Sidebar thread rows". The person drags items (title, project, machine, branch, terminals, pull request, issues, agents, subagents, time) to one of three lines or hides them, and sets the row height.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/settings/SidebarRowLayoutRow.tsx`
    - `.repos/t3code/packages/client-runtime/src/threadRowLayout.ts`
    - `.repos/t3code/packages/client-runtime/src/threadRowPreviewThreads.ts`
    - `.repos/t3code/apps/web/src/components/settings/AppearanceSettingsPanel.tsx`
    - `.repos/t3code/apps/web/src/components/settings/settingsSearch.ts`
    - `.repos/t3code/apps/web/src/components/sidebar/sidebarRowLayout.ts`
    - `.repos/t3code/apps/web/src/components/sidebar/SidebarThreadRow.tsx`
    - `.repos/t3code/apps/web/src/components/sidebar/SidebarDraftBlock.tsx`
    - `.repos/t3code/apps/web/src/components/Sidebar.tsx`
  - Acceptance lines
    - In [threads-sidebar-tools-6.md](threads-sidebar-tools-6.md): TH-40.104, TH-40.105, TH-40.97, TH-40.98, TH-40.99, TH-40.100, TH-40.101, TH-40.102, TH-40.103, TH-40.106, TH-40.107, TH-40.108, TH-40.109, TH-40.110, TH-40.111, TH-40.112
    - In [threads-sidebar-tools-7.md](threads-sidebar-tools-7.md): TH-40.113, TH-40.114, TH-40.115, TH-40.116, TH-40.117, TH-40.118, TH-40.119, TH-40.1, TH-40.2, TH-40.3, TH-40.4, TH-40.5, TH-40.6, TH-40.7, TH-40.8, TH-40.9, TH-40.10, TH-40.11, TH-40.12, TH-40.13, TH-40.14, TH-40.15, TH-40.16, TH-40.17, TH-40.18, TH-40.19, TH-40.20, TH-40.21, TH-40.22, TH-40.23, TH-40.24, TH-40.25, TH-40.26, TH-40.27, TH-40.28, TH-40.29, TH-40.30, TH-40.31, TH-40.32, TH-40.33, TH-40.34, TH-40.35, TH-40.36, TH-40.37, TH-40.38, TH-40.39, TH-40.40, TH-40.41, TH-40.42, TH-40.43, TH-40.44, TH-40.45, TH-40.46, TH-40.47, TH-40.48, TH-40.49, TH-40.50, TH-40.51, TH-40.52, TH-40.53, TH-40.54, TH-40.55, TH-40.56, TH-40.57, TH-40.58, TH-40.59, TH-40.60
    - In [threads-sidebar-tools-8.md](threads-sidebar-tools-8.md): TH-40.61, TH-40.62, TH-40.63, TH-40.64, TH-40.65, TH-40.66, TH-40.67, TH-40.68, TH-40.69, TH-40.70, TH-40.71, TH-40.72, TH-40.73, TH-40.74, TH-40.75, TH-40.76, TH-40.77, TH-40.78, TH-40.79, TH-40.80, TH-40.81, TH-40.82, TH-40.83, TH-40.84, TH-40.85, TH-40.86, TH-40.87, TH-40.88, TH-40.89, TH-40.90, TH-40.91, TH-40.92, TH-40.93, TH-40.94, TH-40.95, TH-40.96
  - Rows that bear on it
    - In [threads-sidebar-tools-8.md](threads-sidebar-tools-8.md): SP-AP-53, SP-AP-54, SP-AP-55, SP-AP-70, SP-AP-71, SP-AP-72, SP-AP-73, SP-AP-74, SP-AP-75, SP-AP-76, SP-AP-77, SP-AP-78, SP-AP-79
    - In [terminal-actions-2.md](terminal-actions-2.md): SP-AP-80, SP-AP-95
    - In [threads-sidebar-tools-9.md](threads-sidebar-tools-9.md): SP-AP-81, SP-AP-83, SP-AP-84, SP-AP-85, SP-AP-86, SP-AP-87, SP-AP-88, SP-AP-89, SP-AP-90, SP-AP-91, SP-AP-92, SP-AP-93, SP-AP-94, SP-AP-96, SP-AP-97, SP-AP-98, SP-AP-99, SP-AP-100, SP-AP-101, SP-AP-102, SP-AP-103, SP-AP-104, SP-AP-105, SP-AP-106, SP-AP-107, SP-AP-108, SP-AP-109, SP-AP-110, SP-AP-111, SP-AP-112, SP-AP-113, SP-AP-114, SP-AP-115, SP-AP-116, SP-AP-117, SP-AP-118
    - In [pull-requests-agent-cards-3.md](pull-requests-agent-cards-3.md): SP-AP-82
    - In [threads-sidebar-tools-10.md](threads-sidebar-tools-10.md): SP-AP-119, SP-AP-120, SP-AP-121, SP-AP-122, SP-AP-191, SP-AP-172, SP-AP-176, SP-AP-173, SP-AP-174, SP-AP-175, SP-AP-235, SP-Q100, AS-414, LO-3, LO-4, AS-423, SP-AP-192
    - In [terminal-actions-3.md](terminal-actions-3.md): AS-403
    - In [threads-panel-3.md](threads-panel-3.md): LP-49, LP-58, LP-163, LP-170, LP-G4, LP-167
    - In [threads-lifecycle-6.md](threads-lifecycle-6.md): WR-44, AS-404, LP-51, LP-50, WR-48
    - In [composer-send-2.md](composer-send-2.md): LP-169
    - In [settings-appearance-16.md](settings-appearance-16.md): AS-405
    - In [settings-appearance-4.md](settings-appearance-4.md): SP-AP-236, SP-AP-182, LP-171
    - In [diffs-files-7.md](diffs-files-7.md): SP-GE-45, SP-FR-146, SP-Q15, SP-FR-251
    - In [settings-appearance-3.md](settings-appearance-3.md): SP-Q106
    - In [mcp-project-skills-4.md](mcp-project-skills-4.md): SET-02, SP-FR-172
    - In [diffs-files-6.md](diffs-files-6.md): SP-FR-116, SP-FR-132, SP-FR-110, SP-FR-112, SP-FR-117
    - In [settings-frame-14.md](settings-frame-14.md): AS-407
    - In [projects-add-18.md](projects-add-18.md): SP-FR-268
    - In [threads-lifecycle-2.md](threads-lifecycle-2.md): LP-48
    - In [threads-lifecycle-7.md](threads-lifecycle-7.md): LP-52
    - In [models-list-meter-5.md](models-list-meter-5.md): SP-AP-195
    - In [projects-add-13.md](projects-add-13.md): MA-619
    - In [pull-requests-link-7.md](pull-requests-link-7.md): MA-620
    - In [harness-setup-accounts-5.md](harness-setup-accounts-5.md): MA-1144
    - In [settings-appearance-5.md](settings-appearance-5.md): RD-2107
    - In [deletion-desktop.md](deletion-desktop.md): MA-328
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Thread lineage

The thread lineage connects a thread to its parent, its forks, its Subagents and its side chats. A person uses it to go from one of them to a different one.

<!-- decisions:features TH-42 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TH-42** (feature, In, chat only, proof: scenario) Lineage: parent, forks, subagents, side chats (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: A row in the thread details lists related threads: parent, forks, subagents, side chats, earlier agents. A click opens one.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/chat/ThreadRelationshipsControl.tsx`
    - `.repos/t3code/apps/web/src/components/chat/threadDetailsItems.ts`
    - `.repos/t3code/apps/web/src/components/chat/ThreadRelationshipIcon.tsx`
    - `.repos/t3code/apps/web/src/components/chat/SubagentTooltipContent.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ThreadDetailsPanel.tsx`
    - `.repos/t3code/packages/client-runtime/src/state/threadRelationships.ts`
    - `.repos/t3code/packages/client-runtime/src/state/threadSubagents.ts`
    - `.repos/t3code/apps/web/src/hooks/useSideThreadTrigger.ts`
    - `.repos/t3code/apps/web/src/lib/sideChatPane.ts`
    - `.repos/t3code/apps/web/src/components/ChatView.tsx`
    - `.repos/t3code/apps/web/src/components/chat/MessagesTimeline.tsx`
    - `.repos/t3code/apps/web/src/components/chat/TimelineSystemDivider.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ChatHeader.tsx`
  - Acceptance lines
    - In [threads-sidebar-tools-10.md](threads-sidebar-tools-10.md): TH-42.28, TH-42.29, TH-42.30, TH-42.31, TH-42.32, TH-42.33, TH-42.1, TH-42.2, TH-42.3, TH-42.4, TH-42.5, TH-42.6, TH-42.7, TH-42.8, TH-42.9, TH-42.10, TH-42.11, TH-42.12, TH-42.13, TH-42.14, TH-42.15, TH-42.17, TH-42.18, TH-42.20, TH-42.25
    - In [threads-sidebar-tools-11.md](threads-sidebar-tools-11.md): TH-42.26, TH-42.27
  - Rows that bear on it
    - **TH-43** (feature, Later, chat only, proof: none, the answer is Later) Merge a fork back into its parent (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
    - In [plan-mode-4.md](plan-mode-4.md): CM-30, CM-12
    - In [threads-sidebar-tools-11.md](threads-sidebar-tools-11.md): CM-32, LP-128
    - In [threads-panel-5.md](threads-panel-5.md): LP-139
    - In [subagents-3.md](subagents-3.md): LP-207, CM-31
    - In [mcp-project-skills-8.md](mcp-project-skills-8.md): LP-294
    - In [git-branches-commit-9.md](git-branches-commit-9.md): LP-293
    - In [settings-appearance-17.md](settings-appearance-17.md): SP-CH-10, SP-CH-11
    - In [approvals-questions-6.md](approvals-questions-6.md): SP-CH-14
    - In [threads-sidebar-tools-2.md](threads-sidebar-tools-2.md): LP-D3, LP-D8
    - In [threads-sidebar-tools-5.md](threads-sidebar-tools-5.md): LP-D4
    - In [terminal-drawer-3.md](terminal-drawer-3.md): LP-D9
    - In [settings-appearance-4.md](settings-appearance-4.md): LP-171
    - In [settings-appearance-16.md](settings-appearance-16.md): SP-AP-46, SP-AP-47
    - In [threads-lifecycle-2.md](threads-lifecycle-2.md): CM-21
    - In [search-activity-2.md](search-activity-2.md): SS-40
    - In [search-activity-3.md](search-activity-3.md): MA-424
    - In [subagents-4.md](subagents-4.md): AS-5307
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Confirmations

Three switches on the General page of Settings set which action on a thread asks the person first. The switch for a terminal is in TE-09.

<!-- decisions:features TH-44 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TH-44** (feature, In, chat only, proof: scenario) Confirmations before unpin, archive, delete (N) (S) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: Switches: confirm before unpin, archive, or delete of a thread, and before close of a terminal.
  - Files of t3code to read before the build
    - `.repos/t3code/packages/contracts/src/settings.ts`
    - `.repos/t3code/apps/web/src/components/settings/SettingsPanels.tsx`
    - `.repos/t3code/apps/web/src/components/settings/settingsSearch.ts`
    - `.repos/t3code/apps/web/src/hooks/useThreadActions.ts`
    - `.repos/t3code/apps/web/src/hooks/useThreadActionMenu.ts`
    - `.repos/t3code/apps/web/src/components/Sidebar.tsx`
    - `.repos/t3code/apps/web/src/components/chat/SideThreadPane.tsx`
    - `.repos/t3code/apps/web/src/confirmDialog.ts`
    - `.repos/t3code/apps/web/src/components/ConfirmDialogHost.tsx`
  - Acceptance lines
    - In [threads-sidebar-tools-11.md](threads-sidebar-tools-11.md): TH-44.20, TH-44.21, TH-44.22, TH-44.23, TH-44.1, TH-44.2, TH-44.3, TH-44.4, TH-44.6, TH-44.7, TH-44.8, TH-44.9, TH-44.11, TH-44.12, TH-44.13, TH-44.15, TH-44.16, TH-44.17, TH-44.18, TH-44.19
  - Rows that bear on it
    - In [projects-settings-9.md](projects-settings-9.md): SS-A5
    - In [terminal-actions-2.md](terminal-actions-2.md): SP-GE-20
    - In [threads-lifecycle-2.md](threads-lifecycle-2.md): SP-GE-21, LP-73, LP-76
    - In [threads-sidebar-tools-11.md](threads-sidebar-tools-11.md): SP-GE-22, AS-408
    - In [threads-lifecycle-12.md](threads-lifecycle-12.md): SP-GE-23, SP-AR-14, SP-AR-36, SP-AR-19, SP-AR-18, SP-Q235, SP-AR-55, SP-AR-15, SP-WT-68
    - In [notifications-3.md](notifications-3.md): SP-GE-35
    - In [threads-lifecycle-9.md](threads-lifecycle-9.md): LP-86
    - In [threads-lifecycle-11.md](threads-lifecycle-11.md): LP-87, SP-AR-9
    - In [threads-lifecycle-3.md](threads-lifecycle-3.md): LP-95
    - In [mcp-project-skills-4.md](mcp-project-skills-4.md): SET-02
    - In [git-branches-commit-5.md](git-branches-commit-5.md): GC-30
    - In [pull-requests-link-7.md](pull-requests-link-7.md): MA-620
    - In [harness-setup-accounts-5.md](harness-setup-accounts-5.md): MA-1144
<!-- prettier-ignore-end -->
<!-- decisions:end -->
