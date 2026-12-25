# The timeline: completed turns, scroll, and the parts of a reply

This area is about what a person reads in a thread after the agent answered. The first three parts are
about the timeline itself: the work of a completed turn, the earlier turns, and the position of the view.
The other three parts are about the text of a reply: its code blocks, its links and chips, and its
callouts, sections and tables.

The rows inside a turn are in other files of this folder: the Tool calls, the messages of the person,
the lifecycle lines and the errors. The composer and the actions below a reply are there also.

## The work of a completed turn

A person wants the reply, and sometimes the work behind it.

<!-- decisions:features TL-1 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TL-1** (feature, In, chat only, proof: scenario) The work of a completed turn folds below one line (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: The work of a completed turn folds below one line: "Worked for 2m" or "You stopped after 40s". A click opens it and loads the work. Work after a steer folds below "Continued for…". An attempt that a steer stopped shows as "Superseded attempt".
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/chat/MessagesTimeline.logic.ts`
    - `.repos/t3code/apps/web/src/components/chat/MessagesTimeline.tsx`
    - `.repos/t3code/apps/web/src/components/chat/useTimelineRows.ts`
    - `.repos/t3code/apps/web/src/components/chat/TimelineAssistantRows.tsx`
    - `.repos/t3code/apps/web/src/components/chat/TimelineRowParts.tsx`
    - `.repos/t3code/packages/client-runtime/src/state/threads.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/threadHistoryPaging.ts`
    - `.repos/t3code/packages/shared/src/turnFoldReplies.ts`
  - Acceptance lines
    - In [timeline-replies-2.md](timeline-replies-2.md): TL-1.1, TL-1.2, TL-1.3, TL-1.4, TL-1.5, TL-1.6, TL-1.7, TL-1.8, TL-1.9, TL-1.10, TL-1.11, TL-1.12, TL-1.13, TL-1.14, TL-1.15, TL-1.16, TL-1.17, TL-1.18, TL-1.19, TL-1.20, TL-1.21, TL-1.22, TL-1.23, TL-1.24, TL-1.25, TL-1.26, TL-1.27, TL-1.28, TL-1.29
  - Rows that bear on it
    - In [search-activity-9.md](search-activity-9.md): LP-201, LP-224
    - In [out-of-scope-groups-3.md](out-of-scope-groups-3.md): LP-217
    - In [timeline-replies-2.md](timeline-replies-2.md): LP-218, HE-18, ET-1, MA-630, LP-220, LP-237, AS-5602
    - In [approvals-questions-6.md](approvals-questions-6.md): MA-622, RD-2102
    - In [threads-lifecycle-2.md](threads-lifecycle-2.md): MA-433
    - In [harness-test-recordings-6.md](harness-test-recordings-6.md): MA-435, MA-427
    - In [harness-test-recordings-2.md](harness-test-recordings-2.md): MA-439
    - In [subagents-3.md](subagents-3.md): MA-626
    - In [timeline-lines-2.md](timeline-lines-2.md): HE-17
    - In [harness-test-recordings-5.md](harness-test-recordings-5.md): ES-4, ES-11
    - In [approvals-questions-2.md](approvals-questions-2.md): LP-219
    - In [composer-send-2.md](composer-send-2.md): LP-120
    - In [search-activity-5.md](search-activity-5.md): SS-30
    - In [search-activity-3.md](search-activity-3.md): SS-52
    - In [deletion-desktop.md](deletion-desktop.md): MA-328
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Earlier turns

A person goes back to the older part of a long thread.

<!-- decisions:features TL-2 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TL-2** (feature, In, chat only, proof: scenario) Load earlier turns (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: "Load earlier turns" and "Load skipped turns" load the older parts of a long thread.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/chat/MessagesTimeline.tsx`
    - `.repos/t3code/apps/web/src/components/chat/useThreadFindNavigation.ts`
    - `.repos/t3code/apps/web/src/components/ChatView.tsx`
    - `.repos/t3code/packages/client-runtime/src/state/threads.ts`
    - `.repos/t3code/packages/client-runtime/src/state/threadHistoryController.ts`
    - `.repos/t3code/packages/client-runtime/src/state/threadHistoryMerge.ts`
    - `.repos/t3code/packages/client-runtime/src/state/threadHistoryAutoLoad.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/threadHistoryPaging.ts`
  - Acceptance lines
    - In [timeline-replies-2.md](timeline-replies-2.md): TL-2.1, TL-2.2, TL-2.3, TL-2.4, TL-2.5, TL-2.6, TL-2.7, TL-2.8
  - Rows that bear on it
    - In [search-activity-3.md](search-activity-3.md): SS-51
    - In [composer-commands-drafts-5.md](composer-commands-drafts-5.md): LP-205
    - In [timeline-replies-2.md](timeline-replies-2.md): ET-2, MA-630, RD-1033
    - In [threads-panel-9.md](threads-panel-9.md): MA-431, MA-403
    - In [harness-test-recordings-6.md](harness-test-recordings-6.md): MA-440, MA-441
    - In [search-activity-5.md](search-activity-5.md): SS-30
    - In [threads-start-6.md](threads-start-6.md): RD-561
    - In [timeline-replies-3.md](timeline-replies-3.md): MA-432
    - In [subagents-3.md](subagents-3.md): MA-626
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Follow, "Scroll to end", and the position

A person follows the agent while it writes, or reads an older part of the thread.

<!-- decisions:features TL-3 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TL-3** (feature, In, chat only, proof: scenario) Follow new output; "Scroll to end"; restore the position (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: The timeline follows new output until the person scrolls away. A "Scroll to end" button says what waits there. A thread opens at the position where the person left it.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/chat/useTimelineFollow.ts`
    - `.repos/t3code/apps/web/src/components/chat/TimelineOverlays.tsx`
    - `.repos/t3code/apps/web/src/components/chat/useTimelinePositionRestore.ts`
    - `.repos/t3code/apps/web/src/components/chat/timelineScrollAnchoring.ts`
    - `.repos/t3code/apps/web/src/components/chat/timelineViewport.ts`
    - `.repos/t3code/apps/web/src/components/chat/pageScrollController.ts`
    - `.repos/t3code/apps/web/src/components/chat/MessagesTimeline.tsx`
    - `.repos/t3code/apps/web/src/components/ChatView.tsx`
  - Acceptance lines
    - In [timeline-replies-3.md](timeline-replies-3.md): TL-3.1, TL-3.2, TL-3.3, TL-3.4, TL-3.5, TL-3.6, TL-3.7, TL-3.8, TL-3.9, TL-3.10, TL-3.11, TL-3.12, TL-3.13, TL-3.14, TL-3.15, TL-3.16, TL-3.17
  - Rows that bear on it
    - In [search-activity-3.md](search-activity-3.md): SS-50, SS-51, SS-55, SS-60, SS-52
    - In [timeline-replies-3.md](timeline-replies-3.md): LP-202, LP-204, ET-3, MA-432
    - In [search-activity-6.md](search-activity-6.md): LP-203
    - In [timeline-replies-2.md](timeline-replies-2.md): MA-630, RD-1033
    - In [threads-panel-9.md](threads-panel-9.md): MA-403
    - In [harness-test-recordings-6.md](harness-test-recordings-6.md): MA-440
    - In [timeline-lines-4.md](timeline-lines-4.md): MA-625
    - In [subagents-3.md](subagents-3.md): MA-626
    - In [composer-send-5.md](composer-send-5.md): LP-206
    - In [harness-test-recordings-5.md](harness-test-recordings-5.md): ES-17
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Code blocks

A person reads the code of a reply, copies it, or runs it.

<!-- decisions:features TL-4 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TL-4** (feature, In, chat only, proof: scenario) Code block: language, wrap, copy, Run in terminal (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: A code block shows its language or file name, with Wrap lines, Copy code, and, for a shell block, Run in terminal. A Markdown block changes between source and rendered view.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/chat/MarkdownCodeBlock.tsx`
    - `.repos/t3code/apps/web/src/components/chat/MarkdownCodeBlock.logic.ts`
    - `.repos/t3code/apps/web/src/components/chat/HighlightedCodeLines.tsx`
    - `.repos/t3code/apps/web/src/components/ChatMarkdown.tsx`
    - `.repos/t3code/apps/web/src/hooks/useCopyToClipboard.ts`
    - `.repos/t3code/apps/web/src/lib/syntaxHighlighting.ts`
    - `.repos/t3code/apps/web/src/pierre-icons.ts`
  - Acceptance lines
    - In [timeline-replies-3.md](timeline-replies-3.md): TL-4.1, TL-4.2, TL-4.3, TL-4.4, TL-4.5, TL-4.6, TL-4.7, TL-4.8, TL-4.9, TL-4.10, TL-4.11, TL-4.12, TL-4.13, TL-4.14, TL-4.15, TL-4.16, TL-4.17
  - Rows that bear on it
    - In [terminal-actions-2.md](terminal-actions-2.md): LP-245, SP-A3
    - In [timeline-replies-3.md](timeline-replies-3.md): ET-4, RD-1103
    - In [settings-appearance-4.md](settings-appearance-4.md): MA-609
    - In [composer-commands-drafts-6.md](composer-commands-drafts-6.md): SP-AP-152
    - In [composer-commands-drafts-4.md](composer-commands-drafts-4.md): SP-AP-181
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Links in replies

A person goes from a reply to the web page, the file or the thread that it names.

<!-- decisions:features TL-5 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TL-5** (feature, In, chat only, proof: scenario) Links in replies (N) · Reason: A web link opens the system browser · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: A file link opens the file viewer. Its menu opens the editor, shows the file in the file manager, and copies the path. The menu of a web link opens the built-in browser or the system browser, or links a pull request to the thread. A thread link shows as a chip.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/chat/MarkdownFileLink.tsx`
    - `.repos/t3code/apps/web/src/components/chat/MarkdownFileLink.logic.ts`
    - `.repos/t3code/apps/web/src/components/chat/externalLinkContextMenu.ts`
    - `.repos/t3code/apps/web/src/components/chat/MarkdownExternalLink.tsx`
    - `.repos/t3code/apps/web/src/components/chat/MarkdownThreadLink.tsx`
    - `.repos/t3code/apps/web/src/components/chat/markdownChipPunctuation.ts`
    - `.repos/t3code/apps/web/src/components/ThreadContextChip.tsx`
    - `.repos/t3code/apps/web/src/components/ChatMarkdown.tsx`
    - `.repos/t3code/apps/web/src/markdown-links.ts`
    - `.repos/t3code/apps/web/src/browser/useOpenInSystemBrowser.ts`
    - `.repos/t3code/apps/web/src/editorPreferences.ts`
    - `.repos/t3code/apps/web/src/editorLabels.ts`
    - `.repos/t3code/packages/shared/src/markdownLinks.ts`
    - `.repos/t3code/packages/shared/src/fileLinks.ts`
    - `.repos/t3code/packages/shared/src/threadLinks.ts`
    - `.repos/t3code/packages/shared/src/threadLinksCopy.ts`
  - Acceptance lines
    - In [timeline-replies-3.md](timeline-replies-3.md): TL-5.1, TL-5.2, TL-5.3, TL-5.4, TL-5.5, TL-5.6, TL-5.7, TL-5.8, TL-5.9, TL-5.10, TL-5.11, TL-5.12, TL-5.13, TL-5.14, TL-5.15, TL-5.16, TL-5.17, TL-5.18, TL-5.19, TL-5.20, TL-5.21, TL-5.22, TL-5.23, TL-5.24, TL-5.25
  - Rows that bear on it
    - In [diffs-files-4.md](diffs-files-4.md): FS-A2
    - In [pull-requests-agent-cards-5.md](pull-requests-agent-cards-5.md): LP-250, LP-254
    - In [diffs-files-9.md](diffs-files-9.md): LP-251
    - In [composer-input-mentions-4.md](composer-input-mentions-4.md): LP-252, AS-6405
    - In [timeline-replies-4.md](timeline-replies-4.md): ET-5, RD-830
    - In [composer-commands-drafts-5.md](composer-commands-drafts-5.md): MA-614
    - In [settings-appearance-4.md](settings-appearance-4.md): MA-605, MA-608
    - In [diffs-rewind-toolbar-9.md](diffs-rewind-toolbar-9.md): SP-Q511
    - In [composer-commands-drafts-4.md](composer-commands-drafts-4.md): SP-AP-181
    - In [git-workspace-worktrees-8.md](git-workspace-worktrees-8.md): CM-42
    - In [search-activity-8.md](search-activity-8.md): MD-05
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Callouts, sections and tables

A person reads the parts of a reply that are not plain text, and takes a table to a different app.

<!-- decisions:features TL-6 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TL-6** (feature, In, chat only, proof: scenario) Callouts, sections that collapse, tables with copy (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: Replies show callouts (Note, Tip, Important, Warning, Caution, Insight), sections that collapse, and tables with Copy table.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/ChatMarkdown.tsx`
    - `.repos/t3code/apps/web/src/components/chat/MarkdownDetails.tsx`
    - `.repos/t3code/apps/web/src/components/chat/MarkdownTable.tsx`
    - `.repos/t3code/apps/web/src/components/chat/tablePng.ts`
    - `.repos/t3code/apps/web/src/components/chat/markdownFragments.ts`
    - `.repos/t3code/apps/web/src/markdown-clipboard.ts`
    - `.repos/t3code/apps/web/src/markdown/wordsHast.ts`
    - `.repos/t3code/apps/web/src/index.css`
  - Acceptance lines
    - In [timeline-replies-4.md](timeline-replies-4.md): TL-6.1, TL-6.2, TL-6.3, TL-6.4, TL-6.5, TL-6.6, TL-6.7, TL-6.8, TL-6.9, TL-6.10, TL-6.11, TL-6.12, TL-6.13, TL-6.14, TL-6.15, TL-6.16, TL-6.17, TL-6.18, TL-6.19, TL-6.20
  - Rows that bear on it
    - In [timeline-replies-4.md](timeline-replies-4.md): LP-243, LP-244, LP-247, RD-1104, AS-5601, RD-643
    - In [share-handoff-2.md](share-handoff-2.md): LP-246
    - In [timeline-replies-3.md](timeline-replies-3.md): ET-4
    - In [settings-appearance-4.md](settings-appearance-4.md): MA-605
    - In [harness-setup-accounts-14.md](harness-setup-accounts-14.md): MA-610
    - In [approvals-questions-6.md](approvals-questions-6.md): RD-2102
    - In [deletion-desktop.md](deletion-desktop.md): MA-328
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Rows with no feature

These two rows come from the first pass of the chat home prototype. Newer rows replace them.

<!-- decisions:rows LP-130, LP-133 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **LP-130** (prototype item, behaviour, chat only, proof: none, replaced by LP-201 to LP-294) Replaced by LP-201 to LP-294. · Reason: `chat/MessagesTimeline.tsx` | W | Serves: TL · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/research/chat-home-layout-prototype-catalog-home-and-first-pass.md) [2](https://github.com/audio-dog/cogwork/issues/1535#issuecomment-7715376958)
- **LP-133** (prototype item, layout, chat only, proof: none, replaced by LP-201 to LP-294) Replaced by LP-201 to LP-294. · Reason: `chat/TimelineAssistantRows.tsx` | W | Serves: TL · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/research/chat-home-layout-prototype-catalog-home-and-first-pass.md) [2](https://github.com/audio-dog/cogwork/issues/1535#issuecomment-7715376958)
<!-- prettier-ignore-end -->
<!-- decisions:end -->
