# Approval requests and questions of the agent

This area is the part of the chat in which the agent waits for the person. The agent asks for an
approval before it does an action, or it asks a question. The person answers in the open thread. The
area has the request in the timeline, the card of a Subagent, the drawer of a question, and the
question before a push that runs local Git hooks. The status of the thread row, the notifications and
the cards for a secret or for a sign-in are in other areas. So is a request whose Harness process is gone.

The words are those of the glossaries. An **approval request** and an **agent question** go from the
agent to the person.

## The approval request

The person decides about an action before the agent does it.

<!-- decisions:features AQ-01 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **AQ-01** (feature, In, chat only, proof: scenario) Approval request: Approve, Always allow this session, Decline, Cancel · Reason: Claude, Codex. Cursor: not in the first build (#1521) Change (2026-12-21): Cursor gets the approval request in the first build (CU-04). · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-agent-control.md) [2](https://github.com/audio-dog/cogwork/issues/1521#issuecomment-7569784580) [3](https://github.com/audio-dog/cogwork/issues/1537#issuecomment-7928515547)
  - In t3code: The agent asks before a command or a file change. The person selects Approve, Always allow this session, or Decline. More options come from the provider. Changed: The default buttons are Cancel, Decline, Always allow this session, Approve (S `ComposerPendingApprovalActions.tsx:27`).
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/permission-modes.md`
    - `.repos/t3code/apps/web/src/components/chat/ComposerPendingApprovalActions.tsx`
    - `.repos/t3code/apps/web/src/components/chat/TimelinePendingApprovalRow.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ApprovalText.tsx`
    - `.repos/t3code/apps/web/src/components/chat/TimelineWorkEntryRow.tsx`
    - `.repos/t3code/apps/web/src/components/chat/usePendingThreadRequests.ts`
    - `.repos/t3code/apps/web/src/components/chat/useComposerTypingGuard.ts`
    - `.repos/t3code/packages/client-runtime/src/state/threadRequests.ts`
    - `.repos/t3code/packages/client-runtime/src/work-log/threadFeed.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/RuntimeRequestService.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Adapters/ClaudeAdapterV2.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Adapters/CodexAdapterV2.ts`
  - Acceptance lines
    - In [approvals-questions-2.md](approvals-questions-2.md): AQ-01.1, AQ-01.2, AQ-01.3, AQ-01.4, AQ-01.5, AQ-01.6, AQ-01.7, AQ-01.8, AQ-01.9, AQ-01.10, AQ-01.11, AQ-01.12, AQ-01.13, AQ-01.14, AQ-01.15, AQ-01.16, AQ-01.17, AQ-01.18, AQ-01.19, AQ-01.20, AQ-01.21, AQ-01.22, AQ-01.23, AQ-01.24, AQ-01.25, AQ-01.26, AQ-01.27, AQ-01.28, AQ-01.29, AQ-01.30, AQ-01.31, AQ-01.32, AQ-01.33, AQ-01.34, AQ-01.35, AQ-01.36, AQ-01.37, AQ-01.38, AQ-01.39, AQ-01.40, AQ-01.41, AQ-01.42, AQ-01.43, AQ-01.44, AQ-01.45
  - Rows that bear on it
    - In [approvals-questions-2.md](approvals-questions-2.md): HI-41, HI-43, CU-04, HI-42, LP-219, LP-255, HI-40
    - In [approvals-questions-3.md](approvals-questions-3.md): HI-44, SP-A5, CU-02, HI-02, HI-07, HI-10, PO-11, HI-A7, HT-304, HT-401, HT-402, HT-403, HT-407, HT-410, HT-816, SP-12, SL-18, SL-19, SL-22
    - In [harness-test-cases-2.md](harness-test-cases-2.md): HC-6, HC-7, HC-9, HC-11
    - In [harness-test-cases-4.md](harness-test-cases-4.md): HT-408, AS-7703, AS-7701
    - In [approvals-questions-4.md](approvals-questions-4.md): PO-01, PO-05, PO-60, PO-61, MA-406, MA-407, MA-706, MA-707, MA-712, MA-714, MA-722, MA-723, MA-731, MA-751, MA-754, MA-911, MA-1005, MA-1006
    - In [search-activity-2.md](search-activity-2.md): SS-42, SS-45
    - In [search-activity-3.md](search-activity-3.md): SS-52, SS-56
    - In [approvals-questions-5.md](approvals-questions-5.md): MA-1007, MA-1018, MA-1020, MA-126, MA-128, MA-129, MA-1206, MA-Q3, MA-Q15, CX-03, AM-04, EN-17, EN-18, EN-19, BG-18, HT-815
    - In [approvals-questions-6.md](approvals-questions-6.md): HT-1202, FK-13, LP-262, SP-CH-14, WR-64, PO-31, MA-622, RD-2102, CX-05, HI-47, SP-13, PO-A1
    - In [deletion-desktop.md](deletion-desktop.md): MA-328
    - In [harness-test-cases-5.md](harness-test-cases-5.md): AS-7711, AS-7713
    - In [harness-test-recordings-5.md](harness-test-recordings-5.md): ES-14, ES-15
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## A decline with a text

The person tells the agent what to do in place of the action.

<!-- decisions:features AQ-02 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **AQ-02** (feature, In, chat only, proof: scenario) Decline with feedback · Reason: Claude · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-agent-control.md)
  - In t3code: While an approval waits, a typed reply declines it and gives the text to the agent.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/permission-modes.md`
    - `.repos/t3code/apps/server/src/orchestration-v2/Adapters/ClaudeAdapterV2.ts`
    - `.repos/t3code/apps/web/src/components/chat/ChatComposer.tsx`
    - `.repos/t3code/apps/web/src/components/chat/useComposerSend.ts`
    - `.repos/t3code/packages/client-runtime/src/state/threadRequests.ts`
    - `.repos/t3code/apps/web/src/components/chat/usePendingThreadRequests.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/RuntimeRequestService.ts`
  - Acceptance lines
    - In [approvals-questions-6.md](approvals-questions-6.md): AQ-02.1, AQ-02.2, AQ-02.3, AQ-02.4, AQ-02.5, AQ-02.6, AQ-02.7, AQ-02.8, AQ-02.9
  - Rows that bear on it
    - In [approvals-questions-2.md](approvals-questions-2.md): HI-41
    - In [approvals-questions-6.md](approvals-questions-6.md): HI-45, LP-259, HI-A3, HT-1303, LP-287, AS-6101, LP-D11
    - In [harness-test-cases-2.md](harness-test-cases-2.md): HC-8
    - In [approvals-questions-4.md](approvals-questions-4.md): MA-714
    - In [harness-test-cases-4.md](harness-test-cases-4.md): AS-7701
    - In [harness-test-recordings.md](harness-test-recordings.md): MA-101
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The approval request of a Subagent

A person answers a Subagent from the parent thread, with no change to a different thread.

<!-- decisions:features AQ-03 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **AQ-03** (feature, In, chat only, proof: scenario) An approval of a subagent shows in the parent thread · Reason: Codex · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-agent-control.md)
  - In t3code: An approval request of a subagent shows in the parent thread with the name of the subagent.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/permission-modes.md`
    - `.repos/t3code/apps/web/src/components/chat/ChildThreadApprovals.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ComposerPendingApprovalActions.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ApprovalText.tsx`
    - `.repos/t3code/apps/web/src/state/threads.ts`
    - `.repos/t3code/packages/client-runtime/src/state/threadRequests.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Adapters/CodexAdapterV2.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Adapters/ClaudeAdapterV2.ts`
  - Acceptance lines
    - In [approvals-questions-6.md](approvals-questions-6.md): AQ-03.1, AQ-03.2, AQ-03.3, AQ-03.4, AQ-03.5, AQ-03.6
    - In [approvals-questions-7.md](approvals-questions-7.md): AQ-03.7, AQ-03.8, AQ-03.9, AQ-03.10, AQ-03.11, AQ-03.12, AQ-03.13, AQ-03.14, AQ-03.15, AQ-03.16, AQ-03.17, AQ-03.18, AQ-03.19
  - Rows that bear on it
    - In [approvals-questions-2.md](approvals-questions-2.md): HI-40, LP-255, HI-41
    - In [approvals-questions-7.md](approvals-questions-7.md): LP-260, PO-12, HI-13, BG-19, HT-409, PO-A6, AS-6105, AS-6205
    - In [approvals-questions-4.md](approvals-questions-4.md): PO-05, PO-60, MA-706, MA-707
    - In [harness-test-cases-2.md](harness-test-cases-2.md): HC-11
    - In [approvals-questions-3.md](approvals-questions-3.md): HT-407, HI-44, SL-19, HI-02
    - In [approvals-questions-6.md](approvals-questions-6.md): HI-45
    - In [approvals-questions-5.md](approvals-questions-5.md): MA-128
    - In [harness-test-cases-4.md](harness-test-cases-4.md): AS-7701
    - In [harness-test-recordings.md](harness-test-recordings.md): MA-101
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The question of the agent

The agent asks the person for a decision or for a fact that it cannot find.

<!-- decisions:features AQ-04 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **AQ-04** (feature, In, chat only, proof: scenario) Question from the agent · Reason: Claude, Codex. Cursor through a custom tool (+) (#1521) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-agent-control.md) [2](https://github.com/audio-dog/cogwork/issues/1521#issuecomment-7569784580)
  - In t3code: The agent asks a question with choices. The person selects one, types an answer, or dismisses the question. Changed: With focus in the answer box, Option or Alt plus a digit selects an option (S `ComposerPendingUserInputPanel.tsx`, added).
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/question-attachments.md`
    - `.repos/t3code/apps/web/src/components/chat/ComposerPendingUserInputPanel.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ComposerBanner.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ComposerPrimaryActions.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ChatComposer.tsx`
    - `.repos/t3code/apps/web/src/components/chat/usePendingThreadRequests.ts`
    - `.repos/t3code/apps/web/src/components/chat/TimelineWorkEntryRow.tsx`
    - `.repos/t3code/apps/web/src/pendingUserInput.ts`
    - `.repos/t3code/packages/client-runtime/src/state/pendingUserInput.ts`
    - `.repos/t3code/packages/client-runtime/src/work-log/userInput.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Adapters/ClaudeAdapterV2.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Adapters/CodexAdapterV2.ts`
  - Acceptance lines
    - In [approvals-questions-7.md](approvals-questions-7.md): AQ-04.1, AQ-04.2, AQ-04.3, AQ-04.4, AQ-04.5, AQ-04.6, AQ-04.7, AQ-04.8, AQ-04.9, AQ-04.10, AQ-04.11, AQ-04.12, AQ-04.13, AQ-04.14, AQ-04.15, AQ-04.16, AQ-04.17, AQ-04.18, AQ-04.19, AQ-04.20, AQ-04.21, AQ-04.22, AQ-04.23
    - In [approvals-questions-8.md](approvals-questions-8.md): AQ-04.24, AQ-04.25, AQ-04.26, AQ-04.27, AQ-04.28, AQ-04.29, AQ-04.30, AQ-04.31, AQ-04.32, AQ-04.33, AQ-04.34, AQ-04.35, AQ-04.36, AQ-04.37, AQ-04.38, AQ-04.39, AQ-04.40, AQ-04.41, AQ-04.42, AQ-04.43, AQ-04.44, AQ-04.45, AQ-04.46, AQ-04.47, AQ-04.48, AQ-04.49, AQ-04.50, AQ-04.51, AQ-04.52, AQ-04.53
  - Rows that bear on it
    - In [approvals-questions-8.md](approvals-questions-8.md): HI-46, HI-48, CU-03, TO-11, LP-261, TO-21, HI-03
    - In [approvals-questions-2.md](approvals-questions-2.md): LP-219, HI-40
    - In [approvals-questions-3.md](approvals-questions-3.md): HI-44, HI-02, HI-07, SL-18, SL-19, SL-22, HT-304, SP-12
    - In [approvals-questions-4.md](approvals-questions-4.md): PO-60, PO-61, MA-406, MA-407, MA-714, MA-1006, PO-05
    - In [harness-test-cases-2.md](harness-test-cases-2.md): HC-10
    - In [approvals-questions-9.md](approvals-questions-9.md): HT-404, HT-405, HT-406, HT-821, AM-10, MA-713, MA-910, MA-915, MA-1023, MA-1030, EN-23, BG-17, LP-266, LP-267, AS-6102, AS-6103, AS-6106, RD-1035, HT-804, EN-22, AS-4106
    - In [search-activity-2.md](search-activity-2.md): SS-42, SS-45
    - In [search-activity-3.md](search-activity-3.md): SS-52, SS-56
    - In [approvals-questions-6.md](approvals-questions-6.md): LP-262, LP-287, SP-CH-14, WR-64, LP-D11, MA-622, RD-2102, CX-05, HI-47
    - In [deletion-desktop.md](deletion-desktop.md): MA-328
    - In [harness-test-recordings-3.md](harness-test-recordings-3.md): CP-08
    - In [harness-test-recordings-5.md](harness-test-recordings-5.md): ES-14, ES-15
    - In [harness-test-cases-4.md](harness-test-cases-4.md): AS-7701
    - In [harness-test-recordings.md](harness-test-recordings.md): MA-101
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Files and images in an answer

A log or a picture can say more than a typed answer. No UI prototype shows this case, so its lines come from the
UI of t3code (CD-04).

<!-- decisions:features AQ-05 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **AQ-05** (feature, In, chat only, proof: scenario) Files and images in an answer · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-agent-control.md)
  - In t3code: The person attaches files or pastes an image with a typed answer.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/question-attachments.md`
    - `.repos/t3code/apps/web/src/questionAttachments.ts`
    - `.repos/t3code/apps/web/src/components/chat/useComposerAttachmentIntake.ts`
    - `.repos/t3code/apps/web/src/components/chat/ComposerAttachmentStrip.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ChatComposer.tsx`
    - `.repos/t3code/apps/web/src/components/chat/usePendingThreadRequests.ts`
    - `.repos/t3code/apps/web/src/components/chat/TimelineWorkEntryRow.tsx`
    - `.repos/t3code/packages/client-runtime/src/work-log/userInput.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ThreadMessageIntake.ts`
    - `.repos/t3code/apps/server/src/provider/userInputAttachments.ts`
  - Acceptance lines
    - In [approvals-questions-10.md](approvals-questions-10.md): AQ-05.1, AQ-05.2, AQ-05.3, AQ-05.4, AQ-05.5, AQ-05.6, AQ-05.7, AQ-05.8, AQ-05.9, AQ-05.10, AQ-05.11, AQ-05.12, AQ-05.13, AQ-05.14, AQ-05.15, AQ-05.16, AQ-05.17, AQ-05.18, AQ-05.19, AQ-05.20, AQ-05.21, AQ-05.22, AQ-05.23
  - Rows that bear on it
    - In [approvals-questions-10.md](approvals-questions-10.md): SS-21, MA-444, MA-1008, LP-286, LP-280, MA-624, AS-4102
    - In [approvals-questions-8.md](approvals-questions-8.md): LP-261
    - In [approvals-questions-9.md](approvals-questions-9.md): AS-6106
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## A question while the agent works

An answer can be useful and not necessary for the next step of the work.

<!-- decisions:features AQ-06 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **AQ-06** (feature, In, chat only, proof: scenario) A question while the agent continues to work · Reason: Codex · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-agent-control.md)
  - In t3code: The agent asks and continues. The answer steers the turn or starts a new one. Changed: Now read in source: Codex makes a question with `responseCapability: "message"` (`CodexAdapterV2.ts:5548`). The label can go.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/providers-codex.md`
    - `.repos/t3code/apps/web/src/pendingUserInput.ts`
    - `.repos/t3code/apps/web/src/components/chat/ComposerPendingUserInputPanel.tsx`
    - `.repos/t3code/apps/web/src/components/chat/usePendingThreadRequests.ts`
    - `.repos/t3code/packages/client-runtime/src/state/threadRequests.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Orchestrator.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ThreadMessageIntake.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Adapters/CodexAdapterV2.ts`
  - Acceptance lines
    - In [approvals-questions-10.md](approvals-questions-10.md): AQ-06.1, AQ-06.2, AQ-06.3, AQ-06.4, AQ-06.5
    - In [approvals-questions-11.md](approvals-questions-11.md): AQ-06.6, AQ-06.7, AQ-06.8, AQ-06.9, AQ-06.10, AQ-06.11, AQ-06.12, AQ-06.13, AQ-06.14, AQ-06.15, AQ-06.16, AQ-06.17
  - Rows that bear on it
    - In [approvals-questions-8.md](approvals-questions-8.md): HI-46, LP-261, HI-48
    - In [approvals-questions-11.md](approvals-questions-11.md): HE-15, ET-21, MA-1004, AS-6104, WR-47
    - In [approvals-questions-2.md](approvals-questions-2.md): HI-40
    - In [approvals-questions-3.md](approvals-questions-3.md): HI-44, HI-02
    - In [approvals-questions-4.md](approvals-questions-4.md): PO-60, PO-61, MA-406, MA-407
    - In [approvals-questions-9.md](approvals-questions-9.md): LP-267, AS-6102, AS-4106
    - In [harness-test-recordings-2.md](harness-test-recordings-2.md): MA-421
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The next sections

The sections that come after this point are in these files:

- [approvals-questions-13.md](approvals-questions-13.md)
