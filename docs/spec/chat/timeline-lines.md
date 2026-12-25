# The timeline: lines, Tool results, sent messages and error rows

This area is about the single parts of the timeline of a thread. A line marks a change of the thread
itself: a new model, a new Harness, a stop. A Tool call opens to a result that fits its type. A sent
message shows who sent it and if the agent read it. A row shows a failure or a usage limit. Three
settings change how each part looks.

The folds of a turn, the scroll position and the parts of a reply are in a different file of this
folder. The banner above the composer at a usage limit is with the feature that owns it.

## Lifecycle lines

A person reads in the timeline where the model or the Harness changed, where the conversation was
compacted, and where the work stopped.

<!-- decisions:features TL-7 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TL-7** (feature, In, chat only, proof: scenario) Lifecycle lines (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: Lines mark: Run interrupted (with the reason), a model or effort change, Context handoff, Forked from conversation, Created thread, Thread moved, and Context compacted with token counts.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/chat/V2LifecycleRow.tsx`
    - `.repos/t3code/apps/web/src/components/chat/MessagesTimeline.tsx`
    - `.repos/t3code/apps/web/src/components/chat/TimelineSystemDivider.tsx`
    - `.repos/t3code/apps/web/src/components/chat/TimelineV2EventRow.tsx`
    - `.repos/t3code/apps/web/src/components/chat/TimelineUserMessageRow.tsx`
    - `.repos/t3code/apps/web/src/components/chat/MessagesTimeline.logic.ts`
    - `.repos/t3code/packages/client-runtime/src/handoff.ts`
    - `.repos/t3code/packages/client-runtime/src/contractLabels.ts`
    - `.repos/t3code/packages/client-runtime/src/work-log/presentation.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/modelSwitch.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/runInterruptResult.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ProviderTurnStartService.ts`
  - Acceptance lines
    - In [timeline-lines-2.md](timeline-lines-2.md): TL-7.1, TL-7.2, TL-7.3, TL-7.4, TL-7.5, TL-7.6, TL-7.7, TL-7.8, TL-7.9, TL-7.10, TL-7.11, TL-7.12, TL-7.13, TL-7.14, TL-7.15, TL-7.16, TL-7.17, TL-7.18, TL-7.19, TL-7.20, TL-7.21, TL-7.22, TL-7.23
  - Rows that bear on it
    - In [notifications-4.md](notifications-4.md): HA-32
    - In [diffs-rewind-toolbar-4.md](diffs-rewind-toolbar-4.md): PH-61
    - In [models-picker-permissions-3.md](models-picker-permissions-3.md): LP-222
    - In [share-handoff-4.md](share-handoff-4.md): PH-A1
    - In [diffs-rewind-toolbar-3.md](diffs-rewind-toolbar-3.md): PH-A2
    - In [models-picker-permissions-7.md](models-picker-permissions-7.md): PH-60, AS-420, AS-3905
    - In [subagents-3.md](subagents-3.md): LP-207, AS-5704
    - In [out-of-scope-groups-3.md](out-of-scope-groups-3.md): LP-217
    - In [timeline-lines-2.md](timeline-lines-2.md): LP-221, HI-53, MA-415, HE-17, ET-6, AS-5702, AS-5703, AS-5705, AS-5707
    - In [diffs-rewind-toolbar-2.md](diffs-rewind-toolbar-2.md): PH-01
    - In [share-handoff-3.md](share-handoff-3.md): PH-03
    - In [composer-send-4.md](composer-send-4.md): PH-82
    - In [projects-settings-11.md](projects-settings-11.md): HA-25
    - In [harness-test-recordings-2.md](harness-test-recordings-2.md): MA-416
    - In [models-list-meter-5.md](models-list-meter-5.md): HE-14
    - In [requests-other-4.md](requests-other-4.md): PO-40, PO-41
    - In [search-activity-2.md](search-activity-2.md): SS-42
    - In [harness-test-recordings-5.md](harness-test-recordings-5.md): ES-16, ES-18
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Tool results by type

A person opens a Tool call and reads its result in the form that fits it.

<!-- decisions:features TL-8 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TL-8** (feature, In, chat only, proof: scenario) Tool results by type (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: An open tool row shows a result for its type: a file read with line numbers and syntax colours, search hits grouped by file, web results as links, tool images, and a strip of the images that the agent looked at.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/chat/V2ItemInspector.tsx`
    - `.repos/t3code/apps/web/src/components/chat/FileReadResult.tsx`
    - `.repos/t3code/apps/web/src/components/chat/V2ItemInspector.logic.ts`
    - `.repos/t3code/apps/web/src/components/chat/FileSearchResults.tsx`
    - `.repos/t3code/apps/web/src/components/chat/FileToolResult.tsx`
    - `.repos/t3code/apps/web/src/components/chat/TimelineWorkEntryRow.tsx`
    - `.repos/t3code/apps/web/src/components/chat/TimelineWorkGroupRows.tsx`
    - `.repos/t3code/apps/web/src/components/chat/WorkLog.tsx`
    - `.repos/t3code/apps/web/src/components/chat/markdownImageGallery.ts`
    - `.repos/t3code/packages/client-runtime/src/work-log/itemDetail.ts`
    - `.repos/t3code/packages/client-runtime/src/work-log/presentation.ts`
    - `.repos/t3code/packages/shared/src/toolActivityCopy.ts`
    - `.repos/t3code/apps/web/src/components/chat/MessagesTimeline.logic.ts`
  - Acceptance lines
    - In [timeline-lines-2.md](timeline-lines-2.md): TL-8.1, TL-8.2, TL-8.3, TL-8.4
    - In [timeline-lines-3.md](timeline-lines-3.md): TL-8.5, TL-8.6, TL-8.7, TL-8.8, TL-8.9, TL-8.10, TL-8.11, TL-8.12, TL-8.13, TL-8.14, TL-8.15, TL-8.16, TL-8.17, TL-8.18, TL-8.19, TL-8.20, TL-8.21, TL-8.22, TL-8.23
  - Rows that bear on it
    - In [timeline-lines-3.md](timeline-lines-3.md): HE-08, LP-212, LP-213, LP-215, MA-703, HT-105, ET-7
    - In [search-activity-8.md](search-activity-8.md): LP-210, SS-A3, AS-5708
    - In [composer-commands-drafts-7.md](composer-commands-drafts-7.md): LP-216
    - In [diffs-rewind-toolbar-6.md](diffs-rewind-toolbar-6.md): HE-07
    - In [approvals-questions-10.md](approvals-questions-10.md): SS-21
    - In [mcp-settings-agent-10.md](mcp-settings-agent-10.md): MA-429
    - In [harness-test-recordings-2.md](harness-test-recordings-2.md): MA-419, MA-420, MA-421, MA-422
    - In [mcp-project-skills-6.md](mcp-project-skills-6.md): HE-09
    - In [composer-input-mentions-2.md](composer-input-mentions-2.md): PH-62
    - In [diffs-files-4.md](diffs-files-4.md): FS-A2
    - In [settings-appearance-4.md](settings-appearance-4.md): MA-609
    - In [harness-setup-accounts-14.md](harness-setup-accounts-14.md): MA-610
    - In [composer-commands-drafts-6.md](composer-commands-drafts-6.md): MA-621
    - In [approvals-questions-6.md](approvals-questions-6.md): RD-2102
    - In [deletion-desktop.md](deletion-desktop.md): MA-328
    - In [harness-test-recordings.md](harness-test-recordings.md): MA-101
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Sent message display

A person finds their own messages in a long thread, and sees which messages came from a Trigger, from
an agent or from Cogwork.

<!-- decisions:features TL-9 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TL-9** (feature, In, chat only, proof: scenario) Sent message display (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: A long sent message folds ("Show full message"). An automation prompt folds with "Open automation". A steer shows "Steer · waiting to be read". A review comment shows as a card with its diff lines.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/chat/TimelineUserMessageRow.tsx`
    - `.repos/t3code/apps/web/src/components/chat/UserMessageReviewCommentCard.tsx`
    - `.repos/t3code/apps/web/src/components/chat/TimelineUserMessageRow.logic.ts`
    - `.repos/t3code/apps/web/src/components/chat/useTallEnoughToFold.ts`
    - `.repos/t3code/apps/web/src/components/chat/UserMessageContextChips.tsx`
    - `.repos/t3code/apps/web/src/components/chat/TimelineRowParts.tsx`
    - `.repos/t3code/apps/web/src/components/chat/MessageCopyButton.tsx`
    - `.repos/t3code/packages/client-runtime/src/userMessage.ts`
    - `.repos/t3code/apps/web/src/reviewCommentContext.ts`
  - Acceptance lines
    - In [timeline-lines-3.md](timeline-lines-3.md): TL-9.1, TL-9.2, TL-9.3, TL-9.4, TL-9.5, TL-9.6, TL-9.7, TL-9.8, TL-9.9, TL-9.10, TL-9.11, TL-9.12, TL-9.13, TL-9.14, TL-9.15, TL-9.16, TL-9.17, TL-9.18, TL-9.19, TL-9.20, TL-9.21, TL-9.22, TL-9.23, TL-9.24, TL-9.25, TL-9.26
    - In [timeline-lines-4.md](timeline-lines-4.md): TL-9.27, TL-9.28, TL-9.29, TL-9.30
  - Rows that bear on it
    - In [timeline-lines-4.md](timeline-lines-4.md): LP-227, LP-228, WE-107, WM-40, SS-44, ET-8, AS-2907, MA-625, AS-2908, AS-2920, AS-5801
    - In [composer-commands-drafts-5.md](composer-commands-drafts-5.md): CM-11, MA-614
    - In [composer-send-4.md](composer-send-4.md): LP-229, LP-234
    - In [composer-commands-drafts-4.md](composer-commands-drafts-4.md): LP-233, MA-434, SP-AP-181
    - In [approvals-questions-3.md](approvals-questions-3.md): HI-02
    - In [requests-other-3.md](requests-other-3.md): HI-20
    - In [harness-test-recordings-6.md](harness-test-recordings-6.md): MA-427, MA-435
    - In [composer-commands-drafts-6.md](composer-commands-drafts-6.md): MA-621, LP-232
    - In [subagents-7.md](subagents-7.md): AS-5706
    - In [approvals-questions-6.md](approvals-questions-6.md): MA-622, RD-2102
    - In [approvals-questions-10.md](approvals-questions-10.md): MA-624
    - In [settings-appearance-4.md](settings-appearance-4.md): MA-608
    - In [subagents-3.md](subagents-3.md): MA-626
    - In [deletion-desktop.md](deletion-desktop.md): MA-328
    - In [git-branches-commit-8.md](git-branches-commit-8.md): AS-4703
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The agent shows a message before the turn ends

The agent shows a text that the person needs to read in full while the work continues.

<!-- decisions:features TL-10 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TL-10** (feature, In, chat only, proof: scenario) The agent shows a message before the turn ends (N) (T) · Reason: `send_to_user` · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: The agent calls `send_to_user`. The text shows as a reply before the turn ends.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/server/src/mcp/toolkits/message/tools.ts`
    - `.repos/t3code/apps/web/src/components/chat/TimelineAssistantRows.tsx`
    - `.repos/t3code/apps/server/src/mcp/toolkits/message/handlers.ts`
    - `.repos/t3code/packages/shared/src/toolOutput.ts`
    - `.repos/t3code/apps/web/src/session-logic.ts`
    - `.repos/t3code/apps/web/src/components/chat/MessagesTimeline.logic.ts`
  - Acceptance lines
    - In [timeline-lines-4.md](timeline-lines-4.md): TL-10.1, TL-10.2, TL-10.3, TL-10.4, TL-10.5, TL-10.6, TL-10.8, TL-10.9
  - Rows that bear on it
    - In [approvals-questions-8.md](approvals-questions-8.md): TO-11
    - In [git-branches-commit-8.md](git-branches-commit-8.md): FS-R2
    - In [share-handoff-2.md](share-handoff-2.md): LP-238
    - In [approvals-questions-5.md](approvals-questions-5.md): AM-04, EN-18, MA-Q3
    - In [mcp-project-skills-6.md](mcp-project-skills-6.md): HE-09
    - In [timeline-lines-4.md](timeline-lines-4.md): ET-9, RD-1319
    - In [notifications-3.md](notifications-3.md): TO-A6
    - In [composer-commands-drafts-5.md](composer-commands-drafts-5.md): MA-614
    - In [out-of-scope-groups-3.md](out-of-scope-groups-3.md): LP-217
    - In [notifications-4.md](notifications-4.md): AS-5203
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Error row and usage limit row

A person sees that a turn failed, and why.

<!-- decisions:features TL-11 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TL-11** (feature, In, chat only, proof: scenario) Error row; usage limit row (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: A failed turn shows an error row with the message. A usage limit row gives the reset time.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/chat/TimelineWorkEntryRow.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ThreadErrorBanner.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ChatBannerLane.tsx`
    - `.repos/t3code/apps/web/src/components/settings/ExpandableText.tsx`
    - `.repos/t3code/packages/client-runtime/src/state/threadExecution.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ProviderEventIngestor.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/RestartContinuation.ts`
    - `.repos/t3code/apps/web/src/session-logic.ts`
  - Acceptance lines
    - In [timeline-lines-4.md](timeline-lines-4.md): TL-11.1, TL-11.2, TL-11.3, TL-11.4, TL-11.5, TL-11.6, TL-11.7, TL-11.8, TL-11.9, TL-11.10, TL-11.11
    - In [timeline-lines-5.md](timeline-lines-5.md): TL-11.12, TL-11.13, TL-11.14, TL-11.15, TL-11.16, TL-11.17, TL-11.18, TL-11.19, TL-11.20, TL-11.21
  - Rows that bear on it
    - In [timeline-lines-5.md](timeline-lines-5.md): PO-06, HA-19, SL-30, MA-312, MA-414, HE-11, HE-19, ET-10, MA-1301, AS-5905, AS-6807, AS-5906
    - In [diffs-rewind-toolbar-5.md](diffs-rewind-toolbar-5.md): LP-265
    - In [share-handoff-3.md](share-handoff-3.md): PH-03
    - In [composer-input-mentions-2.md](composer-input-mentions-2.md): PH-62
    - In [share-handoff-4.md](share-handoff-4.md): MA-106
    - In [harness-test-recordings-2.md](harness-test-recordings-2.md): MA-413, MA-420, MA-421, MA-422
    - In [harness-test-recordings-6.md](harness-test-recordings-6.md): MA-437
    - In [harness-setup-accounts-14.md](harness-setup-accounts-14.md): HT-1015, MA-610
    - In [composer-send-2.md](composer-send-2.md): MA-623
    - In [timeline-lines-2.md](timeline-lines-2.md): AS-5703
    - In [requests-other-4.md](requests-other-4.md): PO-40, PO-41
    - In [models-picker-permissions-3.md](models-picker-permissions-3.md): LP-222
    - In [threads-panel-4.md](threads-panel-4.md): HT-1008
    - In [harness-test-recordings-5.md](harness-test-recordings-5.md): ES-5
    - In [approvals-questions-6.md](approvals-questions-6.md): RD-2102
    - In [deletion-desktop.md](deletion-desktop.md): MA-328
    - In [harness-test-recordings.md](harness-test-recordings.md): MA-101
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Chat width, time format and word wrap

A person sets the width of the chat, the form of each time and the wrap of long lines.

<!-- decisions:features TL-12 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TL-12** (feature, In, chat only, proof: scenario) Chat width, time format, word wrap (N) (S) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: Chat width, time format, and word wrap for code.
  - Files of t3code to read before the build
    - `.repos/t3code/packages/contracts/src/settings.ts`
    - `.repos/t3code/apps/web/src/components/settings/AppearanceSettingsPanel.tsx`
    - `.repos/t3code/apps/web/src/components/settings/TypographySettings.tsx`
    - `.repos/t3code/apps/web/src/components/settings/SettingsPanels.tsx`
    - `.repos/t3code/apps/web/src/appInit.tsx`
    - `.repos/t3code/apps/web/src/index.css`
    - `.repos/t3code/apps/web/src/timestampFormat.ts`
    - `.repos/t3code/apps/web/src/components/chat/TimelineRowParts.tsx`
    - `.repos/t3code/apps/web/src/components/chat/MarkdownCodeBlock.tsx`
    - `.repos/t3code/apps/web/src/components/DiffPanel.tsx`
    - `.repos/t3code/apps/web/src/components/files/FilePreviewPanel.tsx`
  - Acceptance lines
    - In [timeline-lines-5.md](timeline-lines-5.md): TL-12.1, TL-12.2, TL-12.3, TL-12.4, TL-12.5
    - In [timeline-lines-6.md](timeline-lines-6.md): TL-12.6, TL-12.7, TL-12.8, TL-12.9, TL-12.10, TL-12.11, TL-12.12, TL-12.13, TL-12.14, TL-12.15, TL-12.16, TL-12.17, TL-12.18, TL-12.19, TL-12.20, TL-12.21, TL-12.22, TL-12.23, TL-12.24, TL-12.25, TL-12.26, TL-12.27
  - Rows that bear on it
    - In [composer-send-4.md](composer-send-4.md): LP-231
    - In [models-list-meter-5.md](models-list-meter-5.md): SP-AP-32, SP-AP-195
    - In [composer-commands-drafts-6.md](composer-commands-drafts-6.md): SP-AP-152, SP-AP-169, SP-AP-180
    - In [diffs-files-3.md](diffs-files-3.md): SP-GE-27
    - In [notifications-3.md](notifications-3.md): SP-GE-35
    - In [timeline-lines-6.md](timeline-lines-6.md): SP-GE-55, SP-GE-25, AS-5710
    - In [composer-send-2.md](composer-send-2.md): LP-120
    - In [terminal-actions-2.md](terminal-actions-2.md): LP-245
    - In [harness-test-recordings-8.md](harness-test-recordings-8.md): MA-627
    - In [composer-send-5.md](composer-send-5.md): LP-236
    - In [harness-test-recordings-2.md](harness-test-recordings-2.md): MA-439
    - In [verification-proof-4.md](verification-proof-4.md): AS-2322
    - In [settings-frame-15.md](settings-frame-15.md): AS-5709
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Rows with no feature

These rows describe the first form of a sent message, of a work group and of a line between rules.
Later rows of the prototype replace them, and the features above list those rows.

<!-- decisions:rows LP-131, LP-134, LP-135 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **LP-131** (prototype item, layout, shared, proof: none, replaced by LP-201 to LP-294) Replaced by LP-201 to LP-294. · Reason: `chat/TimelineUserMessageRow.tsx` | W | Serves: HI-20 · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/research/chat-home-layout-prototype-catalog-home-and-first-pass.md) [2](https://github.com/audio-dog/cogwork/issues/1535#issuecomment-7715376958)
- **LP-134** (prototype item, behaviour, shared, proof: none, replaced by LP-201 to LP-294) Replaced by LP-201 to LP-294. · Reason: `chat/TimelineWorkGroupRows.tsx` | W | Serves: TL · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/research/chat-home-layout-prototype-catalog-home-and-first-pass.md) [2](https://github.com/audio-dog/cogwork/issues/1535#issuecomment-7715376958)
- **LP-135** (prototype item, layout, shared, proof: none, replaced by LP-201 to LP-294) Replaced by LP-201 to LP-294. · Reason: `chat/TimelineSystemDivider.tsx` | W | Serves: TL, CM-15 · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/research/chat-home-layout-prototype-catalog-home-and-first-pass.md) [2](https://github.com/audio-dog/cogwork/issues/1535#issuecomment-7715376958)
<!-- prettier-ignore-end -->
<!-- decisions:end -->
