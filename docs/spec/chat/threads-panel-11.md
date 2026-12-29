# Threads panel: the next sections of the area (part 11)

This file continues [threads-panel.md](threads-panel.md). It holds the next sections of that file.

## Side chat

A person asks a question about a thread and keeps its history clean.

<!-- decisions:features TH-27 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TH-27** (feature, In, chat only, proof: scenario) Side chat (`/side`, `/btw`) · Reason: On Cursor through portable handoff · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: `/side` or `/btw` asks a question with the context of the thread. The main history does not change.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/thread-sidebar.md`
    - `.repos/t3code/apps/web/src/components/chat/useSideChat.ts`
    - `.repos/t3code/apps/web/src/components/chat/SideThreadPane.tsx`
    - `.repos/t3code/apps/web/src/components/chat/useComposerSend.ts`
    - `.repos/t3code/apps/web/src/components/chat/useComposerMenuItems.ts`
    - `.repos/t3code/packages/shared/src/composerTrigger.ts`
    - `.repos/t3code/apps/web/src/components/ChatView.tsx`
    - `.repos/t3code/apps/web/src/components/RightPanelTabs.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ThreadRelationshipsControl.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ThreadActivityBanners.tsx`
    - `.repos/t3code/apps/web/src/hooks/useRightPanelSurfaceClose.ts`
    - `.repos/t3code/packages/client-runtime/src/unconfirmedSideChatFork.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ThreadForkService.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ContextHandoffService.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ProviderTurnStartService.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Orchestrator.ts`
    - `.repos/t3code/apps/web/src/hooks/useSideThreadTrigger.ts`
    - `.repos/t3code/apps/web/src/lib/sideChatPane.ts`
  - Acceptance lines
    - In [threads-panel-7.md](threads-panel-7.md): TH-27.53, TH-27.54, TH-27.1, TH-27.2, TH-27.3, TH-27.4, TH-27.5, TH-27.6, TH-27.7, TH-27.8, TH-27.9, TH-27.10, TH-27.11, TH-27.12, TH-27.13, TH-27.14, TH-27.15, TH-27.16, TH-27.17, TH-27.18, TH-27.19, TH-27.21, TH-27.22, TH-27.23, TH-27.24, TH-27.25
    - In [threads-panel-8.md](threads-panel-8.md): TH-27.26, TH-27.27, TH-27.28, TH-27.29, TH-27.30, TH-27.31, TH-27.32, TH-27.33, TH-27.34, TH-27.35, TH-27.36, TH-27.37, TH-27.38, TH-27.39, TH-27.40, TH-27.41, TH-27.42, TH-27.43, TH-27.44, TH-27.45, TH-27.46, TH-27.47, TH-27.48, TH-27.49, TH-27.50, TH-27.51, TH-27.52
  - Rows that bear on it
    - In [plan-mode-4.md](plan-mode-4.md): CM-30
    - In [share-handoff-4.md](share-handoff-4.md): PH-81, PH-A1, MA-247
    - In [approvals-questions-8.md](approvals-questions-8.md): TO-11
    - In [models-picker-permissions-7.md](models-picker-permissions-7.md): FS-D3
    - In [diffs-files-10.md](diffs-files-10.md): LP-149
    - In [terminal-drawer-3.md](terminal-drawer-3.md): LP-D9
    - In [share-handoff-3.md](share-handoff-3.md): PH-80, PH-02, PH-30
    - In [projects-settings-9.md](projects-settings-9.md): CD-01, LP-90
    - In [search-activity-6.md](search-activity-6.md): PH-A3
    - In [composer-input-mentions-4.md](composer-input-mentions-4.md): PH-A5
    - In [diffs-rewind-toolbar-3.md](diffs-rewind-toolbar-3.md): PH-10
    - In [threads-lifecycle-2.md](threads-lifecycle-2.md): CM-21
    - In [subagents-3.md](subagents-3.md): CM-31, LP-207
    - In [composer-commands-drafts-2.md](composer-commands-drafts-2.md): LP-289, AS-313
    - In [git-branches-commit-9.md](git-branches-commit-9.md): LP-293
    - In [settings-appearance-16.md](settings-appearance-16.md): SP-AP-47
    - In [settings-appearance-17.md](settings-appearance-17.md): SP-CH-10, SP-CH-11
    - In [approvals-questions-6.md](approvals-questions-6.md): SP-CH-14
    - In [diffs-files-3.md](diffs-files-3.md): MA-616
    - In [pull-requests-link-7.md](pull-requests-link-7.md): MA-620
    - In [diffs-rewind-toolbar-4.md](diffs-rewind-toolbar-4.md): MA-246, PH-61
    - In [threads-panel-8.md](threads-panel-8.md): MA-402, HT-716
    - In [harness-test-cases-2.md](harness-test-cases-2.md): HC-16
    - In [threads-lifecycle-12.md](threads-lifecycle-12.md): SP-GE-23
    - In [search-activity-2.md](search-activity-2.md): SS-40
    - In [settings-frame-10.md](settings-frame-10.md): AS-6402
    - In [diffs-rewind-toolbar-5.md](diffs-rewind-toolbar-5.md): AS-6406
    - In [share-handoff-6.md](share-handoff-6.md): AS-6408
    - In [harness-test-recordings-2.md](harness-test-recordings-2.md): EF-2
    - In [harness-test-cases-4.md](harness-test-cases-4.md): AS-7701
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Ask in a side chat about selected text

A person starts a side chat from words in a reply.

<!-- decisions:features TH-37 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TH-37** (feature, In, chat only, proof: scenario) Ask in a side chat about selected text (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: The person selects text in a reply and clicks "Ask in side chat". A side chat opens with the quote in its composer. Nothing sends.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/chat/AssistantSelectionToolbar.tsx`
    - `.repos/t3code/apps/web/src/lib/assistantTextSelection.ts`
    - `.repos/t3code/apps/web/src/lib/selectionActions.ts`
    - `.repos/t3code/apps/web/src/components/chat/useSideChat.ts`
    - `.repos/t3code/apps/web/src/components/ChatView.tsx`
    - `.repos/t3code/apps/web/src/composer-logic.ts`
  - Acceptance lines
    - In [threads-panel-8.md](threads-panel-8.md): TH-37.1, TH-37.2, TH-37.3, TH-37.4, TH-37.5, TH-37.6, TH-37.7, TH-37.8, TH-37.9
    - In [threads-panel-9.md](threads-panel-9.md): TH-37.10, TH-37.11
  - Rows that bear on it
    - In [share-handoff-4.md](share-handoff-4.md): PH-81
    - In [composer-commands-drafts-5.md](composer-commands-drafts-5.md): LP-239
    - In [projects-settings-9.md](projects-settings-9.md): CD-01
    - In [composer-commands-drafts-4.md](composer-commands-drafts-4.md): LP-290, MA-434
    - In [approvals-questions-8.md](approvals-questions-8.md): TO-11
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Fork from a response

A person continues a conversation from an earlier point in a new thread.

<!-- decisions:features TH-28 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TH-28** (feature, In, chat only, proof: scenario) Fork from a response · Reason: On Cursor through portable handoff · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: A button under a reply starts a new thread from that point. Changed: Confirmed for Cursor SDK: "Cursor Agent SDK does not expose native agent forks" (`pkg/provider-cursor/src/server/adapter.ts`).
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/chat/TimelineAssistantRows.tsx`
    - `.repos/t3code/apps/web/src/components/chat/useTimelineRewind.ts`
    - `.repos/t3code/packages/client-runtime/src/state/threadWorkflows.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ThreadForkService.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Orchestrator.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/CommandPolicy.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ContextHandoffService.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ProviderTurnStartService.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Adapters/ClaudeAdapterV2.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Adapters/CodexAdapterV2.ts`
    - `.repos/t3code/docs/user/portable-handoffs.md`
    - `.repos/t3code/apps/web/src/components/ChatView.tsx`
  - Acceptance lines
    - In [threads-panel-9.md](threads-panel-9.md): TH-28.24, TH-28.25, TH-28.26, TH-28.1, TH-28.2, TH-28.3, TH-28.4, TH-28.5, TH-28.6, TH-28.7, TH-28.8, TH-28.9, TH-28.10, TH-28.11, TH-28.13, TH-28.14, TH-28.15, TH-28.16, TH-28.17, TH-28.18, TH-28.19, TH-28.20, TH-28.21, TH-28.22, TH-28.23
  - Rows that bear on it
    - In [plan-mode-4.md](plan-mode-4.md): CM-30, AS-5301
    - In [share-handoff-3.md](share-handoff-3.md): PH-80, PH-02
    - In [search-activity-6.md](search-activity-6.md): PH-A3
    - In [approvals-questions-8.md](approvals-questions-8.md): TO-11
    - In [models-picker-permissions-7.md](models-picker-permissions-7.md): FS-D3
    - In [composer-send-5.md](composer-send-5.md): LP-236
    - In [projects-settings-9.md](projects-settings-9.md): CD-01, SS-03
    - In [share-handoff-4.md](share-handoff-4.md): PH-A1
    - In [diffs-rewind-toolbar-3.md](diffs-rewind-toolbar-3.md): PH-10, MA-404, HT-717
    - In [threads-panel-9.md](threads-panel-9.md): CM-08, LP-39, SS-02, MA-403, MA-431, MA-442, HT-702
    - In [threads-panel-4.md](threads-panel-4.md): CM-13
    - In [threads-lifecycle-2.md](threads-lifecycle-2.md): CM-21
    - In [subagents-3.md](subagents-3.md): CM-31, LP-207, AS-5302, AS-5704
    - In [diffs-files-12.md](diffs-files-12.md): GC-34
    - In [search-activity-5.md](search-activity-5.md): SS-34
    - In [search-activity-2.md](search-activity-2.md): SS-40
    - In [search-activity-3.md](search-activity-3.md): SS-51
    - In [composer-commands-drafts-5.md](composer-commands-drafts-5.md): LP-205
    - In [diffs-rewind-toolbar-4.md](diffs-rewind-toolbar-4.md): MA-246, PH-61
    - In [threads-panel-8.md](threads-panel-8.md): MA-402
    - In [git-branches-commit-8.md](git-branches-commit-8.md): MA-601
    - In [harness-test-cases-2.md](harness-test-cases-2.md): HC-16
    - In [share-handoff-5.md](share-handoff-5.md): HT-703
    - In [mcp-project-skills-8.md](mcp-project-skills-8.md): LP-294
    - In [harness-test-recordings-2.md](harness-test-recordings-2.md): EF-2
    - In [diffs-rewind-toolbar-5.md](diffs-rewind-toolbar-5.md): AS-6406
    - In [share-handoff-6.md](share-handoff-6.md): AS-6408
    - In [harness-test-cases-4.md](harness-test-cases-4.md): AS-7701
    - In [harness-test-recordings.md](harness-test-recordings.md): TS-05, MA-101
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Thread navigation shortcuts

A person moves through the list of threads, and back and forward, with the keyboard.

<!-- decisions:features TH-29 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TH-29** (feature, In, chat only, proof: scenario) Thread navigation shortcuts · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: Next and previous thread, `mod+1` to `mod+9`, back and forward.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/Sidebar.tsx`
    - `.repos/t3code/apps/web/src/components/Sidebar.logic.ts`
    - `.repos/t3code/apps/web/src/keybindings.ts`
    - `.repos/t3code/packages/shared/src/keybindings.ts`
    - `.repos/t3code/apps/web/src/shortcutModifierState.ts`
    - `.repos/t3code/apps/web/src/navigationHistory.ts`
    - `.repos/t3code/apps/web/src/components/AppSidebarLayout.tsx`
    - `.repos/t3code/apps/web/src/components/HistorySwipeNavigation.tsx`
    - `.repos/t3code/apps/web/src/components/sidebar/SidebarChrome.tsx`
    - `.repos/t3code/apps/desktop/src/window/DesktopWindow.ts`
  - Acceptance lines
    - In [threads-panel-9.md](threads-panel-9.md): TH-29.18, TH-29.19, TH-29.20, TH-29.21, TH-29.22, TH-29.23, TH-29.24, TH-29.1, TH-29.2
    - In [threads-panel-10.md](threads-panel-10.md): TH-29.3, TH-29.4, TH-29.5, TH-29.6, TH-29.7, TH-29.8, TH-29.9, TH-29.10, TH-29.11, TH-29.12, TH-29.13, TH-29.14, TH-29.15, TH-29.16, TH-29.17
  - Rows that bear on it
    - In [settings-keybindings-app-11.md](settings-keybindings-app-11.md): SP-KB-311
    - In [threads-panel-10.md](threads-panel-10.md): LP-8, RD-639, KB-5, KB-19, KB-20, KB-21, KB-22, KB-23, KB-24, KB-25, KB-26, KB-27
    - In [settings-frame-17.md](settings-frame-17.md): WR-Q11, SET-11
    - In [settings-keybindings-app-12.md](settings-keybindings-app-12.md): KB-4, KB-28, KB-30, KB-64, KB-66, AS-3405
    - In [composer-send-5.md](composer-send-5.md): SP-KB-224
    - In [terminal-actions-4.md](terminal-actions-4.md): AS-314
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The conversation model: the rows of no feature

These rows are a direction, terms and removals. They bear on no feature.

<!-- decisions:rows CM-06, CM-50, CM-51, CM-52, CM-A3 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **CM-06** (decision, AFK, proof: scenario) A person opens the thread of a Run from the Run: the row of a Run in the left sidebar is its thread. With no filter on, the list in the left sidebar has the thread of each Run that has a thread (WR-D8). The filters Chats, Runs and "Needs you" find them. A person does not have to take part in the thread of a Run before the sidebar shows it. · Reason: The maintainer: "leave this for the UI prototyping". Change (2026-12-18): WR-D2: a list that holds the Runs cannot hide a Run until a person takes part. · Sources: [1](https://github.com/audio-dog/cogwork/issues/1525#issuecomment-7607521082) [2](https://github.com/audio-dog/cogwork/issues/1755#issuecomment-7850258144) [3](https://github.com/audio-dog/cogwork/issues/1755#issuecomment-7851161102) [4](https://github.com/audio-dog/cogwork/issues/1525#issuecomment-7851161689)
- **CM-50** (decision, shared, proof: document) **The package word "operation" is not a Cogwork term.** "Workflow Run" is no longer a separate term. · Reason: One word, two meanings. · Sources: [1](https://github.com/audio-dog/cogwork/issues/1525#issuecomment-7607521082) [2](https://github.com/audio-dog/cogwork/issues/1528#issuecomment-7746790474)
- **CM-51** (decision, AFK, proof: none, removed with ADR 0057) The Approval and the Question of a Workflow went with ADR 0057, and they get no new name. · Reason: The disposition: defer what is not yet defined. HI-07. · Sources: [1](https://github.com/audio-dog/cogwork/issues/1525#issuecomment-7607521082) [2](https://github.com/audio-dog/cogwork/issues/1528#issuecomment-7746790474) [3](https://github.com/audio-dog/cogwork/issues/1525#issuecomment-7746839688)
- **CM-52** (decision, shared, proof: none, removed by SS-59) **Run activity** gets no new name; it goes (SS-59). The **Activity tab** and the **Activity session** go. · Reason: "Activity" now means _working_, _waiting for a person_ or _idle_ (HI-07). Change (2026-12-14): **Name the kind.** The layout prototype has no Activity tab. · Sources: [1](https://github.com/audio-dog/cogwork/issues/1525#issuecomment-7607521082) [2](https://github.com/audio-dog/cogwork/issues/1529#issuecomment-7717615793) [3](https://github.com/audio-dog/cogwork/issues/1525#issuecomment-7717636448)
- **CM-A3** (inference, AFK, proof: none, replaced by WR-D8) Replaced by WR-D8. · Sources: [1](https://github.com/audio-dog/cogwork/issues/1525#issuecomment-7607521082) [2](https://github.com/audio-dog/cogwork/issues/1536#issuecomment-7816062907) [3](https://github.com/audio-dog/cogwork/issues/1535#issuecomment-7816077395) [4](https://github.com/audio-dog/cogwork/issues/1755#issuecomment-7850258144) [5](https://github.com/audio-dog/cogwork/issues/1755#issuecomment-7851161102) [6](https://github.com/audio-dog/cogwork/issues/1525#issuecomment-7851161689)
<!-- prettier-ignore-end -->
<!-- decisions:end -->
