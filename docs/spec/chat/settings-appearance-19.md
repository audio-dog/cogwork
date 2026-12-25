# Settings appearance: the next sections of the area (part 19)

This file continues [settings-appearance.md](settings-appearance.md). It holds the next sections of that
file.

## Display options

These options are about the thread details card, math in messages, the panels, and the context below the composer.

<!-- decisions:features ST-11 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **ST-11** (feature, In, chat only, proof: scenario) Display options (S) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: Render math, panel animation time, rows of the thread details card, branch controls that stay under the composer.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/appearance.md`
    - `.repos/t3code/apps/web/src/components/settings/AppearanceSettingsPanel.tsx`
    - `.repos/t3code/apps/web/src/components/settings/AdvancedSettings.tsx`
    - `.repos/t3code/apps/web/src/components/settings/ThreadDetailsItemsRow.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ThreadDetailsItemsMenu.tsx`
    - `.repos/t3code/apps/web/src/components/chat/threadDetailsItems.ts`
    - `.repos/t3code/apps/web/src/components/settings/PanelAnimationsPreview.tsx`
    - `.repos/t3code/apps/web/src/panelAnimations.ts`
    - `.repos/t3code/apps/web/src/components/ChatMarkdown.tsx`
    - `.repos/t3code/apps/web/src/components/files/FilePreviewPanel.tsx`
    - `.repos/t3code/apps/web/src/components/ChatView.tsx`
    - `.repos/t3code/apps/web/src/components/BranchToolbar.logic.ts`
    - `.repos/t3code/apps/web/src/components/AppSidebarLayout.tsx`
    - `.repos/t3code/apps/web/src/components/ui/sidebar.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ChatTerminalDrawers.tsx`
  - Acceptance lines
    - In [settings-appearance-14.md](settings-appearance-14.md): ST-11.23, ST-11.24, ST-11.26, ST-11.27, ST-11.28, ST-11.29, ST-11.30
    - In [settings-appearance-15.md](settings-appearance-15.md): ST-11.31, ST-11.32, ST-11.33, ST-11.34, ST-11.35, ST-11.36, ST-11.37, ST-11.38, ST-11.39, ST-11.40, ST-11.41, ST-11.42, ST-11.43, ST-11.1, ST-11.2, ST-11.3, ST-11.4, ST-11.5, ST-11.6, ST-11.7, ST-11.8, ST-11.9, ST-11.10, ST-11.11, ST-11.12, ST-11.13, ST-11.14, ST-11.15, ST-11.16, ST-11.17, ST-11.18, ST-11.19, ST-11.20, ST-11.21, ST-11.22
  - Rows that bear on it
    - In [notifications-3.md](notifications-3.md): SET-01
    - In [settings-appearance-15.md](settings-appearance-15.md): SP-AP-34, SP-AP-35, SP-AP-36, SP-AP-51, SP-AP-52, SP-AP-58, SP-AP-59, SP-AP-60, SP-AP-61, SP-AP-62
    - In [composer-commands-drafts-6.md](composer-commands-drafts-6.md): SP-AP-57, SP-AP-169
    - In [composer-send-2.md](composer-send-2.md): SP-AP-63
    - In [settings-appearance-16.md](settings-appearance-16.md): SP-GE-12, SP-AP-190, SP-AP-37, SP-AP-43, SP-AP-44, SP-AP-45, SP-AP-46, SP-AP-47, SP-AP-49, SP-Q104, SP-AP-171, SP-AP-193, SP-AP-188, SP-AP-170, SP-AP-234, AS-3313, AS-405, AS-3317
    - In [git-branches-commit-10.md](git-branches-commit-10.md): SP-AP-38
    - In [projects-add-18.md](projects-add-18.md): SP-AP-39
    - In [git-guards-3.md](git-guards-3.md): SP-AP-40
    - In [git-guards-2.md](git-guards-2.md): SP-AP-41
    - In [git-workspace-worktrees-8.md](git-workspace-worktrees-8.md): SP-AP-42
    - In [plan-mode-3.md](plan-mode-3.md): SP-AP-48
    - In [models-list-meter-5.md](models-list-meter-5.md): SP-AP-50, SP-AP-195
    - In [settings-appearance-4.md](settings-appearance-4.md): SP-AP-236, SP-AP-182
    - In [settings-appearance-3.md](settings-appearance-3.md): SP-Q106
    - In [settings-appearance-14.md](settings-appearance-14.md): SP-FR-62, AS-3306
    - In [harness-setup-accounts-22.md](harness-setup-accounts-22.md): SP-D13
    - In [diffs-files-6.md](diffs-files-6.md): SP-FR-110, SP-FR-112, SP-FR-132, SP-FR-116, SP-FR-117, SP-FR-144
    - In [diffs-files-7.md](diffs-files-7.md): SP-FR-146, SP-GE-58, SP-FR-251
    - In [mcp-project-skills-4.md](mcp-project-skills-4.md): SP-FR-172
    - In [settings-appearance-5.md](settings-appearance-5.md): SP-GE-42, AS-3213, RD-2107
    - In [composer-input-mentions-2.md](composer-input-mentions-2.md): SP-FR-109
    - In [projects-add-19.md](projects-add-19.md): AS-3236
    - In [mcp-settings-agent-8.md](mcp-settings-agent-8.md): SP-FR-207
    - In [projects-settings-5.md](projects-settings-5.md): SP-FR-263
    - In [deletion-desktop.md](deletion-desktop.md): MA-328
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Interface options

These options are about the contrast, the glass surfaces, the HTML previews and the smoothing of text.

<!-- decisions:features ST-26 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **ST-26** (feature, In, chat only, proof: scenario) Interface options (N) (S) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: Contrast, glass opacity, chat width, HTML preview width, effort as a name or as bars, Dev / Nightly identification, word wrap, font smoothing (macOS), time format.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/settings/AppearanceSettingsPanel.tsx`
    - `.repos/t3code/apps/web/src/components/settings/TypographySettings.tsx`
    - `.repos/t3code/apps/web/src/appearanceContrast.ts`
    - `.repos/t3code/apps/web/src/appearanceFonts.ts`
    - `.repos/t3code/apps/web/src/appInit.tsx`
    - `.repos/t3code/apps/web/src/index.css`
    - `.repos/t3code/apps/web/src/components/chat/ChatCanvas.tsx`
    - `.repos/t3code/apps/web/src/components/chat/chatCanvasLayout.ts`
    - `.repos/t3code/apps/web/src/components/chat/TimelineAssistantRows.tsx`
    - `.repos/t3code/packages/contracts/src/settings.ts`
  - Acceptance lines
    - In [settings-appearance-16.md](settings-appearance-16.md): ST-26.1, ST-26.2, ST-26.3, ST-26.4, ST-26.5, ST-26.6, ST-26.7, ST-26.8, ST-26.9, ST-26.10, ST-26.11, ST-26.12, ST-26.13, ST-26.14, ST-26.15, ST-26.16, ST-26.17, ST-26.18, ST-26.19, ST-26.20, ST-26.21, ST-26.22, ST-26.23, ST-26.24, ST-26.25, ST-26.26, ST-26.27, ST-26.28, ST-26.29, ST-26.30, ST-26.31, ST-26.32, ST-26.33, ST-26.34
    - In [settings-appearance-17.md](settings-appearance-17.md): ST-26.35, ST-26.36
  - Rows that bear on it
    - In [notifications-3.md](notifications-3.md): SET-01
    - In [settings-appearance-17.md](settings-appearance-17.md): SP-AP-25, SP-AP-26, SP-AP-27, SP-AP-28, SP-AP-29, SP-AP-30, SP-AP-31, SP-AP-155, SP-AP-231, AS-3312
    - In [out-of-scope-groups-3.md](out-of-scope-groups-3.md): SP-AP-33
    - In [harness-setup-accounts-22.md](harness-setup-accounts-22.md): SP-D13
    - In [settings-appearance-16.md](settings-appearance-16.md): SP-AP-188, SP-AP-170, SP-AP-193
    - In [composer-commands-drafts-6.md](composer-commands-drafts-6.md): SP-AP-169, SP-AP-180
    - In [settings-appearance-14.md](settings-appearance-14.md): AS-3306, SP-AP-153
    - In [models-list-meter-5.md](models-list-meter-5.md): SP-AP-195
    - In [diffs-files-6.md](diffs-files-6.md): SP-FR-110, SP-FR-112, SP-FR-132, SP-FR-116, SP-FR-117
    - In [diffs-files-7.md](diffs-files-7.md): SP-GE-45, SP-FR-146, SP-FR-251, SP-GE-58
    - In [mcp-project-skills-4.md](mcp-project-skills-4.md): SP-FR-172
    - In [settings-appearance-5.md](settings-appearance-5.md): SP-GE-42, AS-3213, RD-2107
    - In [composer-input-mentions-2.md](composer-input-mentions-2.md): SP-FR-109
    - In [mcp-settings-agent-8.md](mcp-settings-agent-8.md): SP-FR-207
    - In [projects-settings-5.md](projects-settings-5.md): SP-FR-263
    - In [deletion-desktop.md](deletion-desktop.md): MA-328
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Chat options

This option of the page Chat is about Subagents and side chats.

<!-- decisions:features ST-12 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **ST-12** (feature, In, chat only, proof: scenario) Chat options (S) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: Tool calls in chat, rich text, follow-up behaviour, send shortcut, where subagents open.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/subagents.md`
    - `.repos/t3code/apps/web/src/components/settings/SettingsPanels.tsx`
    - `.repos/t3code/apps/web/src/hooks/useSideThreadTrigger.ts`
    - `.repos/t3code/apps/web/src/lib/sideChatPane.ts`
    - `.repos/t3code/packages/client-runtime/src/sideThread.ts`
  - Acceptance lines
    - In [settings-appearance-17.md](settings-appearance-17.md): ST-12.1, ST-12.2, ST-12.3, ST-12.4, ST-12.5, ST-12.6, ST-12.7, ST-12.8, ST-12.9, ST-12.10, ST-12.11, ST-12.12, ST-12.13, ST-12.14, ST-12.15, ST-12.16, ST-12.17, ST-12.18, ST-12.19, ST-12.20
  - Rows that bear on it
    - In [notifications-3.md](notifications-3.md): SET-01
    - In [settings-appearance-17.md](settings-appearance-17.md): SP-CH-9, SP-CH-10, SP-CH-11, SP-CH-18, SP-FR-94, SP-CH-19, RD-2109
    - In [composer-send-4.md](composer-send-4.md): SP-CH-22
    - In [approvals-questions-6.md](approvals-questions-6.md): SP-CH-14
    - In [composer-input-mentions-2.md](composer-input-mentions-2.md): SP-CH-20, SP-CH-1, SP-FR-109
    - In [projects-settings-4.md](projects-settings-4.md): SP-Q4
    - In [diffs-files-6.md](diffs-files-6.md): SP-FR-69, SP-FR-110, SP-FR-116, SP-FR-117, SP-FR-132, SP-FR-112, SP-FR-144
    - In [mcp-project-skills-9.md](mcp-project-skills-9.md): SP-CH-4
    - In [diffs-files-7.md](diffs-files-7.md): SP-GE-45, SP-FR-146, SP-GE-58, SP-FR-251
    - In [mcp-project-skills-4.md](mcp-project-skills-4.md): SP-FR-172
    - In [settings-appearance-5.md](settings-appearance-5.md): SP-GE-42, AS-3213
    - In [mcp-settings-agent-8.md](mcp-settings-agent-8.md): SP-FR-207
    - In [projects-settings-5.md](projects-settings-5.md): SP-FR-263
    - In [deletion-desktop.md](deletion-desktop.md): MA-328
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Response streaming

This option of the page Threads is about the moment at which the text of a reply shows.

<!-- decisions:features ST-28 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **ST-28** (feature, In, chat only, proof: scenario) Response streaming mode (N) (S) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: A setting selects "Show finished paragraphs" (default) or "Wait for the full response". A project can override it.
  - Files of t3code to read before the build
    - `.repos/t3code/packages/contracts/src/settings.ts`
    - `.repos/t3code/apps/web/src/components/settings/SettingsPanels.tsx`
    - `.repos/t3code/apps/server/src/orchestration-v2/RunExecutionService.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/assistantStreaming.ts`
  - Acceptance lines
    - In [settings-appearance-17.md](settings-appearance-17.md): ST-28.1, ST-28.2, ST-28.3, ST-28.4, ST-28.5, ST-28.6, ST-28.7
    - In [settings-appearance-18.md](settings-appearance-18.md): ST-28.8, ST-28.9, ST-28.10, ST-28.11, ST-28.12, ST-28.13, ST-28.14, ST-28.15, ST-28.16, ST-28.17, ST-28.18, ST-28.19, ST-28.20, ST-28.21, ST-28.22, ST-28.23
  - Rows that bear on it
    - In [search-activity-3.md](search-activity-3.md): SS-53
    - In [settings-appearance-18.md](settings-appearance-18.md): SP-TH-76, SP-TH-77, SP-TH-72, SP-TH-70, SP-TH-90, LP-235, SP-TH-71, SP-TH-103, AS-3318
    - In [settings-appearance-17.md](settings-appearance-17.md): SP-FR-94
    - In [mcp-project-skills-4.md](mcp-project-skills-4.md): SP-FR-111, SP-FR-172
    - In [models-picker-permissions-4.md](models-picker-permissions-4.md): SP-TH-2, SP-TH-128
    - In [diffs-files-6.md](diffs-files-6.md): SP-FR-110, SP-FR-116, SP-FR-117, SP-FR-132, SP-FR-144
    - In [projects-add-21.md](projects-add-21.md): SP-TH-102
    - In [git-guards-5.md](git-guards-5.md): SP-FR-134
    - In [diffs-files-7.md](diffs-files-7.md): SP-FR-146, SP-FR-251
    - In [git-workspace-worktrees-3.md](git-workspace-worktrees-3.md): SP-TH-4, LO-44
    - In [models-picker-permissions-11.md](models-picker-permissions-11.md): SP-TH-5
    - In [models-picker-permissions-5.md](models-picker-permissions-5.md): SP-TH-6
    - In [models-picker-permissions-6.md](models-picker-permissions-6.md): SP-TH-93, AS-210
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Not in this version

<!-- decisions:out-of-scope ST-10, ST-20 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **ST-10** (feature, Later, chat only, proof: none, the answer is Later) Languages · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: The UI has 11 languages: de, en, es, fr, ja, ko, pl, pt-BR, ru, sv, zh. A Language setting selects one.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/i18n/locales.ts`
    - `.repos/t3code/docs/internals/14_i18n.md`
- **ST-20** (feature, Later, chat only, proof: none, the answer is Later) Screen reader options · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: Settings make the app speak turn progress, and put the thread status in the window title. The app also speaks status changes of threads that are not open .
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/activity-log.md`
    - `.repos/t3code/apps/web/src/components/BackgroundThreadAnnouncer.tsx`
<!-- prettier-ignore-end -->
<!-- decisions:end -->
