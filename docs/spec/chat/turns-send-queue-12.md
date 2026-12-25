# Turns send queue: the next sections of the area (part 12)

This file continues [turns-send-queue.md](turns-send-queue.md). It holds the next sections of that file.

## Steer the turn that runs

A steer corrects the agent while it works, so that the person does not stop the turn and start again.

<!-- decisions:features TC-03 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TC-03** (feature, In, chat only, proof: scenario) Steer the turn that runs · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: A message goes into the running turn.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/composer.md`
    - `.repos/t3code/packages/client-runtime/src/state/composerDispatch.ts`
    - `.repos/t3code/apps/web/src/components/chat/TimelineUserMessageRow.tsx`
    - `.repos/t3code/apps/web/src/components/chat/MessagesTimeline.logic.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/CommandPolicy.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Orchestrator.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ProviderTurnControlService.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/EffectWorker.ts`
    - `.repos/t3code/apps/web/src/components/chat/ComposerPrimaryActions.tsx`
    - `.repos/t3code/apps/web/src/components/chat/MessagesTimeline.tsx`
  - Acceptance lines
    - In [turns-send-queue-7.md](turns-send-queue-7.md): TC-03.1, TC-03.2, TC-03.3, TC-03.4, TC-03.5, TC-03.6, TC-03.7, TC-03.8, TC-03.9, TC-03.10, TC-03.11, TC-03.12, TC-03.13, TC-03.14, TC-03.15, TC-03.16, TC-03.17, TC-03.18, TC-03.19, TC-03.20, TC-03.21, TC-03.22, TC-03.23, TC-03.24, TC-03.25
  - Rows that bear on it
    - In [composer-commands-drafts-2.md](composer-commands-drafts-2.md): HI-01, HI-A1
    - In [approvals-questions-3.md](approvals-questions-3.md): HI-02
    - In [subagents-4.md](subagents-4.md): HI-12
    - In [requests-other-3.md](requests-other-3.md): HI-20
    - In [turns-send-queue-7.md](turns-send-queue-7.md): HI-21, HI-22, HI-32, SL-07, CM-A1, PO-62, MA-708, MA-711, MA-728, MA-729, MA-747, MA-756, AS-5908
    - In [turns-send-queue-6.md](turns-send-queue-6.md): HI-23, SL-36, HT-205, HT-207, WR-61
    - In [timeline-replies-2.md](timeline-replies-2.md): LP-220, AS-5602
    - In [composer-send-4.md](composer-send-4.md): LP-229
    - In [composer-send-3.md](composer-send-3.md): LP-281, LP-282
    - In [timeline-lines-4.md](timeline-lines-4.md): SS-44, ET-8, AS-5801
    - In [composer-input-mentions-3.md](composer-input-mentions-3.md): HI-A5, HT-208
    - In [subagents-3.md](subagents-3.md): SL-08
    - In [models-list-meter-7.md](models-list-meter-7.md): SL-39
    - In [threads-panel-4.md](threads-panel-4.md): CM-03
    - In [harness-test-cases-2.md](harness-test-cases-2.md): HC-1, HC-2, HC-3
    - In [turns-send-queue-2.md](turns-send-queue-2.md): HE-01
    - In [timeline-lines-2.md](timeline-lines-2.md): HE-17
    - In [requests-other-4.md](requests-other-4.md): PO-41
    - In [approvals-questions-6.md](approvals-questions-6.md): CX-05
    - In [approvals-questions-8.md](approvals-questions-8.md): CU-03
    - In [harness-test-recordings-4.md](harness-test-recordings-4.md): PT-01, PT-02
    - In [turns-send-queue-5.md](turns-send-queue-5.md): MA-304, MA-1312, MA-1310
    - In [harness-test-recordings-6.md](harness-test-recordings-6.md): MA-427, MA-435
    - In [harness-test-recordings-3.md](harness-test-recordings-3.md): MA-727, MA-730, MA-1133, MA-1135
    - In [approvals-questions-4.md](approvals-questions-4.md): MA-731
    - In [turns-send-queue-8.md](turns-send-queue-8.md): MA-757, MA-917, MA-918, MA-919, MA-1002, MA-1311, MA-130, FK-10, FK-11, HT-201, HT-202, HT-203, HT-204, HT-302, HT-303, HT-1302, HM-4, AS-5807
    - In [approvals-questions-10.md](approvals-questions-10.md): MA-1008
    - In [subagents-7.md](subagents-7.md): FK-12
    - In [harness-test-recordings-5.md](harness-test-recordings-5.md): ES-7, ES-9, ES-6, ES-8
    - In [turns-send-queue-4.md](turns-send-queue-4.md): RD-1920, RD-1921
    - In [turns-send-queue-3.md](turns-send-queue-3.md): CX-02
    - In [threads-lifecycle-2.md](threads-lifecycle-2.md): MA-433
    - In [harness-test-cases-4.md](harness-test-cases-4.md): AS-7701
    - In [harness-test-recordings.md](harness-test-recordings.md): TS-05, MA-101, MA-115
    - In [verification-proof-7.md](verification-proof-7.md): AS-2351
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Queue or steer as the default

Some persons correct the agent often, and others plan ahead. A setting selects what a send does while the
agent works.

<!-- decisions:features TC-04 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TC-04** (feature, In, chat only, proof: scenario) Queue or steer as the default (S) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: A setting selects Queue or Steer as the default. `mod+Enter` does the other one.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/composer.md`
    - `.repos/t3code/apps/web/src/components/chat/ComposerPrimaryActions.tsx`
    - `.repos/t3code/apps/web/src/components/chat/composerCommandKey.ts`
    - `.repos/t3code/apps/web/src/composer-logic.ts`
    - `.repos/t3code/packages/client-runtime/src/state/composerDispatch.ts`
    - `.repos/t3code/packages/shared/src/keybindings.ts`
    - `.repos/t3code/apps/web/src/components/settings/SettingsPanels.tsx`
  - Acceptance lines
    - In [turns-send-queue-8.md](turns-send-queue-8.md): TC-04.1, TC-04.2, TC-04.3, TC-04.4, TC-04.5
    - In [turns-send-queue-9.md](turns-send-queue-9.md): TC-04.6, TC-04.7, TC-04.8, TC-04.9, TC-04.10, TC-04.11, TC-04.12, TC-04.13, TC-04.14, TC-04.15, TC-04.16, TC-04.17, TC-04.18, TC-04.19, TC-04.20, TC-04.21, TC-04.22, TC-04.23, TC-04.24, TC-04.25, TC-04.26, TC-04.27, TC-04.28, TC-04.29, TC-04.30, TC-04.31, TC-04.32, TC-04.33, TC-04.34, TC-04.35, TC-04.36, TC-04.37, TC-04.38, TC-04.39, TC-04.40
  - Rows that bear on it
    - In [composer-commands-drafts-2.md](composer-commands-drafts-2.md): HI-01, HI-A1
    - In [composer-send-3.md](composer-send-3.md): LP-281, LP-282, SP-CH-8, SP-CH-3, SP-CH-15, SP-CH-21, SP-KB-217
    - In [turns-send-queue-9.md](turns-send-queue-9.md): SP-CH-6, SP-CH-7, SP-CH-16
    - In [approvals-questions-6.md](approvals-questions-6.md): SP-CH-14
    - In [composer-input-mentions-2.md](composer-input-mentions-2.md): SP-CH-20, SP-FR-109
    - In [composer-send-4.md](composer-send-4.md): SP-CH-22, KB-43, AS-4301
    - In [settings-keybindings-app-7.md](settings-keybindings-app-7.md): SP-KB-39
    - In [settings-keybindings-app-9.md](settings-keybindings-app-9.md): SP-KB-104
    - In [projects-add-18.md](projects-add-18.md): SP-D3
    - In [turns-send-queue-6.md](turns-send-queue-6.md): HI-23, HT-205
    - In [notifications-3.md](notifications-3.md): SET-01
    - In [mcp-project-skills-4.md](mcp-project-skills-4.md): SET-02, SP-FR-172
    - In [diffs-files-6.md](diffs-files-6.md): SP-FR-69, SP-FR-110, SP-FR-112, SP-FR-116, SP-FR-117, SP-FR-132
    - In [git-guards-5.md](git-guards-5.md): SP-FR-108
    - In [diffs-files-7.md](diffs-files-7.md): SP-FR-146, SP-FR-251
    - In [harness-test-cases-2.md](harness-test-cases-2.md): HC-1
    - In [turns-send-queue-8.md](turns-send-queue-8.md): AS-5807
    - In [requests-other-4.md](requests-other-4.md): AS-6209
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Actions on a queued message

A message that waits is not sent yet, so a person can still change it.

<!-- decisions:features TC-05 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TC-05** (feature, In, chat only, proof: scenario) Actions on a queued message · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: Each queued message has Send now, Edit, and Remove. `mod+Shift+Enter` steers the oldest one.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/composer.md`
    - `.repos/t3code/apps/web/src/components/chat/QueuedRunsControl.tsx`
    - `.repos/t3code/apps/web/src/components/chat/useQueuedRunEdit.ts`
    - `.repos/t3code/apps/web/src/components/chat/queuedMessageEdit.ts`
    - `.repos/t3code/packages/client-runtime/src/queuedRunEdit.ts`
    - `.repos/t3code/packages/client-runtime/src/state/threadWorkflows.ts`
    - `.repos/t3code/apps/web/src/components/chat/useChatShortcuts.ts`
    - `.repos/t3code/packages/shared/src/keybindings.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Orchestrator.ts`
  - Acceptance lines
    - In [turns-send-queue-9.md](turns-send-queue-9.md): TC-05.1, TC-05.2, TC-05.3, TC-05.4, TC-05.5, TC-05.6, TC-05.7, TC-05.8, TC-05.9, TC-05.10, TC-05.11, TC-05.12, TC-05.13, TC-05.14
    - In [turns-send-queue-10.md](turns-send-queue-10.md): TC-05.15, TC-05.16, TC-05.17, TC-05.18, TC-05.19, TC-05.20, TC-05.21, TC-05.22, TC-05.23, TC-05.24, TC-05.25, TC-05.26, TC-05.27, TC-05.28, TC-05.29, TC-05.30, TC-05.31, TC-05.32, TC-05.33, TC-05.34, TC-05.35, TC-05.36, TC-05.37
  - Rows that bear on it
    - In [turns-send-queue-6.md](turns-send-queue-6.md): HI-24, HI-23, HI-A8
    - In [composer-send-4.md](composer-send-4.md): LP-283, LP-229, KB-33
    - In [turns-send-queue-10.md](turns-send-queue-10.md): KB-18, KB-34, AS-5804, AS-5805, AS-5806
    - In [turns-send-queue-8.md](turns-send-queue-8.md): MA-1002, AS-5807
    - In [search-activity-2.md](search-activity-2.md): SS-43
    - In [composer-commands-drafts-4.md](composer-commands-drafts-4.md): MA-434
    - In [composer-commands-drafts-2.md](composer-commands-drafts-2.md): HI-01, HI-A1
    - In [models-list-meter-7.md](models-list-meter-7.md): SL-39
    - In [composer-send-3.md](composer-send-3.md): SP-KB-217
    - In [approvals-questions-3.md](approvals-questions-3.md): HI-02
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Stop the turn

Stop is how a person takes control back from the agent.

<!-- decisions:features TC-06 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TC-06** (feature, In, chat only, proof: scenario) Stop the turn · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: Stop interrupts the agent. It also stops delegated subagents.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/keybindings.md`
    - `.repos/t3code/apps/web/src/components/chat/ComposerPrimaryActions.tsx`
    - `.repos/t3code/apps/web/src/components/chat/useThreadLifecycle.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ThreadActivityBanners.tsx`
    - `.repos/t3code/apps/web/src/components/chat/useChatShortcuts.ts`
    - `.repos/t3code/packages/client-runtime/src/operations/commands.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Orchestrator.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ProviderTurnControlService.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/EffectWorker.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/runInterruptResult.ts`
    - `.repos/t3code/apps/web/src/components/ChatView.tsx`
  - Acceptance lines
    - In [turns-send-queue-10.md](turns-send-queue-10.md): TC-06.1, TC-06.2, TC-06.3, TC-06.4, TC-06.5, TC-06.6, TC-06.7, TC-06.8, TC-06.9, TC-06.10, TC-06.11, TC-06.12, TC-06.13, TC-06.14, TC-06.15, TC-06.16, TC-06.17, TC-06.18, TC-06.19, TC-06.20, TC-06.21, TC-06.22
    - In [turns-send-queue-11.md](turns-send-queue-11.md): TC-06.23, TC-06.24, TC-06.25
  - Rows that bear on it
    - In [approvals-questions-3.md](approvals-questions-3.md): HI-02, HI-10, HT-304, PO-11
    - In [subagents-4.md](subagents-4.md): HI-30, BG-16
    - In [turns-send-queue-7.md](turns-send-queue-7.md): HI-32, MA-747
    - In [turns-send-queue-11.md](turns-send-queue-11.md): LP-272, SL-12, BG-15, CA-14, MA-758, KB-35, HT-305
    - In [composer-send-3.md](composer-send-3.md): LP-281
    - In [models-picker-permissions-8.md](models-picker-permissions-8.md): SP-KB-111
    - In [turns-send-queue-2.md](turns-send-queue-2.md): PO-14, PO-10
    - In [timeline-replies-2.md](timeline-replies-2.md): LP-218, LP-237, MA-630
    - In [composer-send-4.md](composer-send-4.md): LP-229, LP-283
    - In [threads-panel-4.md](threads-panel-4.md): CM-03
    - In [turns-send-queue-6.md](turns-send-queue-6.md): SL-13, SL-36, HI-A8, WR-61
    - In [plan-mode-4.md](plan-mode-4.md): HI-63
    - In [subagents-6.md](subagents-6.md): PO-02, BG-14
    - In [requests-other-4.md](requests-other-4.md): PO-41
    - In [harness-test-cases-2.md](harness-test-cases-2.md): HC-4
    - In [turns-send-queue-8.md](turns-send-queue-8.md): HM-4, MA-917, MA-918, MA-919, HT-302, HT-303
    - In [timeline-lines-2.md](timeline-lines-2.md): HE-17
    - In [harness-test-recordings-3.md](harness-test-recordings-3.md): CP-04, CP-07, MA-1135, MA-1133
    - In [harness-test-recordings-4.md](harness-test-recordings-4.md): MA-118
    - In [harness-test-recordings-2.md](harness-test-recordings-2.md): MA-413
    - In [search-activity-4.md](search-activity-4.md): MA-740
    - In [subagents-5.md](subagents-5.md): MA-912, MA-913, MA-916, MA-924, HT-301, HT-512
    - In [timeline-lines-4.md](timeline-lines-4.md): AS-5801
    - In [diffs-rewind-toolbar-3.md](diffs-rewind-toolbar-3.md): HT-718
    - In [turns-send-queue-3.md](turns-send-queue-3.md): CX-01
    - In [approvals-questions-5.md](approvals-questions-5.md): MA-128
    - In [harness-test-cases-4.md](harness-test-cases-4.md): AS-7706, AS-7701
    - In [diffs-rewind-toolbar-5.md](diffs-rewind-toolbar-5.md): LP-273, WR-50
    - In [harness-test-recordings.md](harness-test-recordings.md): MA-101
    - In [verification-proof-7.md](verification-proof-7.md): AS-2351
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The two systems

This row is about the full product, and no feature lists it.

<!-- decisions:rows HI-08 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **HI-08** (decision, shared, proof: document) **The chat and the AFK system are two systems on one shared layer, with three starters:** a person, a Trigger, and an agent that starts a thread for a second agent. The list of 41 rows is the check for each decision. · Reason: The first draft of this grill mixed the two. · Sources: [1](https://github.com/audio-dog/cogwork/issues/1526#issuecomment-7599714008)
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The queue of the first prototype

These two rows gave the queue and the message that was not sent in the first prototype. Each one names the
row that replaced it, and the features list that row.

<!-- decisions:rows LP-141, LP-142 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **LP-141** (prototype item, layout, shared, proof: none, replaced by LP-283) Replaced by LP-283. · Reason: `chat/QueuedRunsControl.tsx` | S | Serves: HI-20 · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/research/chat-home-layout-prototype-catalog-home-and-first-pass.md) [2](https://github.com/audio-dog/cogwork/issues/1535#issuecomment-7715376958)
- **LP-142** (prototype item, words, shared, proof: none, replaced by LP-283) Replaced by LP-283. · Reason: `chat/QueuedRunsControl.tsx` | S | Serves: HI-20, HI-02 · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/research/chat-home-layout-prototype-catalog-home-and-first-pass.md) [2](https://github.com/audio-dog/cogwork/issues/1535#issuecomment-7715376958)
<!-- prettier-ignore-end -->
<!-- decisions:end -->
