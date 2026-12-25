# Subagents, and the background work of the agent

This area is about the work that an agent gives away. A Subagent works for the agent of a thread: the
Harness starts it, or the agent starts it with a Cogwork Tool. Background work is a Subagent, a command
or a Monitor that continues after the turn that started it.

A person sees this work in four places: a row in the timeline, a line at the end of the timeline, the
section "Lineage" of the details card, and the tab "Subagents" of the right panel. The section and the
panel that hold it are in [threads-sidebar-tools.md](threads-sidebar-tools.md) and
[threads-panel.md](threads-panel.md). The status on the row of the thread in the sidebar is also there.

The approval request of a Subagent, and the question that an agent answers for a second thread, are with
the requests of the agent. The Stop of a turn is with the turns.

## Subagents that the Harness starts

A Harness has its own Subagents. A person follows one in the timeline of the thread and reads its work.

<!-- decisions:features SA-01 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **SA-01** (feature, In, chat only, proof: scenario) Subagents that the Harness starts · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: A subagent that the provider starts shows as a card and a read-only child thread. The person messages the parent.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/subagents.md`
    - `.repos/t3code/apps/web/src/components/chat/TimelineV2EventRow.tsx`
    - `.repos/t3code/apps/web/src/components/chat/TimelineV2EventRow.logic.ts`
    - `.repos/t3code/apps/web/src/components/chat/V2LifecycleRow.tsx`
    - `.repos/t3code/apps/web/src/components/chat/SubagentTooltipContent.tsx`
    - `.repos/t3code/apps/web/src/components/chat/AgentElapsed.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ProviderSubagentBar.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ReadOnlyComposerBar.tsx`
    - `.repos/t3code/packages/client-runtime/src/state/subagentDisplay.ts`
    - `.repos/t3code/packages/client-runtime/src/state/subagentRuntime.ts`
    - `.repos/t3code/packages/provider-core/src/server/subagentProjection.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Adapters/ClaudeAdapterV2.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Adapters/CodexAdapterV2.ts`
    - `.repos/t3code/packages/provider-cursor/src/server/adapter.ts`
    - `.repos/t3code/apps/web/src/components/chat/NativeChildWorkDialog.tsx`
  - Acceptance lines
    - In [subagents-2.md](subagents-2.md): SA-01.1, SA-01.2, SA-01.3, SA-01.4, SA-01.5, SA-01.6, SA-01.7, SA-01.8, SA-01.9, SA-01.10, SA-01.11, SA-01.12, SA-01.13, SA-01.14, SA-01.16, SA-01.17, SA-01.18, SA-01.19, SA-01.20, SA-01.21
  - Rows that bear on it
    - In [plan-mode-4.md](plan-mode-4.md): CM-30
    - In [subagents-2.md](subagents-2.md): HE-03, HI-60, BG-23, LP-223, HT-502, HT-515, HT-516, HT-517, HT-518, HT-610, ET-15
    - In [notifications-3.md](notifications-3.md): HI-61
    - In [approvals-questions-7.md](approvals-questions-7.md): PO-12
    - In [composer-input-mentions-4.md](composer-input-mentions-4.md): TO-10
    - In [harness-test-cases-3.md](harness-test-cases-3.md): HC-24, HC-26
    - In [harness-test-recordings-5.md](harness-test-recordings-5.md): ES-1, ES-3
    - In [subagents-3.md](subagents-3.md): MA-417, MA-704, MA-923, MA-626, LP-207
    - In [harness-test-recordings-2.md](harness-test-recordings-2.md): MA-420
    - In [search-activity-3.md](search-activity-3.md): MA-424
    - In [harness-test-recordings-6.md](harness-test-recordings-6.md): MA-430
    - In [search-activity-9.md](search-activity-9.md): LP-224
    - In [settings-appearance-17.md](settings-appearance-17.md): SP-CH-10, SP-CH-11
    - In [approvals-questions-6.md](approvals-questions-6.md): SP-CH-14
    - In [harness-test-cases.md](harness-test-cases.md): MA-127
    - In [harness-test-cases-4.md](harness-test-cases-4.md): AS-7701
    - In [harness-test-recordings.md](harness-test-recordings.md): MA-101
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## A Subagent that the agent starts with a Tool

An agent gives a task to a second agent, on the same Harness or on a different one. The two work in
threads of their own.

<!-- decisions:features SA-02 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **SA-02** (feature, In, chat only, proof: scenario) Delegated subagent (T) · Reason: `delegate_task` · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: The agent calls a t3code tool. A child thread starts with its own composer. The agent can select a different provider, model, or worktree.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/subagents.md`
    - `.repos/t3code/apps/server/src/mcp/toolkits/orchestrator/tools.ts`
    - `.repos/t3code/apps/server/src/mcp/toolkits/orchestrator/handlers.ts`
    - `.repos/t3code/apps/server/src/mcp/OrchestratorMcpService.ts`
    - `.repos/t3code/apps/server/src/mcp/delegatedTaskModes.ts`
    - `.repos/t3code/apps/server/src/mcp/threadAccess.ts`
    - `.repos/t3code/packages/contracts/src/orchestratorMcp.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Orchestrator.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ThreadLaunchService.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ThreadManagementService.ts`
    - `.repos/t3code/packages/provider-core/src/server/orchestrationInstructions.ts`
    - `.repos/t3code/apps/web/src/components/chat/V2LifecycleRow.tsx`
  - Acceptance lines
    - In [subagents-3.md](subagents-3.md): SA-02.1, SA-02.2, SA-02.3, SA-02.4, SA-02.5, SA-02.6, SA-02.7, SA-02.8, SA-02.9, SA-02.10, SA-02.11, SA-02.12, SA-02.13, SA-02.14, SA-02.15, SA-02.16, SA-02.17, SA-02.18, SA-02.19, SA-02.20, SA-02.21, SA-02.22
  - Rows that bear on it
    - In [mcp-project-skills-5.md](mcp-project-skills-5.md): AM-03, AM-08, SL-40, TO-31, TO-A1
    - In [plan-mode-4.md](plan-mode-4.md): CM-30, CM-12, SL-05, HI-63, TO-A3, AS-5301
    - In [approvals-questions-7.md](approvals-questions-7.md): PO-12
    - In [approvals-questions-8.md](approvals-questions-8.md): TO-11
    - In [subagents-3.md](subagents-3.md): CM-31, CM-A4, SL-08, HT-825, LP-207, TO-50, DL-05, RD-1629, AS-5302, AS-5303, AS-5704
    - In [mcp-project-skills-8.md](mcp-project-skills-8.md): TO-60, AS-7314
    - In [git-branches-commit-5.md](git-branches-commit-5.md): GC-20
    - In [plan-mode-3.md](plan-mode-3.md): WR-Q3
    - In [projects-settings-11.md](projects-settings-11.md): HA-31
    - In [notifications-3.md](notifications-3.md): HI-61, AM-13
    - In [subagents-2.md](subagents-2.md): LP-223
    - In [mcp-project-skills-6.md](mcp-project-skills-6.md): MA-1024
    - In [issues-6.md](issues-6.md): TO-22, TO-23
    - In [approvals-questions-12.md](approvals-questions-12.md): TO-40
    - In [approvals-questions-5.md](approvals-questions-5.md): AM-04, EN-18, MA-Q3
    - In [requests-other-5.md](requests-other-5.md): TO-61
    - In [git-branches-commit-4.md](git-branches-commit-4.md): SP-07
    - In [git-branches-commit-3.md](git-branches-commit-3.md): PF-13
    - In [search-activity-3.md](search-activity-3.md): MA-424
    - In [share-handoff-5.md](share-handoff-5.md): AS-6403
    - In [share-handoff-4.md](share-handoff-4.md): PH-91
    - In [composer-input-mentions-4.md](composer-input-mentions-4.md): TO-10
    - In [harness-test-recordings.md](harness-test-recordings.md): MA-101
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The Permission mode of such a Subagent

A Tool is not a way around the Permission mode that the person selected.

<!-- decisions:features SA-05 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **SA-05** (feature, In, chat only, proof: scenario) Permission limit of a delegated subagent · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697) [3](https://github.com/audio-dog/cogwork/issues/1524#issuecomment-7602635332)
  - In t3code: A delegated subagent cannot have more permission than its parent.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/subagents.md`
    - `.repos/t3code/docs/user/permission-modes.md`
    - `.repos/t3code/apps/server/src/mcp/delegatedTaskModes.ts`
    - `.repos/t3code/apps/server/src/mcp/OrchestratorMcpService.ts`
    - `.repos/t3code/apps/server/src/mcp/threadAccess.ts`
    - `.repos/t3code/apps/server/src/mcp/McpToolAccess.ts`
  - Acceptance lines
    - In [subagents-3.md](subagents-3.md): SA-05.1
    - In [subagents-4.md](subagents-4.md): SA-05.2, SA-05.3, SA-05.4
  - Rows that bear on it
    - In [mcp-project-skills-5.md](mcp-project-skills-5.md): AM-03, AM-08
    - In [approvals-questions-8.md](approvals-questions-8.md): TO-11
    - In [plan-mode-4.md](plan-mode-4.md): SL-05, AS-5301
    - In [issues-6.md](issues-6.md): TO-22
    - In [approvals-questions-12.md](approvals-questions-12.md): TO-40
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The list of the Subagents

A person finds each Subagent of a thread in one list, and opens its timeline from there.

<!-- decisions:features SA-03 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **SA-03** (feature, In, chat only, proof: scenario) Agents view · Reason: Now Lineage (TH-42) and SA-08 · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: An Agents list in the thread opens the timeline of each subagent, in the right panel or the main view.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/subagents.md`
    - `.repos/t3code/apps/web/src/components/chat/ThreadSubagentsPanel.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ThreadRelationshipsControl.tsx`
    - `.repos/t3code/apps/web/src/components/chat/SideThreadPane.tsx`
    - `.repos/t3code/apps/web/src/hooks/useSideThreadTrigger.ts`
    - `.repos/t3code/apps/web/src/lib/sideChatPane.ts`
    - `.repos/t3code/packages/client-runtime/src/state/threadSubagents.ts`
  - Acceptance lines
    - In [subagents-4.md](subagents-4.md): SA-03.1, SA-03.2, SA-03.3
  - Rows that bear on it
    - **SA-08** (feature, In, chat only, proof: scenario) Subagents tab (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
    - **TH-42** (feature, In, chat only, proof: scenario) Lineage: parent, forks, subagents, side chats (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
    - In [plan-mode-4.md](plan-mode-4.md): CM-30
    - In [mcp-project-skills-8.md](mcp-project-skills-8.md): LP-294
    - In [settings-appearance-17.md](settings-appearance-17.md): SP-CH-10, SP-CH-11
    - In [approvals-questions-6.md](approvals-questions-6.md): SP-CH-14
    - In [diffs-files-3.md](diffs-files-3.md): MA-616
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The tab "Subagents"

The right panel has the list of the Subagents beside the conversation.

<!-- decisions:features SA-08 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **SA-08** (feature, In, chat only, proof: scenario) Subagents tab (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: A tab in the right panel shows a tree of subagents with status and time. The person opens one, stops one, or stops a workflow. The tab opens automatically when proactive panels are on.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/thread-sidebar.md`
    - `.repos/t3code/apps/web/src/components/chat/ThreadSubagentsPanel.tsx`
    - `.repos/t3code/apps/web/src/components/chat/threadSubagentsPanel.logic.ts`
    - `.repos/t3code/apps/web/src/components/chat/RightPanelSurfaceContent.tsx`
    - `.repos/t3code/apps/web/src/components/chat/V2LifecycleRow.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ThreadRelationshipIcon.tsx`
    - `.repos/t3code/apps/web/src/components/chat/SubagentTooltipContent.tsx`
    - `.repos/t3code/apps/web/src/components/chat/AgentElapsed.tsx`
    - `.repos/t3code/packages/client-runtime/src/state/threadSubagents.ts`
    - `.repos/t3code/packages/client-runtime/src/state/subagentDisplay.ts`
    - `.repos/t3code/apps/web/src/hooks/useProactivePanels.ts`
    - `.repos/t3code/apps/web/src/hooks/useSideThreadTrigger.ts`
    - `.repos/t3code/apps/web/src/components/ChatView.logic.ts`
    - `.repos/t3code/apps/web/src/rightPanelStore.ts`
  - Acceptance lines
    - In [subagents-4.md](subagents-4.md): SA-08.1, SA-08.2, SA-08.3, SA-08.4, SA-08.5, SA-08.6, SA-08.7, SA-08.8, SA-08.9, SA-08.10, SA-08.11, SA-08.12, SA-08.13, SA-08.14, SA-08.15
  - Rows that bear on it
    - In [plan-mode-4.md](plan-mode-4.md): CM-30
    - In [subagents-3.md](subagents-3.md): CM-31
    - In [subagents-4.md](subagents-4.md): LP-140, LP-151, AS-5307, AS-5308
    - In [diffs-files-10.md](diffs-files-10.md): LP-148
    - In [subagents-2.md](subagents-2.md): HE-03, HT-517, HT-515
    - In [mcp-project-skills-5.md](mcp-project-skills-5.md): AM-08, SL-40
    - In [plan-mode-3.md](plan-mode-3.md): WR-Q3
    - In [diffs-files-3.md](diffs-files-3.md): WR-67, MA-616
    - In [diffs-files-6.md](diffs-files-6.md): SP-DI-10, SP-DI-11, SP-DI-15
    - In [settings-appearance-17.md](settings-appearance-17.md): SP-CH-10, SP-CH-11
    - In [approvals-questions-6.md](approvals-questions-6.md): SP-CH-14
    - In [harness-test-recordings.md](harness-test-recordings.md): MA-101
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The next sections

The sections that come after this point are in these files:

- [subagents-9.md](subagents-9.md)
- [subagents-10.md](subagents-10.md)
