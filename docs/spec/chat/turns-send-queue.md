# Send, stream, queue and steer

This area is the heart of the chat: a person sends a message, and the reply of the agent streams into the
timeline. It also has what a person can do while the agent works. A message can go into the turn that runs,
which is a **steer**, or it can wait in the queue for the next turn. A person can change the queue, and can
stop the turn. Force stop, Resume, compaction and the usage limit are in the other areas of the turns. The
look of a sent message and of a completed turn is in the areas of the timeline.

The words are those of the glossaries. A **turn** is one input that the agent works on, to its end.

## Send and stream

This is the first full path through Cogwork: the composer, the daemon, the Harness process, the Thread
store, and the timeline. Each other feature of the chat stands on it, so its rows about the store, the
stream and the adapters are the base of many tickets.

<!-- decisions:features TC-01 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TC-01** (feature, In, chat only, proof: scenario) Send and stream · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: The person sends a message. The reply, the reasoning, and the tool activity stream in. A "Starting" phase shows before the first output.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/chat/useComposerSend.ts`
    - `.repos/t3code/apps/web/src/components/chat/composerSend.logic.ts`
    - `.repos/t3code/apps/web/src/components/chat/chatViewSend.ts`
    - `.repos/t3code/apps/web/src/components/chat/ComposerPrimaryActions.tsx`
    - `.repos/t3code/apps/web/src/components/ChatMarkdown.tsx`
    - `.repos/t3code/apps/web/src/components/chat/markdownStreamBlocks.ts`
    - `.repos/t3code/packages/client-runtime/src/state/threadExecution.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ThreadMessageIntake.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ProviderTurnStartService.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/RunExecutionService.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/assistantStreaming.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ThreadStream.ts`
    - `.repos/t3code/apps/web/src/components/chat/TimelineWorkGroupRows.tsx`
  - Acceptance lines
    - In [turns-send-queue-2.md](turns-send-queue-2.md): TC-01.1, TC-01.2, TC-01.3, TC-01.4, TC-01.5, TC-01.6, TC-01.7, TC-01.8, TC-01.9, TC-01.10, TC-01.11, TC-01.12, TC-01.13, TC-01.14, TC-01.15, TC-01.16, TC-01.17, TC-01.18, TC-01.19, TC-01.20, TC-01.21, TC-01.22, TC-01.23, TC-01.24, TC-01.25, TC-01.26
  - Rows that bear on it
    - In [search-activity-3.md](search-activity-3.md): SS-52, SS-53, SS-05, SS-50, SS-51, SS-54, SS-55, SS-56, SS-57, SS-58, SS-59, SS-60, MA-424
    - In [settings-appearance-18.md](settings-appearance-18.md): LP-235, SP-TH-76, SP-TH-90, AS-3318
    - In [composer-send-3.md](composer-send-3.md): LP-281
    - In [timeline-replies-2.md](timeline-replies-2.md): LP-237, HE-18
    - In [turns-send-queue-2.md](turns-send-queue-2.md): CM-01, CM-10, CM-20, PO-10, PO-13, PO-14, PO-15, PO-20, PO-21, PO-30, PO-35, PO-46, SS-A6, SL-01, SL-06, HE-01
    - In [git-guards-4.md](git-guards-4.md): CM-02
    - In [models-picker-permissions-7.md](models-picker-permissions-7.md): CM-05
    - In [composer-commands-drafts-5.md](composer-commands-drafts-5.md): CM-11
    - In [threads-lifecycle-2.md](threads-lifecycle-2.md): CM-21, MA-433
    - In [diffs-rewind-toolbar-4.md](diffs-rewind-toolbar-4.md): CM-22
    - In [approvals-questions-3.md](approvals-questions-3.md): HI-10, PO-11, CU-02
    - In [approvals-questions-7.md](approvals-questions-7.md): HI-13, PO-12
    - In [subagents-5.md](subagents-5.md): HI-64, HI-A2
    - In [approvals-questions-4.md](approvals-questions-4.md): PO-01
    - In [subagents-7.md](subagents-7.md): PO-16, MA-117, MA-908
    - In [mcp-project-skills-5.md](mcp-project-skills-5.md): PO-22
    - In [git-branches-commit-8.md](git-branches-commit-8.md): PO-23
    - In [approvals-questions-6.md](approvals-questions-6.md): PO-31, RD-2102, CX-05
    - In [threads-sidebar-tools-15.md](threads-sidebar-tools-15.md): PO-32
    - In [out-of-scope-groups-2.md](out-of-scope-groups-2.md): PO-42
    - In [mcp-project-skills-6.md](mcp-project-skills-6.md): PO-50, HE-09, MA-1034, MA-1022
    - In [mcp-project-skills-8.md](mcp-project-skills-8.md): PO-51
    - In [harness-setup-options-6.md](harness-setup-options-6.md): PO-52
    - In [mcp-project-skills-4.md](mcp-project-skills-4.md): PO-A3
    - In [search-activity-2.md](search-activity-2.md): SS-01, SS-04, SS-10, SS-11, SS-12, SS-13, SS-20, SS-31, SS-32, SS-40, SS-41, SS-42, SS-46, SL-41
    - In [search-activity-8.md](search-activity-8.md): SS-06, RD-710
    - In [approvals-questions-10.md](approvals-questions-10.md): SS-21
    - In [search-activity-5.md](search-activity-5.md): SS-30
    - In [harness-test-recordings-5.md](harness-test-recordings-5.md): ES-1, ES-2, ES-3, ES-4, ES-5, ES-6, ES-8, ES-9, ES-10, ES-11, ES-12, ES-13, ES-16, ES-17, ES-18
    - In [turns-send-queue-3.md](turns-send-queue-3.md): HE-02, MA-428, MA-438, MA-701, MA-709, MA-710, MA-716, MA-717, MA-721, MA-752, MA-759, MA-761, MA-Q14, CA-01, CA-04, CA-05, CA-06, CA-09, CA-13, CA-15, CA-16, CA-18, CX-01, CX-02, CX-04, CX-07
    - In [diffs-rewind-toolbar-6.md](diffs-rewind-toolbar-6.md): HE-04
    - In [subagents-6.md](subagents-6.md): HE-05, HT-514
    - In [timeline-lines-5.md](timeline-lines-5.md): HE-19
    - In [search-activity-9.md](search-activity-9.md): HE-20
    - In [harness-test-recordings-2.md](harness-test-recordings-2.md): MA-405, MA-439, MA-705, MA-413
    - In [harness-test-recordings-6.md](harness-test-recordings-6.md): MA-408, MA-425, MA-426, MA-430, MA-436, MA-437, MA-440, MA-441, MA-443
    - In [timeline-replies-3.md](timeline-replies-3.md): MA-432
    - In [timeline-lines-3.md](timeline-lines-3.md): MA-703
    - In [subagents-3.md](subagents-3.md): MA-704
    - In [harness-setup-accounts-14.md](harness-setup-accounts-14.md): MA-719, MA-720, CA-12
    - In [models-list-meter-5.md](models-list-meter-5.md): MA-726
    - In [harness-test-recordings-3.md](harness-test-recordings-3.md): MA-727, MA-1109, MA-1133, CU-01, CP-01, CP-05, CP-06, CP-09, MA-1111, AS-7801
    - In [search-activity-4.md](search-activity-4.md): MA-735, MA-736, MA-737, MA-738, MA-740, MA-741, MA-742, MA-743, MA-744, MA-745, MA-746
    - In [harness-setup-options-4.md](harness-setup-options-4.md): MA-748
    - In [models-picker-permissions-8.md](models-picker-permissions-8.md): CA-08
    - In [harness-setup-accounts-11.md](harness-setup-accounts-11.md): CA-11
    - In [turns-send-queue-4.md](turns-send-queue-4.md): CX-08, CX-09, CX-10, CX-11, HT-102, RD-827, RD-829, RD-923, RD-117, RD-136, RD-144, RD-209, RD-221, RD-226, RD-228, RD-235, RD-318, RD-402, RD-560, RD-1901, RD-1902, RD-1903, RD-1905, RD-1909, RD-1910, RD-1911, RD-1914, RD-1915, RD-1916, RD-1920, RD-1921, RD-1922, RD-1923, RD-1924, RD-1925, RD-1926, RD-1927, RD-1928, RD-1929, RD-1931
    - In [harness-test-recordings-4.md](harness-test-recordings-4.md): CP-02, PT-02
    - In [deletion-desktop.md](deletion-desktop.md): MA-328
    - In [timeline-replies-4.md](timeline-replies-4.md): RD-643
    - In [issues-5.md](issues-5.md): RD-118
    - In [diffs-files-13.md](diffs-files-13.md): RD-301, RD-1930
    - In [settings-frame-14.md](settings-frame-14.md): RD-309
    - In [harness-setup-accounts-7.md](harness-setup-accounts-7.md): RD-403, RD-2014
    - In [git-workspace-worktrees-11.md](git-workspace-worktrees-11.md): RD-410
    - In [threads-start-6.md](threads-start-6.md): RD-561
    - In [harness-setup-accounts-13.md](harness-setup-accounts-13.md): RD-1904
    - In [models-picker-permissions-6.md](models-picker-permissions-6.md): RD-1906, RD-1907, RD-1908, RD-1912, RD-1913, RD-1917, RD-1918, RD-1919
    - In [turns-send-queue-5.md](turns-send-queue-5.md): RD-1932, RD-1933, RD-1934, RD-1935, RD-1936, RD-1937, RD-1946, RD-1948, RD-1949, RD-1950, RD-1951, RD-1952, RD-1953, RD-1954, RD-1955, RD-1956, RD-1957, RD-1958, MA-304, MA-327, RD-2008, MA-724, MA-1309, MA-1310, MA-1312, CA-07, CA-17, RD-1601, RD-1606, RD-1607, RD-1608, RD-1609, RD-1610, RD-1611, RD-1837, RD-1838
    - In [verification-proof-11.md](verification-proof-11.md): MA-1313
    - In [deletion-packages.md](deletion-packages.md): AS-7601
    - In [harness-setup-accounts-19.md](harness-setup-accounts-19.md): MA-335
    - In [harness-test-cases.md](harness-test-cases.md): HT-601, HT-602
    - In [terminal-drawer-5.md](terminal-drawer-5.md): MA-1017
    - In [process-rules-2.md](process-rules-2.md): CS-01, CS-02, CS-03, CS-05, CS-17
    - In [process-rules-3.md](process-rules-3.md): DL-02
    - In [models-picker-permissions-10.md](models-picker-permissions-10.md): MA-901
    - In [threads-panel-9.md](threads-panel-9.md): MA-403
    - In [turns-send-queue-6.md](turns-send-queue-6.md): RD-1401, RD-1402, WR-61, WR-62
    - In [threads-panel-3.md](threads-panel-3.md): WR-55
    - In [harness-test-recordings-7.md](harness-test-recordings-7.md): MA-1207, TM-01, TM-02, TM-03, TM-04, TM-05
    - In [harness-test-cases-4.md](harness-test-cases-4.md): AS-7706
    - In [harness-test-cases-5.md](harness-test-cases-5.md): AS-7710, AS-7712, HM-35
    - In [harness-test-recordings.md](harness-test-recordings.md): TS-05, TS-32, AS-7802, MA-115
    - In [process-rules-4.md](process-rules-4.md): MA-1204, MA-1302
    - In [verification-proof-7.md](verification-proof-7.md): AS-2351
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Queue a message while the agent works

A person often thinks of the next task before the agent completes this one. The queue keeps that message.

<!-- decisions:features TC-02 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TC-02** (feature, In, chat only, proof: scenario) Queue a message while the agent works · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: A message sent while the agent works stays on the server for the next turn.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/composer.md`
    - `.repos/t3code/apps/web/src/components/chat/useComposerSend.ts`
    - `.repos/t3code/apps/web/src/components/chat/QueuedRunsControl.tsx`
    - `.repos/t3code/packages/client-runtime/src/state/composerDispatch.ts`
    - `.repos/t3code/packages/client-runtime/src/state/threadWorkflows.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/CommandPolicy.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/QueuedRunOrder.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Orchestrator.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ProviderRuntimeRecoveryService.ts`
  - Acceptance lines
    - In [turns-send-queue-6.md](turns-send-queue-6.md): TC-02.1, TC-02.2, TC-02.3, TC-02.4, TC-02.5, TC-02.6, TC-02.7, TC-02.8, TC-02.9, TC-02.10, TC-02.11, TC-02.12, TC-02.13, TC-02.14, TC-02.15, TC-02.16, TC-02.17, TC-02.18, TC-02.19, TC-02.20, TC-02.21, TC-02.22, TC-02.23
  - Rows that bear on it
    - In [approvals-questions-3.md](approvals-questions-3.md): HI-02
    - In [turns-send-queue-6.md](turns-send-queue-6.md): HI-23, HI-24, HI-25, HI-A8, SL-09, SL-10, SL-13, SL-33, SL-36, HM-2, HT-205, HT-206, HT-207, WR-61
    - In [pull-requests-link-8.md](pull-requests-link-8.md): HI-26
    - In [composer-send-3.md](composer-send-3.md): LP-282
    - In [search-activity-2.md](search-activity-2.md): SS-43, SS-11
    - In [composer-commands-drafts-2.md](composer-commands-drafts-2.md): HI-01, HI-A1, AS-5903
    - In [notifications-3.md](notifications-3.md): SL-24
    - In [threads-panel-4.md](threads-panel-4.md): CM-03
    - In [models-picker-permissions-3.md](models-picker-permissions-3.md): PH-05
    - In [diffs-rewind-toolbar-4.md](diffs-rewind-toolbar-4.md): PH-70
    - In [process-rules-2.md](process-rules-2.md): CS-13
    - In [harness-test-recordings.md](harness-test-recordings.md): TS-11, MA-101
    - In [harness-test-cases-2.md](harness-test-cases-2.md): HC-1, HC-2
    - In [search-activity-3.md](search-activity-3.md): SS-56
    - In [subagents-6.md](subagents-6.md): BG-14
    - In [process-rules-3.md](process-rules-3.md): MA-1304
    - In [subagents-7.md](subagents-7.md): HT-519, HT-1318
    - In [approvals-questions-6.md](approvals-questions-6.md): RD-2102
    - In [deletion-desktop.md](deletion-desktop.md): MA-328
    - In [plan-mode-4.md](plan-mode-4.md): HI-63
    - In [subagents-5.md](subagents-5.md): HI-64
    - In [search-activity-4.md](search-activity-4.md): MA-735
    - In [turns-send-queue-7.md](turns-send-queue-7.md): AS-6001, AS-5908
    - In [composer-send-4.md](composer-send-4.md): LP-283
    - In [harness-test-cases-4.md](harness-test-cases-4.md): AS-7701
    - In [requests-other-4.md](requests-other-4.md): AS-6209
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The next sections

The sections that come after this point are in these files:

- [turns-send-queue-12.md](turns-send-queue-12.md)
