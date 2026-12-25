# Turns stop resume: the next sections of the area (part 6)

This file continues [turns-stop-resume.md](turns-stop-resume.md). It holds the next sections of that
file.

## Compact the conversation

A long conversation fills the context of the model, and each turn then costs more. A compaction replaces
the history with a summary.

<!-- decisions:features TC-12 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TC-12** (feature, In, chat only, proof: scenario) Compact the conversation · Reason: Threshold and idle: Claude · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: `/compact` makes the context smaller. Claude also has an auto-compact threshold and a Compact chip for idle threads.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/providers-claude.md`
    - `.repos/t3code/apps/web/src/components/chat/compaction.logic.ts`
    - `.repos/t3code/apps/web/src/components/chat/ComposerPrimaryActions.tsx`
    - `.repos/t3code/apps/web/src/components/chat/useComposerSend.ts`
    - `.repos/t3code/apps/web/src/components/ChatView.tsx`
    - `.repos/t3code/apps/web/src/components/chat/MessagesTimeline.tsx`
    - `.repos/t3code/apps/web/src/components/chat/MessagesTimeline.logic.ts`
    - `.repos/t3code/packages/client-runtime/src/state/contextWindow.ts`
    - `.repos/t3code/packages/client-runtime/src/state/composerDispatch.ts`
    - `.repos/t3code/packages/shared/src/claudeCompaction.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Adapters/ClaudeAdapterV2.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Adapters/CodexAdapterV2.ts`
    - `.repos/t3code/packages/provider-cursor/src/server/adapter.ts`
  - Acceptance lines
    - In [turns-stop-resume-4.md](turns-stop-resume-4.md): TC-12.1, TC-12.2, TC-12.3, TC-12.4, TC-12.5, TC-12.6, TC-12.7, TC-12.8, TC-12.9, TC-12.10, TC-12.11, TC-12.12, TC-12.13, TC-12.14, TC-12.15, TC-12.16, TC-12.17, TC-12.18, TC-12.19, TC-12.20, TC-12.21, TC-12.22, TC-12.23, TC-12.24, TC-12.25, TC-12.26, TC-12.27, TC-12.28, TC-12.29, TC-12.30, TC-12.31, TC-12.32, TC-12.33
  - Rows that bear on it
    - In [composer-commands-drafts-2.md](composer-commands-drafts-2.md): HI-55, HI-A1, LP-289, HI-01, PH-42
    - In [timeline-lines-2.md](timeline-lines-2.md): LP-221, MA-415
    - In [harness-setup-options-5.md](harness-setup-options-5.md): LP-288, SL-14, SP-HA-211, SP-HA-229, MA-418, AS-5904, AS-3606
    - In [turns-send-queue-6.md](turns-send-queue-6.md): HI-23, HT-207
    - In [search-activity-9.md](search-activity-9.md): LP-208
    - In [out-of-scope-groups-3.md](out-of-scope-groups-3.md): LP-217
    - In [models-list-meter-5.md](models-list-meter-5.md): HE-14
    - In [harness-test-cases-2.md](harness-test-cases-2.md): HC-2
    - In [harness-test-cases-3.md](harness-test-cases-3.md): HC-21
    - In [turns-stop-resume-4.md](turns-stop-resume-4.md): HT-719
    - In [turns-stop-resume-5.md](turns-stop-resume-5.md): HT-1319, HT-1320, ET-20, AS-5909
    - In [harness-test-recordings-2.md](harness-test-recordings-2.md): MA-420, MA-421, MA-422
    - In [turns-send-queue-7.md](turns-send-queue-7.md): MA-711, AS-5908
    - In [composer-commands-drafts-3.md](composer-commands-drafts-3.md): AS-5902, AS-5907
    - In [composer-send-3.md](composer-send-3.md): LP-281
    - In [git-guards-4.md](git-guards-4.md): CM-02
    - In [threads-panel-4.md](threads-panel-4.md): CM-03
    - In [mcp-project-skills-8.md](mcp-project-skills-8.md): AS-6503
    - In [harness-test-cases-4.md](harness-test-cases-4.md): AS-7707, AS-7701
    - In [harness-test-recordings.md](harness-test-recordings.md): TS-05, MA-101
    - In [verification-proof-7.md](verification-proof-7.md): AS-2351, AS-2353
<!-- prettier-ignore-end -->
<!-- decisions:end -->
