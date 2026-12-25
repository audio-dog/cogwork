# Approvals questions: the next sections of the area (part 13)

This file continues [approvals-questions.md](approvals-questions.md). It holds the next sections of that
file.

## The question before a push that runs Git hooks

The hooks of a Repository are code that runs on the machine of the person.

<!-- decisions:features AQ-07 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **AQ-07** (feature, In, chat only, proof: scenario) A push that runs local Git hooks asks first · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-agent-control.md)
  - In t3code: Below Full access, a push that runs local Git hooks asks each time and names the hooks.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/permission-modes.md`
    - `.repos/t3code/apps/web/src/components/chat/PushHooksApprovalDetails.tsx`
    - `.repos/t3code/apps/web/src/components/chat/TimelinePendingApprovalRow.tsx`
    - `.repos/t3code/packages/client-runtime/src/state/threadRequests.ts`
    - `.repos/t3code/apps/server/src/mcp/toolkits/pullRequests/handlers.ts`
    - `.repos/t3code/apps/server/src/mcp/McpClientInput.ts`
    - `.repos/t3code/packages/provider-core/src/server/McpProviderSessions.ts`
    - `.repos/t3code/apps/server/src/git/GitManager.ts`
    - `.repos/t3code/apps/server/src/vcs/GitVcsDriver.ts`
    - `.repos/t3code/apps/server/src/vcs/GitVcsDriverCore.ts`
    - `.repos/t3code/apps/web/src/components/chat/ChildThreadApprovals.tsx`
    - `.repos/t3code/apps/server/src/workspace/TaskFolders.ts`
  - Acceptance lines
    - In [approvals-questions-11.md](approvals-questions-11.md): AQ-07.1, AQ-07.2, AQ-07.3, AQ-07.4, AQ-07.5, AQ-07.6, AQ-07.7, AQ-07.8, AQ-07.9, AQ-07.10, AQ-07.11, AQ-07.12, AQ-07.13, AQ-07.14, AQ-07.15, AQ-07.16, AQ-07.17, AQ-07.18, AQ-07.19, AQ-07.20, AQ-07.21, AQ-07.22, AQ-07.23, AQ-07.24, AQ-07.25, AQ-07.26, AQ-07.27, AQ-07.28
    - In [approvals-questions-12.md](approvals-questions-12.md): AQ-07.29
  - Rows that bear on it
    - In [approvals-questions-5.md](approvals-questions-5.md): AM-04, MA-Q3
    - In [approvals-questions-12.md](approvals-questions-12.md): GC-63, LP-257, MA-1001, MA-1009, SP-18, SP-20, TO-40
    - In [approvals-questions-8.md](approvals-questions-8.md): TO-11
    - In [approvals-questions-4.md](approvals-questions-4.md): PO-60
    - In [approvals-questions-2.md](approvals-questions-2.md): HI-40, HI-41, LP-255
    - In [approvals-questions-3.md](approvals-questions-3.md): HI-44, HI-02, SL-19
    - In [approvals-questions-6.md](approvals-questions-6.md): HI-45, AS-6101
    - In [approvals-questions-9.md](approvals-questions-9.md): AM-10, MA-1030, MA-910
    - In [approvals-questions-7.md](approvals-questions-7.md): LP-260
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Rows that a later row replaced

These rows belong to no feature. The words of each one name the row that has its place.

<!-- decisions:rows HI-49, LP-136, LP-137 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **HI-49** (decision, chat only, proof: none, replaced by CU-04) Replaced by CU-04. · Reason: [#1521](https://github.com/audio-dog/cogwork/issues/1521); SP-16. Change (2026-12-21): The approval request for Cursor is in the first build (CU-04). · Sources: [1](https://github.com/audio-dog/cogwork/issues/1526#issuecomment-7599714008) [2](https://github.com/audio-dog/cogwork/issues/1537#issuecomment-7928515547)
- **LP-136** (prototype item, words, shared, proof: none, replaced by LP-255) Replaced by LP-255. · Reason: `chat/TimelinePendingApprovalRow.tsx`, `chat/ComposerPendingApprovalActions.tsx` | S | Serves: AQ · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/research/chat-home-layout-prototype-catalog-home-and-first-pass.md) [2](https://github.com/audio-dog/cogwork/issues/1535#issuecomment-7715376958)
- **LP-137** (prototype item, layout, shared, proof: none, replaced by LP-261) Replaced by LP-261. · Reason: `chat/ComposerPendingUserInputPanel.tsx` | S | Serves: AQ · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/research/chat-home-layout-prototype-catalog-home-and-first-pass.md) [2](https://github.com/audio-dog/cogwork/issues/1535#issuecomment-7715376958)
<!-- prettier-ignore-end -->
<!-- decisions:end -->
