# Plan mode, the plan card and the task list of the agent

This area is about work that an agent plans before it does the work, and about the task list that it
keeps during the work. Its parts are plan mode of a thread, the plan card in the timeline, the status
of a plan that waits, the task list in the thread details card, and the start of a thread in plan mode
by an agent or by a Workflow step.

The other statuses of a thread row, and the thread details card itself, are in the file of the area
"threads-panel" of this folder.

## Plan mode

This feature is for work that needs a check before the agent starts it.

<!-- decisions:features PL-01 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **PL-01** (feature, In, chat only, proof: scenario) Plan mode: the agent makes a plan and does not edit · Reason: Only an agent Tool or a Workflow step sets it · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-agent-control.md)
  - In t3code: A thread has an interaction mode: `default` or `plan`. `/plan` and `/default` are t3code slash commands. In plan mode the agent makes a plan and does not edit. I did not find the control that sets it (see the notes). Changed: `/plan` and `/default` are not offered in a client. No web or mobile control sets `plan`. CO-10 names the same two commands.
  - Files of t3code to read before the build
    - `.repos/t3code/packages/contracts/src/providerPolicy.ts`
    - `.repos/t3code/apps/web/src/components/chat/useComposerSend.ts`
    - `.repos/t3code/apps/web/src/components/ChatView.tsx`
    - `.repos/t3code/apps/server/src/orchestration-v2/Orchestrator.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/RuntimePolicy.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ProviderSessionTransitionPolicy.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Adapters/ClaudeAdapterV2.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Adapters/CodexAdapterV2.ts`
    - `.repos/t3code/packages/provider-cursor/src/server/adapter.ts`
  - Acceptance lines
    - In [plan-mode-2.md](plan-mode-2.md): PL-01.1, PL-01.2, PL-01.3, PL-01.4, PL-01.5, PL-01.6, PL-01.7, PL-01.8, PL-01.9, PL-01.10, PL-01.11, PL-01.12
  - Rows that bear on it
    - In [models-picker-permissions-10.md](models-picker-permissions-10.md): HI-50
    - In [models-list-meter-6.md](models-list-meter-6.md): HI-51
    - In [composer-commands-drafts-2.md](composer-commands-drafts-2.md): FS-D6
    - In [plan-mode-2.md](plan-mode-2.md): HI-A4, HI-52, SL-16, HT-1201, ET-13, TO-09, AS-3003
    - In [harness-test-cases-2.md](harness-test-cases-2.md): HC-12, HC-14, HC-13
    - In [approvals-questions-6.md](approvals-questions-6.md): HT-1202
    - In [approvals-questions-9.md](approvals-questions-9.md): HT-405
    - In [approvals-questions-8.md](approvals-questions-8.md): HI-03, HI-48
    - In [mcp-project-skills-5.md](mcp-project-skills-5.md): PO-22
    - In [git-branches-commit-8.md](git-branches-commit-8.md): PO-23
    - In [approvals-questions-4.md](approvals-questions-4.md): MA-1005
    - In [diffs-rewind-toolbar-4.md](diffs-rewind-toolbar-4.md): PH-70
    - In [harness-setup-accounts-19.md](harness-setup-accounts-19.md): AM-02
    - In [git-branches-commit-7.md](git-branches-commit-7.md): GC-22
    - In [approvals-questions-5.md](approvals-questions-5.md): AM-04, EN-17, EN-18, MA-Q3
    - In [issues-4.md](issues-4.md): PM-35
    - In [process-rules-3.md](process-rules-3.md): DL-06
    - In [harness-test-cases-4.md](harness-test-cases-4.md): AS-7701
    - In [harness-test-recordings.md](harness-test-recordings.md): MA-101
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The plan card

This feature is for the person who reads a plan or uses its text in a different place.

<!-- decisions:features PL-02 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **PL-02** (feature, In, chat only, proof: scenario) Plan card: expand, copy, download, save, quote · Reason: Also shows when Claude calls its exit-plan tool · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-agent-control.md)
  - In t3code: The plan shows as a card. The person expands it, copies it, downloads it as Markdown, saves it to the workspace, or quotes from it.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/chat/ProposedPlanCard.tsx`
    - `.repos/t3code/apps/web/src/proposedPlan.ts`
    - `.repos/t3code/packages/shared/src/proposedPlanText.ts`
    - `.repos/t3code/apps/web/src/components/chat/TimelineAssistantRows.tsx`
    - `.repos/t3code/apps/web/src/components/chat/MessagesTimeline.logic.ts`
    - `.repos/t3code/apps/web/src/components/chat/AssistantCitationSource.tsx`
    - `.repos/t3code/apps/web/src/components/chat/citationProcedure.ts`
    - `.repos/t3code/apps/web/src/session-logic.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Adapters/ClaudeAdapterV2.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Adapters/CodexAdapterV2.ts`
    - `.repos/t3code/packages/provider-cursor/src/server/adapter.ts`
    - `.repos/t3code/apps/web/src/components/chat/AssistantSelectionToolbar.tsx`
    - `.repos/t3code/apps/server/src/workspace/WorkspaceFileSystem.ts`
    - `.repos/t3code/apps/server/src/workspace/WorkspacePaths.ts`
  - Acceptance lines
    - In [plan-mode-2.md](plan-mode-2.md): PL-02.1, PL-02.2, PL-02.3, PL-02.4, PL-02.5, PL-02.6, PL-02.7, PL-02.8, PL-02.9, PL-02.10, PL-02.11, PL-02.12, PL-02.13, PL-02.14, PL-02.15, PL-02.16, PL-02.17, PL-02.18, PL-02.19
  - Rows that bear on it
    - In [plan-mode-2.md](plan-mode-2.md): HI-52, ET-13, HT-1201
    - In [composer-commands-drafts-5.md](composer-commands-drafts-5.md): LP-240, LP-239
    - In [harness-test-cases-2.md](harness-test-cases-2.md): HC-13
    - In [composer-commands-drafts-2.md](composer-commands-drafts-2.md): FS-D6
    - In [out-of-scope-groups-3.md](out-of-scope-groups-3.md): LP-217
    - In [composer-commands-drafts-4.md](composer-commands-drafts-4.md): LP-290
    - In [harness-test-recordings-2.md](harness-test-recordings-2.md): MA-420, MA-421, MA-422
    - In [approvals-questions-6.md](approvals-questions-6.md): RD-2102
    - In [deletion-desktop.md](deletion-desktop.md): MA-328
    - In [harness-test-cases-4.md](harness-test-cases-4.md): AS-7701
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The status of a plan that waits

This feature is for the person who looks for the threads that need them.

<!-- decisions:features PL-03 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **PL-03** (feature, In, chat only, proof: scenario) "Plan Ready" status on the thread row · Reason: Only for a thread in plan mode · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-agent-control.md)
  - In t3code: The thread row shows that a plan waits for the person. Changed: "Plan Ready" needs the mode `plan` (S `web/components/Sidebar.logic.ts:1348`). A person cannot set it, so the status shows only for PL-05 threads. I did not confirm this in a running app.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/Sidebar.logic.ts`
    - `.repos/t3code/apps/web/src/components/ThreadStatusIndicators.tsx`
    - `.repos/t3code/packages/client-runtime/src/state/threadInbox.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ProjectionStore.ts`
  - Acceptance lines
    - In [plan-mode-2.md](plan-mode-2.md): PL-03.1, PL-03.2, PL-03.3, PL-03.4, PL-03.5, PL-03.6, PL-03.7, PL-03.8, PL-03.9
  - Rows that bear on it
    - In [plan-mode-2.md](plan-mode-2.md): HI-52, HT-1201, AS-3003
    - In [plan-mode-3.md](plan-mode-3.md): WR-46, WR-Q2, AS-308, WR-Q3, WR-39, WR-A4, MA-323, AS-3001
    - In [models-list-meter-6.md](models-list-meter-6.md): HI-51
    - In [notifications-4.md](notifications-4.md): MA-325
    - In [harness-test-cases-2.md](harness-test-cases-2.md): HC-13
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The task list of the agent

This feature is for the person who follows the progress of a long turn.

<!-- decisions:features PL-04 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **PL-04** (feature, In, chat only, proof: scenario) Task list of the agent in the thread details · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-agent-control.md)
  - In t3code: The thread details show the todo list of the agent and how many items are done.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/providers-claude.md`
    - `.repos/t3code/apps/web/src/components/chat/ThreadDetailsTasks.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ThreadDetailsPanel.tsx`
    - `.repos/t3code/apps/web/src/components/chat/threadDetailsItems.ts`
    - `.repos/t3code/apps/web/src/session-logic.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ProviderEventIngestor.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Adapters/ClaudeAdapterV2.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Adapters/CodexAdapterV2.ts`
    - `.repos/t3code/packages/provider-cursor/src/server/adapter.ts`
  - Acceptance lines
    - In [plan-mode-3.md](plan-mode-3.md): PL-04.1, PL-04.2, PL-04.3, PL-04.4, PL-04.5, PL-04.6, PL-04.7, PL-04.8, PL-04.9, PL-04.10
  - Rows that bear on it
    - **TH-24** (feature, In, chat only, proof: scenario) Thread details card · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
    - In [diffs-rewind-toolbar-4.md](diffs-rewind-toolbar-4.md): PH-70
    - In [git-branches-commit-9.md](git-branches-commit-9.md): LP-293
    - In [plan-mode-3.md](plan-mode-3.md): HT-104, ET-14, MA-412, SP-AP-48
    - In [harness-test-recordings-2.md](harness-test-recordings-2.md): MA-419, MA-420, MA-421, MA-422
    - In [harness-test-recordings-6.md](harness-test-recordings-6.md): MA-423
    - In [harness-test-recordings.md](harness-test-recordings.md): MA-101
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## A thread that starts in plan mode

This feature is for an agent, or the author of a Workflow, that needs a plan before the work.

<!-- decisions:features PL-05 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **PL-05** (feature, In, chat only, proof: scenario) An agent or a Workflow step starts a thread in plan mode (N) (T) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-agent-control.md)
  - In t3code: An agent starts a thread in plan mode, or a workflow step sets it.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/workflows.md`
    - `.repos/t3code/apps/server/src/mcp/toolkits/project/tools.ts`
    - `.repos/t3code/apps/server/src/mcp/toolkits/project/handlers.ts`
    - `.repos/t3code/apps/server/src/mcp/McpToolAccess.ts`
    - `.repos/t3code/apps/server/src/mcp/OrchestratorMcpService.ts`
    - `.repos/t3code/apps/server/src/mcp/delegatedTaskModes.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/DispatchModeLimit.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ThreadLaunchService.ts`
    - `.repos/t3code/apps/server/src/workflows/workflowAgent.ts`
    - `.repos/t3code/apps/server/src/workflows/WorkflowAgentThreads.ts`
    - `.repos/t3code/packages/contracts/src/orchestratorMcp.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Orchestrator.ts`
  - Acceptance lines
    - In [plan-mode-3.md](plan-mode-3.md): PL-05.1, PL-05.2
    - In [plan-mode-4.md](plan-mode-4.md): PL-05.3, PL-05.4, PL-05.5, PL-05.6, PL-05.7, PL-05.8, PL-05.9, PL-05.10, PL-05.11, PL-05.12, PL-05.13, PL-05.14, PL-05.15, PL-05.16
  - Rows that bear on it
    - In [models-picker-permissions-10.md](models-picker-permissions-10.md): HI-50, SP-14
    - In [notifications-3.md](notifications-3.md): WM-06
    - In [approvals-questions-8.md](approvals-questions-8.md): TO-11
    - In [composer-commands-drafts-2.md](composer-commands-drafts-2.md): FS-D6
    - In [plan-mode-2.md](plan-mode-2.md): SL-16, HI-52, HT-1201, AS-3003
    - In [models-list-meter-6.md](models-list-meter-6.md): HI-51
    - In [harness-test-cases-2.md](harness-test-cases-2.md): HC-12
    - In [plan-mode-4.md](plan-mode-4.md): MA-509, TO-08, TO-A3, HI-63, SL-05, CM-12, CM-30, WM-20, NW-40, SL-25, WR-35, AS-3002, AS-5301, WM-70, AS-7301
    - In [mcp-project-skills-8.md](mcp-project-skills-8.md): TO-60
    - In [mcp-project-skills-5.md](mcp-project-skills-5.md): AM-03
    - In [plan-mode-3.md](plan-mode-3.md): WR-Q3, WR-Q2, MA-323, AS-3001
    - In [notifications-4.md](notifications-4.md): MA-325
    - In [approvals-questions-5.md](approvals-questions-5.md): MA-Q3
    - In [harness-test-cases-4.md](harness-test-cases-4.md): AS-7701
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## What a Scenario of this area needs

Two lines of this area start from, or end in, a thing that the Scenarios of the other areas do not
use. The area "verification-proof" of this folder has the other abilities of a Scenario.

<!-- decisions:rows AS-3004, AS-3005 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **AS-3004** (assumption, open, chat only, proof: module-test) The line PL-02.10 ends in a file that the app downloads, and AS-2321 replaces the calls of the browser, an editor, the file manager, a notification and the clipboard, and not a download. The spec assumes that the fixture of a Scenario keeps each file that the window downloads in the instance folder, with no dialog of the system, and that a Scenario reads the name and the text of each such file. The other choice: no Scenario checks the download, PL-02.10 goes, and a test of the module proves the name and the text of the file. · Reason: AS-2321 gives the same rule for the other things that leave the window: nothing reaches the machine of the person, and the Scenario reads what the app gave to the system.
- **AS-3005** (assumption, open, chat only, proof: module-test) The lines PL-04.1 and PL-04.3 to PL-04.10 start from a task list that the agent writes, with given tasks, and AS-2308 names the values that a Scenario gives to a turn: the task list is not one of them. The spec assumes that a Scenario gives a turn of the fake Harness one task list or more, each as the full list of its tasks with the text and the state (pending, in progress, completed) of each task, and that the fake sends each list in the form of its Harness (MA-412). The other choice: the Recording of the case HT-1-04 holds one fixed list, and these lines use the tasks of that Recording. · Reason: AS-2308 gives a Scenario the text of a reply, of a plan and of a question in the same way. MA-412: each Harness sends the task list as a full copy, so a value is one full list.
<!-- prettier-ignore-end -->
<!-- decisions:end -->
