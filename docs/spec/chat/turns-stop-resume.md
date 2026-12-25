# The end of a turn that did not go well, and how it continues

This area is about a turn that stops before its end, and about the way back to work. A person can end an
agent that does not react, and can continue a turn that stopped. Cogwork continues a turn by itself after
a restart, and it lets a person try again when no working folder could be made. The area also has two
commands that work on the full conversation: a goal that lasts for more than one turn, and a compaction
that makes the context smaller.

The words are those of the glossaries. A **Session** is the conversation of one Harness in a thread. The
process of a Harness can end and start again, and the Session stays. **Background work** is work that an
agent starts in a turn and that continues after the turn.

## Force stop

An agent can hang and give no answer to a Stop. This feature gives the person a way out of that state.

<!-- decisions:features TC-07 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TC-07** (feature, In, chat only, proof: scenario) Force stop · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: When a thread does not react to Stop, a second action ends it.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/chat/useForceStopThread.ts`
    - `.repos/t3code/apps/web/src/components/chat/ThreadActivityBanners.tsx`
    - `.repos/t3code/apps/web/src/components/chat/useThreadLifecycle.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ComposerPrimaryActions.tsx`
    - `.repos/t3code/packages/client-runtime/src/state/threadExecution.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ProviderTurnControlService.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/EffectWorker.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ThreadManagementService.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Orchestrator.ts`
  - Acceptance lines
    - In [turns-stop-resume-2.md](turns-stop-resume-2.md): TC-07.1, TC-07.2, TC-07.3, TC-07.4, TC-07.5, TC-07.6, TC-07.7, TC-07.8, TC-07.9, TC-07.10, TC-07.11
  - Rows that bear on it
    - In [turns-stop-resume-2.md](turns-stop-resume-2.md): HI-31, HI-A6, PO-34
    - In [models-picker-permissions-7.md](models-picker-permissions-7.md): PO-33
    - In [turns-send-queue-11.md](turns-send-queue-11.md): LP-272, SL-12
    - In [approvals-questions-3.md](approvals-questions-3.md): HI-02
    - In [composer-send-3.md](composer-send-3.md): LP-281
    - In [timeline-replies-2.md](timeline-replies-2.md): LP-218
    - In [threads-panel-3.md](threads-panel-3.md): LP-65
    - In [threads-panel-4.md](threads-panel-4.md): CM-03
    - In [requests-other-4.md](requests-other-4.md): PO-40, PO-41
    - In [search-activity-4.md](search-activity-4.md): MA-740
    - In [harness-test-cases.md](harness-test-cases.md): HT-604, HT-606
    - In [harness-test-cases-4.md](harness-test-cases-4.md): AS-7706
    - In [harness-test-recordings-3.md](harness-test-recordings-3.md): CP-04, CP-07
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Resume

A person who stopped a turn, or whose turn failed, often wants the same work to continue. This feature
does it with one click, and with no new message.

<!-- decisions:features TC-08 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TC-08** (feature, In, chat only, proof: scenario) Resume · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: After a stop or a server restart, queued messages pause. Resume in an empty composer continues.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/composer.md`
    - `.repos/t3code/apps/web/src/components/chat/useComposerResume.ts`
    - `.repos/t3code/apps/web/src/components/chat/ComposerPrimaryActions.tsx`
    - `.repos/t3code/apps/web/src/components/chat/QueuedRunsControl.tsx`
    - `.repos/t3code/apps/web/src/components/ChatView.tsx`
    - `.repos/t3code/packages/client-runtime/src/state/threadExecution.ts`
    - `.repos/t3code/packages/shared/src/orchestrationV2ManualContinuation.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Orchestrator.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ProviderTurnStartService.ts`
  - Acceptance lines
    - In [turns-stop-resume-2.md](turns-stop-resume-2.md): TC-08.1, TC-08.2, TC-08.3, TC-08.4, TC-08.5, TC-08.6, TC-08.7, TC-08.8, TC-08.9, TC-08.10, TC-08.11, TC-08.12, TC-08.13, TC-08.14, TC-08.15, TC-08.16, TC-08.17, TC-08.18, TC-08.19, TC-08.20
  - Rows that bear on it
    - In [approvals-questions-3.md](approvals-questions-3.md): HI-02
    - In [timeline-lines-2.md](timeline-lines-2.md): HI-53, AS-5703
    - In [git-branches-commit-8.md](git-branches-commit-8.md): PO-23
    - In [timeline-lines-5.md](timeline-lines-5.md): PO-06, SL-30, AS-5905, AS-5906
    - In [turns-stop-resume-2.md](turns-stop-resume-2.md): PO-44, PO-45, HM-30, HT-714
    - In [turns-send-queue-6.md](turns-send-queue-6.md): SL-13, HI-24, SL-33, HI-A8
    - In [composer-send-3.md](composer-send-3.md): LP-281
    - In [models-picker-permissions-3.md](models-picker-permissions-3.md): LP-222
    - In [git-guards-4.md](git-guards-4.md): CM-02
    - In [threads-panel-4.md](threads-panel-4.md): CM-03
    - In [diffs-rewind-toolbar-5.md](diffs-rewind-toolbar-5.md): WR-50
    - In [subagents-7.md](subagents-7.md): PO-16
    - In [requests-other-4.md](requests-other-4.md): PO-41, HT-605
    - In [share-handoff-3.md](share-handoff-3.md): PH-03
    - In [share-handoff-4.md](share-handoff-4.md): MA-106, MA-107, MA-105, MA-316, MA-251, IN-02
    - In [harness-test-cases-2.md](harness-test-cases-2.md): HC-15
    - In [turns-session-status-4.md](turns-session-status-4.md): HT-701
    - In [share-handoff-5.md](share-handoff-5.md): HT-713
    - In [turns-send-queue-3.md](turns-send-queue-3.md): MA-716, MA-752
    - In [models-picker-permissions-6.md](models-picker-permissions-6.md): MA-213
    - In [harness-test-recordings-3.md](harness-test-recordings-3.md): MA-1109, MA-1134, AS-7801
    - In [pull-requests-link-8.md](pull-requests-link-8.md): HI-26
    - In [projects-settings-11.md](projects-settings-11.md): LP-268
    - In [harness-test-cases-4.md](harness-test-cases-4.md): AS-7706, AS-7701
    - In [diffs-rewind-toolbar-3.md](diffs-rewind-toolbar-3.md): PH-51
    - In [harness-test-recordings-2.md](harness-test-recordings-2.md): EF-2
    - In [harness-test-recordings-6.md](harness-test-recordings-6.md): MA-426
    - In [harness-test-recordings-5.md](harness-test-recordings-5.md): ES-12
    - In [threads-lifecycle-2.md](threads-lifecycle-2.md): MA-433
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Active threads continue after a restart

An update, a crash or a restart of the machine ends each turn that runs. A person who is not at the
machine loses hours when each thread then waits.

<!-- decisions:features TC-09 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TC-09** (feature, In, chat only, proof: scenario) Active threads continue after a restart · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: After an update, a crash, or a reboot, active threads continue with no action from the person. Threads that wait for the person do not.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/updating.md`
    - `.repos/t3code/apps/server/src/orchestration-v2/ProviderRuntimeRecoveryService.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/RestartContinuation.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/RestartBackgroundNote.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/EffectWorker.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Orchestrator.ts`
    - `.repos/t3code/apps/web/src/components/settings/SettingsPanels.tsx`
  - Acceptance lines
    - In [turns-stop-resume-2.md](turns-stop-resume-2.md): TC-09.1, TC-09.2, TC-09.3, TC-09.4, TC-09.5, TC-09.6, TC-09.7, TC-09.8, TC-09.9, TC-09.10, TC-09.11, TC-09.12
    - In [turns-stop-resume-3.md](turns-stop-resume-3.md): TC-09.13, TC-09.14, TC-09.15, TC-09.16, TC-09.17, TC-09.18, TC-09.19, TC-09.20, TC-09.21, TC-09.22, TC-09.23, TC-09.24, TC-09.25, TC-09.26, TC-09.27, TC-09.28, TC-09.29, TC-09.30, TC-09.31, TC-09.32
  - Rows that bear on it
    - In [notifications-3.md](notifications-3.md): CM-04, HI-61
    - In [out-of-scope-groups-2.md](out-of-scope-groups-2.md): HI-06, PO-A5, PO-42, MA-1114
    - In [turns-send-queue-6.md](turns-send-queue-6.md): HI-24, SL-33
    - In [share-handoff-5.md](share-handoff-5.md): HI-54
    - In [turns-stop-resume-3.md](turns-stop-resume-3.md): SP-TH-34, SP-TH-35, SP-TH-36, SL-32, SP-TH-87, SP-TH-104, SP-TH-105, SP-Q200, CM-A2, WM-49, HT-608, HT-609, HT-1301, RD-1233
    - In [threads-lifecycle-7.md](threads-lifecycle-7.md): PO-43, PO-A4
    - In [threads-lifecycle-13.md](threads-lifecycle-13.md): SP-TH-1, SP-TH-78
    - In [models-picker-permissions-4.md](models-picker-permissions-4.md): SP-TH-2, SP-TH-128
    - In [git-workspace-worktrees-3.md](git-workspace-worktrees-3.md): SP-TH-4, LO-44
    - In [models-picker-permissions-11.md](models-picker-permissions-11.md): SP-TH-5
    - In [models-picker-permissions-5.md](models-picker-permissions-5.md): SP-TH-6
    - In [projects-add-21.md](projects-add-21.md): SP-TH-102
    - In [models-list-meter-8.md](models-list-meter-8.md): SP-TH-118
    - In [subagents-6.md](subagents-6.md): PO-A2, SL-34
    - In [timeline-lines-5.md](timeline-lines-5.md): PO-06
    - In [turns-send-queue-2.md](turns-send-queue-2.md): PO-14, PO-35, PO-46
    - In [subagents-7.md](subagents-7.md): PO-16, AS-5706
    - In [requests-other-4.md](requests-other-4.md): PO-40, PO-41, HI-65, HT-605, LP-258, BG-20
    - In [turns-stop-resume-2.md](turns-stop-resume-2.md): PO-44, PO-45, HM-30
    - In [approvals-questions-6.md](approvals-questions-6.md): HI-47
    - In [search-activity-2.md](search-activity-2.md): SS-46
    - In [search-activity-3.md](search-activity-3.md): SS-55, SS-60
    - In [harness-test-recordings-6.md](harness-test-recordings-6.md): MA-426
    - In [harness-test-recordings.md](harness-test-recordings.md): MA-115, MA-101
    - In [threads-lifecycle-11.md](threads-lifecycle-11.md): MA-116, HM-29
    - In [mcp-project-skills-6.md](mcp-project-skills-6.md): MA-1028
    - In [projects-settings-12.md](projects-settings-12.md): WM-42
    - In [requests-other-5.md](requests-other-5.md): NW-41, AS-6207
    - In [approvals-questions-3.md](approvals-questions-3.md): SP-12
    - In [projects-settings-11.md](projects-settings-11.md): HA-26, LP-268
    - In [harness-test-cases.md](harness-test-cases.md): HT-607, MA-127
    - In [subagents-2.md](subagents-2.md): HT-610
    - In [harness-test-cases-2.md](harness-test-cases-2.md): HC-15
    - In [share-handoff-4.md](share-handoff-4.md): MA-107
    - In [search-activity-4.md](search-activity-4.md): MA-735
    - In [harness-test-recordings-5.md](harness-test-recordings-5.md): ES-12
    - In [process-rules-4.md](process-rules-4.md): CS-18, DF-01
    - In [harness-test-cases-4.md](harness-test-cases-4.md): AS-7704, AS-7706
    - In [out-of-scope-groups-3.md](out-of-scope-groups-3.md): RD-1005
    - In [verification-proof-7.md](verification-proof-7.md): AS-2351
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Retry when the preparation of the working folder fails

The first turn of a thread can need a worktree. When Git or a command of the Project fails, the person
corrects the cause and starts the turn from the same place.

<!-- decisions:features TC-10 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TC-10** (feature, In, chat only, proof: scenario) Retry when the preparation of the workspace fails · Reason: Narrower than the inventory row · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: A row in the timeline has a Retry button when a turn did not start.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/chat/V2LifecycleRow.tsx`
    - `.repos/t3code/apps/web/src/components/chat/WorktreeSetupCard.tsx`
    - `.repos/t3code/apps/web/src/components/chat/useWorktreeSetup.ts`
    - `.repos/t3code/apps/web/src/components/chat/TimelineV2EventRow.tsx`
    - `.repos/t3code/packages/client-runtime/src/state/turnItemPresentation.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ThreadLaunchService.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Orchestrator.ts`
  - Acceptance lines
    - In [turns-stop-resume-3.md](turns-stop-resume-3.md): TC-10.1, TC-10.2, TC-10.3, TC-10.4, TC-10.5, TC-10.6, TC-10.7, TC-10.8, TC-10.9
  - Rows that bear on it
    - In [git-guards-4.md](git-guards-4.md): HI-56, AS-4609
    - In [git-branches-commit-2.md](git-branches-commit-2.md): GC-06
    - In [git-branches-commit-7.md](git-branches-commit-7.md): GC-13
    - In [git-workspace-worktrees-9.md](git-workspace-worktrees-9.md): LP-242
    - In [models-picker-permissions-3.md](models-picker-permissions-3.md): LP-222
    - In [git-branches-commit-3.md](git-branches-commit-3.md): NW-06, PF-11
    - In [git-workspace-worktrees-10.md](git-workspace-worktrees-10.md): AS-4610
    - In [timeline-lines-2.md](timeline-lines-2.md): AS-5703
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Goals

A goal is a condition that the agent works to meet, over more than one turn.

<!-- decisions:features TC-11 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TC-11** (feature, In, chat only, proof: scenario) Goals (`/goal`), with the goal banner · Reason: Claude, Codex · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: `/goal <criteria>` makes the agent work across turns until the goal is met. `/goal clear`, `pause`, and `resume` control it.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/composer.md`
    - `.repos/t3code/apps/web/src/components/chat/ThreadActivityBanners.tsx`
    - `.repos/t3code/apps/web/src/components/chat/useThreadLifecycle.tsx`
    - `.repos/t3code/packages/client-runtime/src/state/threadExecution.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/CommandPolicy.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Orchestrator.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ProviderTurnStartService.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Adapters/ClaudeAdapterV2.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Adapters/CodexAdapterV2.ts`
  - Acceptance lines
    - In [turns-stop-resume-4.md](turns-stop-resume-4.md): TC-11.1, TC-11.2, TC-11.3, TC-11.4, TC-11.5, TC-11.6, TC-11.7, TC-11.8, TC-11.9, TC-11.10, TC-11.11, TC-11.12, TC-11.13, TC-11.14, TC-11.15, TC-11.16, TC-11.17, TC-11.18
  - Rows that bear on it
    - In [composer-commands-drafts-2.md](composer-commands-drafts-2.md): HI-55, HI-01, HI-A1, LP-289, AS-5903
    - In [turns-stop-resume-4.md](turns-stop-resume-4.md): HE-13, HT-720, ET-19
    - In [diffs-rewind-toolbar-4.md](diffs-rewind-toolbar-4.md): PH-70
    - In [turns-session-status-4.md](turns-session-status-4.md): LP-275
    - In [models-picker-permissions-7.md](models-picker-permissions-7.md): PH-A6
    - In [turns-session-status-2.md](turns-session-status-2.md): SL-15
    - In [approvals-questions-7.md](approvals-questions-7.md): HI-13
    - In [subagents-6.md](subagents-6.md): HE-05
    - In [harness-test-cases-3.md](harness-test-cases-3.md): HC-22
    - In [harness-test-recordings-2.md](harness-test-recordings-2.md): MA-420, MA-421
    - In [approvals-questions-3.md](approvals-questions-3.md): HI-02
    - In [harness-test-cases-4.md](harness-test-cases-4.md): AS-7701
    - In [harness-test-recordings.md](harness-test-recordings.md): TS-05
    - In [verification-proof-7.md](verification-proof-7.md): AS-2353
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The next sections

The sections that come after this point are in these files:

- [turns-stop-resume-6.md](turns-stop-resume-6.md)
