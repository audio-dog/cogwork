# Subagents: the next sections of the area (part 9)

This file continues [subagents.md](subagents.md). It holds the next sections of that file.

## Stop of a Subagent and of background work

A person ends the work that an agent started, all of it or one part.

<!-- decisions:features SA-04 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **SA-04** (feature, In, chat only, proof: scenario) Stop subagents · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: Stop on the parent stops its delegated subagents. One subagent can stop alone .
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/subagents.md`
    - `.repos/t3code/apps/web/src/components/chat/V2LifecycleRow.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ThreadSubagentsPanel.tsx`
    - `.repos/t3code/apps/web/src/components/chat/threadSubagentsPanel.logic.ts`
    - `.repos/t3code/apps/web/src/components/chat/ThreadRelationshipsControl.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ThreadActivityBanners.tsx`
    - `.repos/t3code/apps/web/src/components/chat/useThreadLifecycle.tsx`
    - `.repos/t3code/packages/client-runtime/src/state/threadSubagents.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Orchestrator.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ProviderTurnControlService.ts`
    - `.repos/t3code/apps/server/src/mcp/OrchestratorMcpService.ts`
    - `.repos/t3code/apps/server/src/mcp/toolkits/orchestrator/tools.ts`
    - `.repos/t3code/apps/server/src/mcp/toolkits/orchestrator/handlers.ts`
  - Acceptance lines
    - In [subagents-4.md](subagents-4.md): SA-04.1, SA-04.2, SA-04.3, SA-04.4, SA-04.5, SA-04.6, SA-04.7, SA-04.8, SA-04.9, SA-04.10, SA-04.11, SA-04.12, SA-04.13, SA-04.14, SA-04.15, SA-04.16, SA-04.17
  - Rows that bear on it
    - In [approvals-questions-3.md](approvals-questions-3.md): HI-02, PO-11
    - In [subagents-4.md](subagents-4.md): HI-30, BG-16, LP-140, HI-12, AS-5307
    - In [approvals-questions-8.md](approvals-questions-8.md): TO-11
    - In [subagents-2.md](subagents-2.md): LP-223, BG-23
    - In [diffs-rewind-toolbar-5.md](diffs-rewind-toolbar-5.md): LP-273
    - In [mcp-project-skills-8.md](mcp-project-skills-8.md): LP-294
    - In [composer-commands-drafts-2.md](composer-commands-drafts-2.md): HI-01
    - In [plan-mode-4.md](plan-mode-4.md): HI-63
    - In [mcp-project-skills-5.md](mcp-project-skills-5.md): AM-08, SL-40
    - In [harness-test-cases-2.md](harness-test-cases-2.md): HC-5, HC-4
    - In [subagents-5.md](subagents-5.md): HT-301, HT-506, HT-512, MA-912, MA-913, MA-924, AS-5304, AS-5306, MA-916
    - In [harness-test-recordings-4.md](harness-test-recordings-4.md): MA-118
    - In [composer-input-mentions-4.md](composer-input-mentions-4.md): TO-10
    - In [issues-6.md](issues-6.md): TO-30, TO-22, TO-23
    - In [approvals-questions-12.md](approvals-questions-12.md): TO-40
    - In [harness-test-cases-4.md](harness-test-cases-4.md): AS-7706, AS-7701
    - In [harness-test-recordings.md](harness-test-recordings.md): TS-05, MA-101
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Background work

The line at the end of the timeline shows a person the background work of the thread, and the report of
that work reaches the agent.

<!-- decisions:features SA-06 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **SA-06** (feature, In, chat only, proof: scenario) Background work keeps the thread "Working" · Reason: #1526 decides how · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697) [3](https://github.com/audio-dog/cogwork/issues/1526#issuecomment-7599714008)
  - In t3code: The thread stays in a waiting state while background tasks or monitors run. The person sees the list and cancels it.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/chat/BackgroundWorkDetails.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ThreadActivityBanners.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ThreadNow.tsx`
    - `.repos/t3code/apps/web/src/components/chat/useThreadLifecycle.tsx`
    - `.repos/t3code/packages/shared/src/orchestrationV2PendingBackgroundWork.ts`
    - `.repos/t3code/packages/client-runtime/src/state/threadExecution.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ProviderSessionManager.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ProviderContinuationService.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/RestartBackgroundNote.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/RestartContinuation.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Adapters/ClaudeAdapterV2.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Adapters/CodexAdapterV2.ts`
    - `.repos/t3code/packages/provider-cursor/src/server/adapter.ts`
  - Acceptance lines
    - In [subagents-5.md](subagents-5.md): SA-06.1, SA-06.2, SA-06.3, SA-06.4, SA-06.5, SA-06.6, SA-06.7, SA-06.8, SA-06.9, SA-06.10, SA-06.11, SA-06.12, SA-06.13, SA-06.14, SA-06.15, SA-06.16, SA-06.17, SA-06.18, SA-06.19, SA-06.20, SA-06.21, SA-06.22, SA-06.23, SA-06.24
  - Rows that bear on it
    - In [subagents-5.md](subagents-5.md): HI-11, HI-64, BG-11, HI-A2, HT-512, MA-916, MA-924, AS-5306
    - In [subagents-2.md](subagents-2.md): HI-60, HT-502, HT-518
    - In [notifications-3.md](notifications-3.md): HI-61, HI-04
    - In [requests-other-4.md](requests-other-4.md): HI-65, PO-41, BG-20, PO-40, HT-605
    - In [approvals-questions-6.md](approvals-questions-6.md): PO-31, SP-CH-14
    - In [diffs-rewind-toolbar-5.md](diffs-rewind-toolbar-5.md): LP-273
    - In [out-of-scope-groups-2.md](out-of-scope-groups-2.md): HI-06
    - In [plan-mode-4.md](plan-mode-4.md): HI-63, SL-25
    - In [subagents-6.md](subagents-6.md): PO-02, PO-A2, SL-23, SL-34, LP-60, BG-01, BG-10, BG-13, BG-14, BG-22, HE-05, HE-16, ET-16, HT-501, HT-503, HT-504, HT-505, HT-509, HT-510, HT-511, HT-513, HT-514
    - In [search-activity-3.md](search-activity-3.md): SS-56
    - In [approvals-questions-11.md](approvals-questions-11.md): MA-1004
    - In [composer-commands-drafts-6.md](composer-commands-drafts-6.md): MA-621
    - In [harness-test-cases-3.md](harness-test-cases-3.md): HC-23, HC-24, HC-25, HC-27
    - In [subagents-7.md](subagents-7.md): HT-519, HT-1316, HT-1318, HM-3, FK-25, MA-117, MA-122, MA-908, MA-909, MA-920, MA-922, MA-926, MA-1016, CU-05, PO-16, AS-5309, FK-12, AS-5706
    - In [harness-test-cases.md](harness-test-cases.md): HT-1315
    - In [projects-settings-11.md](projects-settings-11.md): HA-26
    - In [harness-test-recordings-2.md](harness-test-recordings-2.md): MA-420
    - In [harness-test-recordings-3.md](harness-test-recordings-3.md): MA-727
    - In [search-activity-4.md](search-activity-4.md): MA-735
    - In [harness-test-recordings-4.md](harness-test-recordings-4.md): MA-927, FK-16, MA-120
    - In [subagents-4.md](subagents-4.md): HI-12
    - In [approvals-questions-7.md](approvals-questions-7.md): HI-13
    - In [search-activity-2.md](search-activity-2.md): SS-46
    - In [search-activity-8.md](search-activity-8.md): HT-1321
    - In [harness-test-cases-4.md](harness-test-cases-4.md): AS-7706, AS-7701
    - In [harness-test-recordings.md](harness-test-recordings.md): MA-101
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The agent waits for its background work

An agent tells Cogwork which command, Monitor or thread it waits for.

<!-- decisions:features SA-06b -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **SA-06b** (feature, In, chat only, proof: scenario) The agent waits for its background work (T) · Reason: `t3_background_wait` · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - Files of t3code to read before the build
    - `.repos/t3code/apps/server/src/mcp/toolkits/orchestrator/tools.ts`
    - `.repos/t3code/apps/server/src/mcp/toolkits/orchestrator/handlers.ts`
    - `.repos/t3code/apps/server/src/mcp/McpInvocationContext.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ThreadManagementService.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ProviderSessionManager.ts`
    - `.repos/t3code/packages/provider-core/src/server/orchestrationInstructions.ts`
    - `.repos/t3code/packages/shared/src/orchestrationV2PendingBackgroundWork.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Adapters/ClaudeAdapterV2.ts`
    - `.repos/t3code/packages/provider-cursor/src/server/adapter.ts`
  - Acceptance lines
    - In [subagents-7.md](subagents-7.md): SA-06b.1, SA-06b.2, SA-06b.3, SA-06b.4, SA-06b.5, SA-06b.6, SA-06b.7, SA-06b.8, SA-06b.9, SA-06b.10, SA-06b.11
    - In [subagents-8.md](subagents-8.md): SA-06b.12, SA-06b.13, SA-06b.14, SA-06b.15, SA-06b.16, SA-06b.17, SA-06b.18
  - Rows that bear on it
    - In [notifications-3.md](notifications-3.md): HI-61, HI-62
    - In [subagents-8.md](subagents-8.md): BG-12, HT-507, HT-508, HT-1310, MA-914, MA-921, TO-A5, AS-5305, AS-5311
    - In [approvals-questions-8.md](approvals-questions-8.md): TO-11, HI-03
    - In [plan-mode-4.md](plan-mode-4.md): HI-63
    - In [mcp-project-skills-8.md](mcp-project-skills-8.md): TO-60
    - In [subagents-6.md](subagents-6.md): SL-23, HT-509, HT-511, HT-513
    - In [harness-test-cases-3.md](harness-test-cases-3.md): HC-28, HC-27
    - In [approvals-questions-11.md](approvals-questions-11.md): MA-1004
    - In [issues-6.md](issues-6.md): TO-30, TO-22, TO-23
    - In [approvals-questions-12.md](approvals-questions-12.md): TO-40
    - In [approvals-questions-5.md](approvals-questions-5.md): AM-04, EN-18, MA-Q3
    - In [diffs-rewind-toolbar-5.md](diffs-rewind-toolbar-5.md): LP-273
    - In [subagents-3.md](subagents-3.md): AS-5302
    - In [subagents-5.md](subagents-5.md): HT-512
    - In [subagents-7.md](subagents-7.md): HM-3, AS-5706
    - In [harness-test-cases-4.md](harness-test-cases-4.md): AS-7701
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Background work that needs the person

Some work ends only when the person does something, for example a sign-in. The thread then asks for the
person.

<!-- decisions:features SA-09 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **SA-09** (feature, In, chat only, proof: scenario) Background work that needs the person (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: The agent marks a background wait that only a person can end (a sign-in link). The thread asks for input, not Working. The wake stays automatic.
  - Files of t3code to read before the build
    - `.repos/t3code/packages/shared/src/orchestrationV2PendingBackgroundWork.ts`
    - `.repos/t3code/apps/server/src/mcp/toolkits/orchestrator/tools.ts`
    - `.repos/t3code/apps/server/src/mcp/toolkits/orchestrator/handlers.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ThreadManagementService.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Adapters/ClaudeAdapterV2.ts`
    - `.repos/t3code/packages/provider-cursor/src/server/adapter.ts`
    - `.repos/t3code/packages/client-runtime/src/state/threadStatus.ts`
    - `.repos/t3code/packages/client-runtime/src/state/threadShell.ts`
    - `.repos/t3code/packages/client-runtime/src/state/threadRequests.ts`
    - `.repos/t3code/apps/web/src/components/chat/ThreadActivityBanners.tsx`
    - `.repos/t3code/apps/web/src/components/chat/useThreadLifecycle.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ChildThreadApprovals.tsx`
    - `.repos/t3code/packages/client-runtime/src/state/models.ts`
  - Acceptance lines
    - In [subagents-8.md](subagents-8.md): SA-09.1, SA-09.2, SA-09.3, SA-09.4, SA-09.5, SA-09.6, SA-09.7, SA-09.8, SA-09.9, SA-09.10, SA-09.11, SA-09.12, SA-09.13, SA-09.14, SA-09.15
  - Rows that bear on it
    - In [approvals-questions-9.md](approvals-questions-9.md): AM-10
    - In [notifications-3.md](notifications-3.md): HI-62, HI-61, AM-13
    - In [subagents-8.md](subagents-8.md): BG-12, LP-274, HM-1, MA-925, AS-5305, AS-5310
    - In [approvals-questions-7.md](approvals-questions-7.md): BG-19, LP-260
    - In [approvals-questions-8.md](approvals-questions-8.md): TO-11
    - In [subagents-6.md](subagents-6.md): LP-60
    - In [subagents-4.md](subagents-4.md): LP-140
    - In [approvals-questions-4.md](approvals-questions-4.md): PO-05
    - In [requests-other-3.md](requests-other-3.md): SL-21
    - In [approvals-questions-11.md](approvals-questions-11.md): MA-1004
    - In [plan-mode-4.md](plan-mode-4.md): HI-63
    - In [approvals-questions-2.md](approvals-questions-2.md): HI-40
    - In [harness-test-cases-2.md](harness-test-cases-2.md): HC-11
    - In [harness-test-cases-3.md](harness-test-cases-3.md): HC-28
    - In [requests-other-5.md](requests-other-5.md): TO-61, LP-62
    - In [approvals-questions-6.md](approvals-questions-6.md): SP-CH-14, RD-2102
    - In [issues-6.md](issues-6.md): TO-30, TO-22, TO-23
    - In [approvals-questions-12.md](approvals-questions-12.md): TO-40
    - In [approvals-questions-5.md](approvals-questions-5.md): AM-04, EN-18, MA-Q3
    - In [diffs-rewind-toolbar-5.md](diffs-rewind-toolbar-5.md): LP-273
    - In [deletion-desktop.md](deletion-desktop.md): MA-328
    - In [approvals-questions-3.md](approvals-questions-3.md): HT-407
    - In [harness-test-cases-4.md](harness-test-cases-4.md): AS-7703, AS-7701
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Not in this build

These features of the subject have a different answer than In.

<!-- decisions:out-of-scope SA-07, SA-10 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **SA-07** (feature, Out (map), chat only, proof: none, the answer is Out (map)) Delegate to a linked machine · Reason: Remote access · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: `delegate_task` starts the child thread on a second machine.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/subagents.md`
    - `.repos/t3code/packages/contracts/src/peerLink.ts`
- **SA-10** (feature, Later, chat only, proof: none, the answer is Later) Display of a Claude workflow (N) · Reason: Claude only · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: A native Claude workflow shows as phases with member agents. The person, or the agent (`t3_workflow_stop`), stops the entire workflow.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/chat/ThreadLineageWorkflowRow.tsx`
    - `.repos/t3code/packages/contracts/src/orchestrationV2.ts`
<!-- prettier-ignore-end -->
<!-- decisions:end -->
