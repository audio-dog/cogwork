# A new session, the usage limit, the status line and the queue of the agent

This area holds five features of a turn and of its Session: a new Session in the same thread, the
recovery at a usage limit, the status line, the restart of the agent session, and the queue Tool of
the agent. The queue of the person, the Stop and the Resume are in the other areas of the turns.
A usage limit also has parts in the areas of the Usage page and of the timeline lines.

## New session in the same thread

A person who changes the subject gives the agent an empty context with `/clear` and keeps the thread.

<!-- decisions:features TC-13 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TC-13** (feature, In, chat only, proof: scenario) New session in the same thread (`/clear`) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: `/clear` starts a new provider session. Earlier messages stay above a "New session" line.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/composer.md`
    - `.repos/t3code/apps/web/src/components/chat/ComposerFreshSession.tsx`
    - `.repos/t3code/apps/web/src/components/chat/freshSessionArms.ts`
    - `.repos/t3code/apps/web/src/components/chat/useComposerMenuItems.ts`
    - `.repos/t3code/apps/web/src/components/chat/useComposerSend.ts`
    - `.repos/t3code/apps/web/src/components/ChatView.tsx`
    - `.repos/t3code/apps/web/src/components/ChatView.logic.ts`
    - `.repos/t3code/apps/web/src/components/chat/TimelineUserMessageRow.tsx`
    - `.repos/t3code/apps/web/src/components/chat/V2LifecycleRow.tsx`
    - `.repos/t3code/packages/shared/src/composerTrigger.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/contextBoundary.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Orchestrator.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ProviderTurnStartService.ts`
    - `.repos/t3code/apps/web/src/components/chat/ComposerHeldSendBanner.tsx`
    - `.repos/t3code/apps/web/src/components/chat/preparingComposerImages.ts`
  - Acceptance lines
    - In [turns-session-status-2.md](turns-session-status-2.md): TC-13.1, TC-13.2, TC-13.3, TC-13.4, TC-13.5, TC-13.6, TC-13.7, TC-13.8, TC-13.9, TC-13.10, TC-13.11, TC-13.12, TC-13.13, TC-13.14, TC-13.15, TC-13.16, TC-13.17, TC-13.18, TC-13.19, TC-13.20, TC-13.21, TC-13.22, TC-13.23, TC-13.24, TC-13.25, TC-13.26, TC-13.27
  - Rows that bear on it
    - In [composer-commands-drafts-2.md](composer-commands-drafts-2.md): HI-55, PO-04, LP-270, HI-01, HI-A1, LP-289, AS-6002, AS-4201
    - In [models-picker-permissions-7.md](models-picker-permissions-7.md): CM-05, PH-12, PO-33, PH-60
    - In [diffs-rewind-toolbar-4.md](diffs-rewind-toolbar-4.md): CM-22, PH-11, PH-70
    - In [turns-session-status-2.md](turns-session-status-2.md): SL-15
    - In [threads-sidebar-tools-5.md](threads-sidebar-tools-5.md): LP-D4
    - In [approvals-questions-9.md](approvals-questions-9.md): LP-266, LP-267, AS-4106
    - In [diffs-rewind-toolbar-3.md](diffs-rewind-toolbar-3.md): PH-10
    - In [search-activity-6.md](search-activity-6.md): PH-A3
    - In [threads-lifecycle-9.md](threads-lifecycle-9.md): WM-60
    - In [turns-send-queue-7.md](turns-send-queue-7.md): AS-6001
    - In [turns-send-queue-4.md](turns-send-queue-4.md): RD-402
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Recovery at a usage limit

A turn that stops at a usage limit is not lost. A person selects how the thread continues.

<!-- decisions:features TC-14 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TC-14** (feature, In, chat only, proof: scenario) Recovery at a usage limit · Reason: Also "Continue on (fallback model)" (+) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: When the provider is at its limit, the thread shows Resume, Resume at reset, and Snooze until reset. Settings can make these automatic.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/thread-sidebar.md`
    - `.repos/t3code/apps/web/src/components/chat/UsageLimitRecoveryBanner.tsx`
    - `.repos/t3code/apps/web/src/components/ChatView.tsx`
    - `.repos/t3code/apps/web/src/components/settings/SettingsPanels.tsx`
    - `.repos/t3code/apps/web/src/timestampFormat.ts`
    - `.repos/t3code/packages/client-runtime/src/state/threadExecution.ts`
    - `.repos/t3code/packages/shared/src/orchestrationV2ThreadError.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/UsageLimitRecoveryWorker.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ProjectionStore.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Orchestrator.ts`
  - Acceptance lines
    - In [turns-session-status-2.md](turns-session-status-2.md): TC-14.1, TC-14.2, TC-14.3, TC-14.4, TC-14.5, TC-14.6, TC-14.7, TC-14.8, TC-14.9, TC-14.10, TC-14.11, TC-14.12, TC-14.13, TC-14.14, TC-14.15, TC-14.16, TC-14.17, TC-14.18, TC-14.19, TC-14.20, TC-14.21, TC-14.22, TC-14.23, TC-14.24, TC-14.25, TC-14.26, TC-14.27, TC-14.28, TC-14.29, TC-14.30, TC-14.31, TC-14.32, TC-14.33, TC-14.34, TC-14.35, TC-14.36
    - In [turns-session-status-3.md](turns-session-status-3.md): TC-14.37, TC-14.38, TC-14.39, TC-14.40, TC-14.41, TC-14.42, TC-14.43, TC-14.44, TC-14.45, TC-14.46, TC-14.47, TC-14.48, TC-14.49, TC-14.50, TC-14.51, TC-14.52, TC-14.53, TC-14.54
  - Rows that bear on it
    - In [timeline-lines-5.md](timeline-lines-5.md): HA-19, MA-312, MA-1301, HE-11, AS-5906
    - In [turns-session-status-3.md](turns-session-status-3.md): HA-24, SP-TH-30, SP-TH-31, HT-1009, HT-1307, HT-1308, HT-1313, MA-332, AS-6004, HM-28, ET-18, MA-226, SP-HA-91
    - In [projects-settings-11.md](projects-settings-11.md): HA-25, HA-30, FS-D4, LP-268, HA-26, HA-31
    - In [notifications-4.md](notifications-4.md): HA-27, HA-28, SL-31, HA-32
    - In [git-branches-commit-3.md](git-branches-commit-3.md): NW-06
    - In [threads-lifecycle-8.md](threads-lifecycle-8.md): SP-TH-32
    - In [threads-lifecycle-9.md](threads-lifecycle-9.md): SP-TH-33, SP-TH-86, HA-A2
    - In [harness-setup-accounts-5.md](harness-setup-accounts-5.md): HA-20
    - In [composer-send-4.md](composer-send-4.md): PH-04
    - In [models-picker-permissions-7.md](models-picker-permissions-7.md): PH-60, AS-3906
    - In [diffs-rewind-toolbar-4.md](diffs-rewind-toolbar-4.md): PH-61
    - In [threads-panel-4.md](threads-panel-4.md): HT-1008
    - In [git-workspace-worktrees-3.md](git-workspace-worktrees-3.md): SP-TH-4, LO-44
    - In [verification-proof-6.md](verification-proof-6.md): LJ-09
    - In [verification-proof-8.md](verification-proof-8.md): MA-112, MA-113
    - In [projects-settings-13.md](projects-settings-13.md): SP-TH-3
    - In [projects-settings-12.md](projects-settings-12.md): SP-TH-25, SP-Q203, SP-TH-107, AS-3810, AS-6803
    - In [harness-setup-accounts-16.md](harness-setup-accounts-16.md): HA-10
    - In [harness-setup-accounts-3.md](harness-setup-accounts-3.md): HA-13, HA-18
    - In [projects-settings-6.md](projects-settings-6.md): HA-22
    - In [diffs-rewind-toolbar-2.md](diffs-rewind-toolbar-2.md): PH-01
    - In [composer-commands-drafts-2.md](composer-commands-drafts-2.md): PO-04, HI-01
    - In [approvals-questions-9.md](approvals-questions-9.md): LP-266, LP-267
    - In [composer-send-2.md](composer-send-2.md): MA-623
    - In [harness-setup-accounts-7.md](harness-setup-accounts-7.md): MA-228, MA-227
    - In [models-picker-permissions-6.md](models-picker-permissions-6.md): AS-210
    - In [harness-test-cases-4.md](harness-test-cases-4.md): AS-7705
    - In [harness-test-cases-3.md](harness-test-cases-3.md): HC-33
    - In [harness-setup-accounts-14.md](harness-setup-accounts-14.md): SP-HA-324, MA-610
    - In [harness-test-recordings-2.md](harness-test-recordings-2.md): MA-421, MA-422
    - In [timeline-lines-2.md](timeline-lines-2.md): AS-5707
    - In [harness-test-recordings.md](harness-test-recordings.md): MA-101
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Status line and elapsed time

A person who waits for the agent sees what it does, and for how long.

<!-- decisions:features TC-15 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TC-15** (feature, In, chat only, proof: scenario) Status line and elapsed time · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: A line shows what the agent does now and the elapsed time.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/chat/ThreadNow.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ThreadActivityBanners.tsx`
    - `.repos/t3code/apps/web/src/components/chat/TimelineWorkGroupRows.tsx`
    - `.repos/t3code/apps/web/src/components/chat/TimelineWorkGroupRows.logic.ts`
    - `.repos/t3code/apps/web/src/components/chat/MessagesTimeline.logic.ts`
    - `.repos/t3code/apps/web/src/components/ChatView.tsx`
    - `.repos/t3code/apps/web/src/lib/tickTextContent.ts`
    - `.repos/t3code/packages/shared/src/orchestrationTimingCopy.ts`
  - Acceptance lines
    - In [turns-session-status-3.md](turns-session-status-3.md): TC-15.1, TC-15.2, TC-15.3, TC-15.4, TC-15.5
    - In [turns-session-status-4.md](turns-session-status-4.md): TC-15.6, TC-15.7, TC-15.8, TC-15.9, TC-15.10, TC-15.11, TC-15.12, TC-15.13, TC-15.14, TC-15.15
  - Rows that bear on it
    - In [search-activity-9.md](search-activity-9.md): LP-208, LP-224
    - In [search-activity-8.md](search-activity-8.md): LP-210
    - In [turns-send-queue-11.md](turns-send-queue-11.md): LP-272
    - In [diffs-rewind-toolbar-5.md](diffs-rewind-toolbar-5.md): LP-273
    - In [subagents-8.md](subagents-8.md): LP-274
    - In [turns-session-status-4.md](turns-session-status-4.md): LP-275
    - In [harness-test-recordings-6.md](harness-test-recordings-6.md): MA-435
    - In [timeline-replies-2.md](timeline-replies-2.md): MA-630
    - In [approvals-questions-11.md](approvals-questions-11.md): MA-1004
    - In [harness-test-recordings-5.md](harness-test-recordings-5.md): ES-4, ES-10
    - In [git-workspace-worktrees-10.md](git-workspace-worktrees-10.md): SP-PR-106
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Restart the agent session

A person uses the command after a change of the Skills, the plugins or the MCP servers, so that the agent gets them.

<!-- decisions:features TC-16 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TC-16** (feature, In, chat only, proof: scenario) Restart the agent session · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: A palette command starts the provider session again, so new Skills and MCP servers load.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/composer.md`
    - `.repos/t3code/apps/web/src/components/CommandPalette.tsx`
    - `.repos/t3code/packages/client-runtime/src/operations/commands.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Orchestrator.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ProviderSessionManager.ts`
  - Acceptance lines
    - In [turns-session-status-4.md](turns-session-status-4.md): TC-16.1, TC-16.2, TC-16.3, TC-16.4, TC-16.5, TC-16.6, TC-16.7, TC-16.8, TC-16.9, TC-16.10, TC-16.11, TC-16.12, TC-16.13, TC-16.14
  - Rows that bear on it
    - In [composer-commands-drafts-2.md](composer-commands-drafts-2.md): HI-55, PO-04, AS-6002
    - In [models-picker-permissions-7.md](models-picker-permissions-7.md): PO-33
    - In [turns-session-status-2.md](turns-session-status-2.md): SL-15
    - In [out-of-scope-groups-2.md](out-of-scope-groups-2.md): HI-06
    - In [approvals-questions-2.md](approvals-questions-2.md): HI-42
    - In [timeline-lines-2.md](timeline-lines-2.md): HI-53
    - In [mcp-project-skills-4.md](mcp-project-skills-4.md): PO-A3
    - In [approvals-questions-4.md](approvals-questions-4.md): PO-01
    - In [mcp-project-skills-5.md](mcp-project-skills-5.md): TO-24
    - In [requests-other-4.md](requests-other-4.md): PO-41
    - In [harness-test-cases.md](harness-test-cases.md): HT-604
    - In [harness-test-cases-4.md](harness-test-cases-4.md): AS-7706
    - In [turns-session-status-4.md](turns-session-status-4.md): HT-701
    - In [harness-test-cases-2.md](harness-test-cases-2.md): HC-15
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The agent manages the queue

The agent works on the queued messages of a thread with the Cogwork Tool `thread-queue`.

<!-- decisions:features TC-17 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TC-17** (feature, In, chat only, proof: scenario) The agent manages the queue (N) (T) · Reason: `t3_queue` · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: An agent lists, edits, cancels, reorders, and promotes queued messages with the `t3_queue` tool. `mod+Enter` in an idle thread sends, then opens the next thread.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/server/src/mcp/toolkits/thread/tools.ts`
    - `.repos/t3code/apps/server/src/mcp/toolkits/thread/handlers.ts`
    - `.repos/t3code/apps/server/src/mcp/McpToolAccess.ts`
    - `.repos/t3code/apps/server/src/mcp/threadAccess.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/QueuedRunOrder.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ThreadMessageIntake.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Orchestrator.ts`
  - Acceptance lines
    - In [turns-session-status-4.md](turns-session-status-4.md): TC-17.1, TC-17.2, TC-17.3, TC-17.4, TC-17.5, TC-17.6, TC-17.7, TC-17.8, TC-17.9, TC-17.10, TC-17.11, TC-17.12, TC-17.13, TC-17.14, TC-17.15, TC-17.16, TC-17.17, TC-17.18
  - Rows that bear on it
    - In [turns-send-queue-6.md](turns-send-queue-6.md): HI-24, SL-09, HI-23, HI-A8
    - In [approvals-questions-8.md](approvals-questions-8.md): TO-11
    - In [git-branches-commit-8.md](git-branches-commit-8.md): FS-R2
    - In [composer-input-mentions-4.md](composer-input-mentions-4.md): TO-10
    - In [issues-6.md](issues-6.md): TO-22, TO-23, TO-30
    - In [approvals-questions-12.md](approvals-questions-12.md): TO-40
    - In [mcp-project-skills-5.md](mcp-project-skills-5.md): AM-03
    - In [composer-commands-drafts-2.md](composer-commands-drafts-2.md): HI-01
    - In [approvals-questions-3.md](approvals-questions-3.md): HI-02
    - In [pull-requests-link-8.md](pull-requests-link-8.md): HI-26
    - In [composer-send-4.md](composer-send-4.md): LP-229, LP-283
    - In [search-activity-2.md](search-activity-2.md): SS-43
    - In [composer-commands-drafts-5.md](composer-commands-drafts-5.md): CM-11
    - In [turns-session-status-4.md](turns-session-status-4.md): AS-6005, AS-6006
<!-- prettier-ignore-end -->
<!-- decisions:end -->
