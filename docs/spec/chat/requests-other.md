# Other requests of the agent

The agent asks the person for more than a command and a file change. It asks to use an external app,
and it tells the person that an MCP server needs a sign-in. This area holds these two, and four things
that apply to each request of the agent. A person can answer an approval request with a message. A
person can read why the request came. The app shows a request that nobody can answer now. An agent can
answer a question of a second thread. The card of a request, its buttons and the drawer of a question
are in the part of the approval requests and the agent questions.

## An external app

A tool of an MCP server acts in an app outside Cogwork, for example in Linear.

<!-- decisions:features AQ-08 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **AQ-08** (feature, In, chat only, proof: scenario) An agent asks to use an external app · Reason: Claude, Codex. Claude also shows an MCP elicitation as an approval. · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-agent-control.md) [2](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions.md)
  - In t3code: The agent asks to use an external app. The person allows once, for the session, or always. Changed: Claude also shows an MCP elicitation as an approval, with the app name (S `ClaudeAdapterV2.ts:14464`). The notes file says "Codex only".
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/providers-codex.md`
    - `.repos/t3code/apps/server/src/provider/CodexMcpElicitation.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Adapters/CodexAdapterV2.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Adapters/ClaudeAdapterV2.ts`
    - `.repos/t3code/packages/client-runtime/src/state/threadRequests.ts`
    - `.repos/t3code/apps/web/src/components/chat/TimelinePendingApprovalRow.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ComposerPendingApprovalActions.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ApprovalText.tsx`
  - Acceptance lines
    - In [requests-other-2.md](requests-other-2.md): AQ-08.1, AQ-08.2, AQ-08.3, AQ-08.4, AQ-08.5, AQ-08.6, AQ-08.7, AQ-08.8, AQ-08.9, AQ-08.10, AQ-08.11, AQ-08.12, AQ-08.13, AQ-08.14, AQ-08.15, AQ-08.16, AQ-08.17, AQ-08.18, AQ-08.19, AQ-08.20, AQ-08.21, AQ-08.22, AQ-08.23, AQ-08.24, AQ-08.25, AQ-08.26, AQ-08.27, AQ-08.28, AQ-08.29, AQ-08.30
  - Rows that bear on it
    - In [approvals-questions-2.md](approvals-questions-2.md): HI-40, HI-41, HI-42, HI-43, CU-04, LP-255
    - In [approvals-questions-5.md](approvals-questions-5.md): AM-04, MA-1007, EN-17, HT-815, MA-1206, BG-18, MA-Q3, EN-18
    - In [approvals-questions-3.md](approvals-questions-3.md): HI-44, SP-A5, HT-816, HI-02
    - In [approvals-questions-4.md](approvals-questions-4.md): MA-754, MA-911, MA-706, MA-707, PO-60, MA-1005
    - In [harness-test-cases-2.md](harness-test-cases-2.md): HC-6, HC-9
    - In [harness-test-recordings-3.md](harness-test-recordings-3.md): CP-03
    - In [requests-other-2.md](requests-other-2.md): AS-6201
    - In [approvals-questions-6.md](approvals-questions-6.md): LP-262
    - In [issues-8.md](issues-8.md): AS-6504
    - In [harness-test-cases-4.md](harness-test-cases-4.md): AS-7701
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## A sign-in for an MCP server

The Harness keeps the sign-in of its MCP servers. The card in the thread is the way to start it.

<!-- decisions:features AQ-09 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **AQ-09** (feature, In, chat only, proof: scenario) Sign-in notice for an MCP server · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-agent-control.md)
  - In t3code: An MCP server needs OAuth. The thread shows Sign in. The person approves in the browser and pastes the redirect URL.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/tools.md`
    - `.repos/t3code/apps/web/src/components/chat/McpSignInAction.tsx`
    - `.repos/t3code/apps/web/src/components/chat/McpSignInCard.tsx`
    - `.repos/t3code/apps/web/src/components/chat/McpSignInDialog.tsx`
    - `.repos/t3code/apps/web/src/components/chat/TimelineWorkEntryRow.tsx`
    - `.repos/t3code/packages/client-runtime/src/state/threadCommands.ts`
    - `.repos/t3code/apps/server/src/mcpApps/McpSignIn.ts`
    - `.repos/t3code/apps/server/src/serverSettings.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Adapters/ClaudeAdapterV2.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Adapters/CodexAdapterV2.ts`
    - `.repos/t3code/packages/shared/src/oauthCallback.ts`
  - Acceptance lines
    - In [requests-other-2.md](requests-other-2.md): AQ-09.1, AQ-09.2, AQ-09.3, AQ-09.4, AQ-09.5, AQ-09.6, AQ-09.7, AQ-09.8, AQ-09.9, AQ-09.10, AQ-09.11, AQ-09.12, AQ-09.13
    - In [requests-other-3.md](requests-other-3.md): AQ-09.14, AQ-09.15, AQ-09.16, AQ-09.17, AQ-09.18, AQ-09.19, AQ-09.20, AQ-09.21, AQ-09.22, AQ-09.23
  - Rows that bear on it
    - In [approvals-questions-2.md](approvals-questions-2.md): HI-40
    - In [requests-other-3.md](requests-other-3.md): LP-264, SL-21, SP-TO-128, AM-09, AM-11, AS-6202, AS-6203
    - In [mcp-settings-agent-4.md](mcp-settings-agent-4.md): SP-D20
    - In [verification-proof-3.md](verification-proof-3.md): AS-2332
    - In [notifications-3.md](notifications-3.md): SET-01
    - In [mcp-settings-agent-8.md](mcp-settings-agent-8.md): QG-2, SP-TO-155
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## A message while an approval request waits

A person who does not agree with an action often wants to write what to do in its place.

<!-- decisions:features AQ-10 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **AQ-10** (feature, In, chat only, proof: scenario) A message typed while an approval waits declines it (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-agent-control.md)
  - In t3code: A message sent while an approval waits declines the shown approvals and goes to the agent. Placeholder: "Send a message to decline and redirect the agent".
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/permission-modes.md`
    - `.repos/t3code/apps/web/src/components/chat/ChatComposer.tsx`
    - `.repos/t3code/apps/web/src/components/chat/useComposerSend.ts`
    - `.repos/t3code/apps/web/src/components/chat/composerSend.logic.ts`
    - `.repos/t3code/apps/web/src/components/chat/composerTypingGuard.ts`
    - `.repos/t3code/apps/web/src/components/chat/useComposerTypingGuard.ts`
    - `.repos/t3code/packages/client-runtime/src/state/threadRequests.ts`
  - Acceptance lines
    - In [requests-other-3.md](requests-other-3.md): AQ-10.1, AQ-10.2, AQ-10.3, AQ-10.4, AQ-10.5, AQ-10.6, AQ-10.7, AQ-10.8, AQ-10.9, AQ-10.10, AQ-10.11, AQ-10.12, AQ-10.13, AQ-10.14, AQ-10.15, AQ-10.16, AQ-10.17, AQ-10.18, AQ-10.19, AQ-10.20, AQ-10.21, AQ-10.22, AQ-10.23
  - Rows that bear on it
    - In [approvals-questions-6.md](approvals-questions-6.md): HI-45, LP-259, LP-262, HI-A3, LP-287, HT-1303, LP-D11, AS-6101
    - In [requests-other-3.md](requests-other-3.md): HI-20, AM-05
    - In [approvals-questions-2.md](approvals-questions-2.md): HI-41, LP-255
    - In [composer-send-4.md](composer-send-4.md): LP-229
    - In [composer-send-3.md](composer-send-3.md): LP-282
    - In [approvals-questions-7.md](approvals-questions-7.md): LP-260, AS-6205
    - In [harness-test-cases-2.md](harness-test-cases-2.md): HC-8
    - In [approvals-questions-4.md](approvals-questions-4.md): MA-731, PO-05
    - In [approvals-questions-3.md](approvals-questions-3.md): HT-402
    - In [requests-other-4.md](requests-other-4.md): AS-6209
    - In [harness-test-cases-4.md](harness-test-cases-4.md): AS-7701
    - In [harness-test-recordings.md](harness-test-recordings.md): TS-05, MA-101
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The cause of an approval request

A person who selected Full access does not expect a request. The cause tells the person what to change.

<!-- decisions:features AQ-11 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **AQ-11** (feature, In, chat only, proof: scenario) "Why am I being asked this?" (N) · Reason: Claude · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-agent-control.md)
  - In t3code: In Full access, an approval explains its cause: an ask rule of the agent, or a safety check of the agent.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/permission-modes.md`
    - `.repos/t3code/packages/client-runtime/src/state/threadRequests.ts`
    - `.repos/t3code/apps/web/src/components/chat/TimelinePendingApprovalRow.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ChildThreadApprovals.tsx`
    - `.repos/t3code/apps/server/src/orchestration-v2/Adapters/ClaudeAdapterV2.ts`
  - Acceptance lines
    - In [requests-other-4.md](requests-other-4.md): AQ-11.1, AQ-11.2, AQ-11.3, AQ-11.4, AQ-11.5, AQ-11.6, AQ-11.7, AQ-11.8
  - Rows that bear on it
    - In [requests-other-4.md](requests-other-4.md): LP-256, AS-6206
    - In [approvals-questions-5.md](approvals-questions-5.md): MA-1007
    - In [approvals-questions-3.md](approvals-questions-3.md): SP-A5, HT-410
    - In [approvals-questions-4.md](approvals-questions-4.md): MA-1006
    - In [approvals-questions-2.md](approvals-questions-2.md): LP-255
    - In [approvals-questions-7.md](approvals-questions-7.md): LP-260
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## A request with no Harness process

An approval request lives in the Harness process. This feature is for the time after that process ends.

<!-- decisions:features AQ-12 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **AQ-12** (feature, In, chat only, proof: scenario) A request whose agent process is gone says so (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-agent-control.md)
  - In t3code: The row says "Provider process is gone. Interrupt or restart the run to respond." After recovery, a question takes its answer as a message.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/chat/TimelinePendingApprovalRow.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ChildThreadApprovals.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ComposerPendingUserInputPanel.tsx`
    - `.repos/t3code/packages/client-runtime/src/state/threadRequests.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ProviderRuntimeRecoveryService.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ProviderSessionManager.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Orchestrator.ts`
  - Acceptance lines
    - In [requests-other-4.md](requests-other-4.md): AQ-12.1, AQ-12.2, AQ-12.3, AQ-12.4, AQ-12.5, AQ-12.6, AQ-12.7, AQ-12.8, AQ-12.9, AQ-12.10, AQ-12.11, AQ-12.12, AQ-12.13, AQ-12.14
  - Rows that bear on it
    - In [approvals-questions-6.md](approvals-questions-6.md): HI-47, PO-31, LP-259, LP-287
    - In [requests-other-4.md](requests-other-4.md): PO-40, LP-258, PO-41, PO-63, HT-605, HI-65, LP-63, BG-20
    - In [approvals-questions-8.md](approvals-questions-8.md): HI-46, LP-261
    - In [out-of-scope-groups-2.md](out-of-scope-groups-2.md): PO-42
    - In [approvals-questions-3.md](approvals-questions-3.md): SP-12
    - In [approvals-questions-7.md](approvals-questions-7.md): LP-260
    - In [search-activity-2.md](search-activity-2.md): SS-42, SS-45
    - In [harness-test-cases.md](harness-test-cases.md): HT-606
    - In [requests-other-5.md](requests-other-5.md): AS-6207, NW-41
    - In [approvals-questions-2.md](approvals-questions-2.md): LP-255
    - In [approvals-questions-4.md](approvals-questions-4.md): PO-61, MA-406
    - In [harness-test-cases-4.md](harness-test-cases-4.md): AS-7706
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## An agent answers a question of a second thread

An agent that gives work to a second thread knows the task, so it can answer many questions about it.

<!-- decisions:features AQ-13 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **AQ-13** (feature, In, chat only, proof: scenario) An agent answers the pending question of a second thread (N) (T) · Reason: `t3_pending_request` · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-agent-control.md)
  - Files of t3code to read before the build
    - `.repos/t3code/apps/server/src/mcp/toolkits/thread/tools.ts`
    - `.repos/t3code/apps/server/src/mcp/toolkits/thread/handlers.ts`
    - `.repos/t3code/apps/server/src/mcp/McpToolAccess.ts`
    - `.repos/t3code/apps/server/src/mcp/delegatedTaskModes.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/DelegatedTaskQuestionReactor.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Orchestrator.ts`
  - Acceptance lines
    - In [requests-other-5.md](requests-other-5.md): AQ-13.1, AQ-13.2, AQ-13.3, AQ-13.4, AQ-13.5, AQ-13.6, AQ-13.7, AQ-13.8, AQ-13.9, AQ-13.10, AQ-13.11, AQ-13.13, AQ-13.14, AQ-13.15, AQ-13.16, AQ-13.17, AQ-13.18, AQ-13.19, AQ-13.20, AQ-13.21, AQ-13.22
  - Rows that bear on it
    - In [notifications-3.md](notifications-3.md): AM-13
    - In [approvals-questions-8.md](approvals-questions-8.md): TO-11, LP-261, HI-46
    - In [requests-other-5.md](requests-other-5.md): TO-61, SL-20, LP-62, AS-6208, AS-6701, LP-33
    - In [mcp-project-skills-5.md](mcp-project-skills-5.md): AM-03, AM-08
    - In [composer-input-mentions-4.md](composer-input-mentions-4.md): TO-10
    - In [requests-other-3.md](requests-other-3.md): AM-05
    - In [approvals-questions-9.md](approvals-questions-9.md): AM-10, AS-6103
    - In [issues-6.md](issues-6.md): TO-22, TO-23, TO-30
    - In [approvals-questions-12.md](approvals-questions-12.md): TO-40
    - In [mcp-project-skills-8.md](mcp-project-skills-8.md): TO-60
    - In [approvals-questions-2.md](approvals-questions-2.md): HI-40, LP-255
    - In [approvals-questions-6.md](approvals-questions-6.md): HI-47
    - In [approvals-questions-3.md](approvals-questions-3.md): PO-11, HI-02
    - In [approvals-questions-4.md](approvals-questions-4.md): PO-60, MA-407
    - In [plan-mode-4.md](plan-mode-4.md): CM-30, HI-63
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Not in this spec

This feature has a different answer than In.

<!-- decisions:out-of-scope AQ-14 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **AQ-14** (feature, Never, chat only, proof: none, the answer is Never) An agent answers the pending approval of a second thread (N) (T) · Reason: #1524, AM-05: the person chose a mode that asks the person · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-agent-control.md) [2](https://github.com/audio-dog/cogwork/issues/1524#issuecomment-7602635332) [3](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7602704771)
  - Rows that bear on it
    - In [mcp-project-skills-5.md](mcp-project-skills-5.md): AM-03
    - In [requests-other-3.md](requests-other-3.md): AM-05
    - In [requests-other-5.md](requests-other-5.md): SL-20
<!-- prettier-ignore-end -->
<!-- decisions:end -->
