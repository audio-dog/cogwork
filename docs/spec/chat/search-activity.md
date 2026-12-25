# Search, the activity log and the reasoning text

This area is about how a person finds a thing, and how a person sees what the agent did. There are
three searches: the command palette finds a thread, the bar "Find in thread" finds a text in the open
thread, and a dialog finds a text in the files of a Project. The activity log is the part of the
timeline with the tool calls of the agent. A setting makes it shorter. The reasoning text is the text
that a Harness gives while the model thinks.

The search field of the sidebar is with the tools of the thread list, and the search in Settings is
with the frame of Settings. The other parts of the command palette are with the command palette. The
rows about the store and the stream of a thread, which the search and the timeline read, are in
[search-activity-2.md](search-activity-2.md).

## Thread search

A person uses the command palette to open a thread from the words that they remember.

<!-- decisions:features SH-01 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **SH-01** (feature, In, chat only, proof: scenario) Thread search · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: The command palette searches threads by title, branch, pull request, project, and message text. Quotes give an exact phrase.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/CommandPalette.tsx`
    - `.repos/t3code/apps/web/src/components/CommandPalette.logic.ts`
    - `.repos/t3code/apps/web/src/components/CommandPaletteThreadItems.tsx`
    - `.repos/t3code/apps/web/src/components/CommandPaletteResults.tsx`
    - `.repos/t3code/apps/web/src/components/ThreadSearchMatch.tsx`
    - `.repos/t3code/apps/web/src/components/ThreadCommandSubtitle.tsx`
    - `.repos/t3code/apps/web/src/components/CommandPalette.drag.ts`
    - `.repos/t3code/apps/web/src/state/queries.ts`
    - `.repos/t3code/packages/client-runtime/src/state/threadSearch.ts`
    - `.repos/t3code/packages/shared/src/paletteSearch.ts`
    - `.repos/t3code/packages/shared/src/paletteSearchCopy.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ThreadSearch.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/messageSearchIndex.ts`
  - Acceptance lines
    - In [search-activity-5.md](search-activity-5.md): SH-01.1, SH-01.2, SH-01.3, SH-01.4, SH-01.5, SH-01.6, SH-01.7, SH-01.8, SH-01.9, SH-01.10, SH-01.11, SH-01.12, SH-01.13, SH-01.14, SH-01.15, SH-01.16, SH-01.17, SH-01.18, SH-01.19, SH-01.20, SH-01.21, SH-01.22, SH-01.23, SH-01.24, SH-01.25, SH-01.26, SH-01.27, SH-01.28, SH-01.29, SH-01.30, SH-01.31, SH-01.32, SH-01.33
  - Rows that bear on it
    - In [search-activity-5.md](search-activity-5.md): SS-30, SS-34, WR-Q4, LP-226
    - In [search-activity-6.md](search-activity-6.md): AS-6301, AS-6303, AS-7005
    - In [process-rules-2.md](process-rules-2.md): CS-17
    - In [harness-test-recordings-7.md](harness-test-recordings-7.md): IN-07
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Find in a thread

A person uses the bar to go to a word in a long thread.

<!-- decisions:features SH-02 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **SH-02** (feature, In, chat only, proof: scenario) Find in a thread · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: `mod+f` searches the messages and plans of the open thread. `Enter` moves to the next match.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/chat/ThreadFindBar.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ThreadFindProvider.tsx`
    - `.repos/t3code/apps/web/src/components/chat/threadFindStore.ts`
    - `.repos/t3code/apps/web/src/components/chat/useThreadFind.ts`
    - `.repos/t3code/apps/web/src/components/chat/useThreadFindNavigation.ts`
    - `.repos/t3code/apps/web/src/components/chat/threadFind.ts`
    - `.repos/t3code/apps/web/src/components/chat/threadFindHighlights.ts`
    - `.repos/t3code/apps/web/src/components/chat/useThreadFindPositionReader.ts`
    - `.repos/t3code/apps/web/src/components/chat/useChatShortcuts.ts`
    - `.repos/t3code/apps/web/src/components/chat/MessagesTimeline.tsx`
    - `.repos/t3code/apps/server/src/orchestration-v2/ThreadFind.ts`
    - `.repos/t3code/packages/shared/src/threadFindText.ts`
    - `.repos/t3code/apps/web/src/components/chat/threadFindPosition.ts`
    - `.repos/t3code/packages/shared/src/threadSearch.ts`
  - Acceptance lines
    - In [search-activity-6.md](search-activity-6.md): SH-02.1, SH-02.2, SH-02.3, SH-02.4, SH-02.5, SH-02.6, SH-02.7, SH-02.8, SH-02.9, SH-02.10, SH-02.11, SH-02.12, SH-02.13, SH-02.14, SH-02.15, SH-02.16, SH-02.17, SH-02.18, SH-02.19, SH-02.20, SH-02.21, SH-02.22, SH-02.23, SH-02.24, SH-02.25, SH-02.26, SH-02.27, SH-02.28, SH-02.29, SH-02.30, SH-02.31
  - Rows that bear on it
    - In [search-activity-5.md](search-activity-5.md): SS-34, LP-226
    - In [diffs-files-5.md](diffs-files-5.md): KB-12
    - In [composer-send-5.md](composer-send-5.md): SP-KB-224
    - In [search-activity-6.md](search-activity-6.md): LP-292, LP-203, PH-A3
    - In [composer-commands-drafts-5.md](composer-commands-drafts-5.md): LP-205
    - In [out-of-scope-groups-3.md](out-of-scope-groups-3.md): LP-217
    - In [approvals-questions-6.md](approvals-questions-6.md): RD-2102
    - In [deletion-desktop.md](deletion-desktop.md): MA-328
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Search in project files

A person uses the dialog to find a line of a file and to open the file beside the conversation. The
dialog has no UI prototype, so its lines come from the UI of t3code.

<!-- decisions:features SH-03 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **SH-03** (feature, In, chat only, proof: scenario) Search in project files · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: A dialog searches the content of the project files.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/search/ProjectContentSearchDialog.tsx`
    - `.repos/t3code/apps/web/src/components/search/HighlightedSearchLine.tsx`
    - `.repos/t3code/apps/web/src/components/CommandPaletteContent.tsx`
    - `.repos/t3code/apps/web/src/components/CommandPalette.tsx`
    - `.repos/t3code/apps/web/src/shortcuts/commandPaletteCommands.ts`
    - `.repos/t3code/apps/web/src/hooks/useActiveProjectTarget.ts`
    - `.repos/t3code/apps/web/src/state/queries.ts`
    - `.repos/t3code/apps/server/src/workspace/WorkspaceEntries.ts`
    - `.repos/t3code/apps/server/src/workspace/WorkspaceSearchIndex.ts`
  - Acceptance lines
    - In [search-activity-6.md](search-activity-6.md): SH-03.1, SH-03.2, SH-03.3, SH-03.4, SH-03.5, SH-03.6, SH-03.7, SH-03.8, SH-03.9
    - In [search-activity-7.md](search-activity-7.md): SH-03.10, SH-03.11, SH-03.12, SH-03.13, SH-03.14, SH-03.15, SH-03.16, SH-03.17, SH-03.18, SH-03.19, SH-03.20, SH-03.21, SH-03.22, SH-03.23, SH-03.24, SH-03.25, SH-03.26, SH-03.27, SH-03.28, SH-03.29, SH-03.30
  - Rows that bear on it
    - In [search-activity-7.md](search-activity-7.md): KB-6, AS-6305, AS-6306
    - In [composer-send-5.md](composer-send-5.md): SP-KB-224
    - In [composer-input-mentions-3.md](composer-input-mentions-3.md): GC-01
    - In [diffs-files-4.md](diffs-files-4.md): PM-20
    - In [git-branches-commit-7.md](git-branches-commit-7.md): PM-19
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Activity log

A person reads in the timeline what the agent did, and opens a call to see its input and its result.

<!-- decisions:features SH-04 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **SH-04** (feature, In, chat only, proof: scenario) Activity log, with live command output · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: Commands, file edits, searches, and tool calls show as groups that expand. A running command streams its output. A tool call shows its input, status, and exit code.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/chat/WorkLog.tsx`
    - `.repos/t3code/apps/web/src/components/chat/TimelineWorkGroupRows.tsx`
    - `.repos/t3code/apps/web/src/components/chat/TimelineWorkEntryRow.tsx`
    - `.repos/t3code/apps/web/src/components/chat/TimelineWorkEntryRow.logic.ts`
    - `.repos/t3code/apps/web/src/components/chat/TimelineToolActivityIcon.tsx`
    - `.repos/t3code/apps/web/src/components/chat/V2ItemInspector.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ShellCommandBlock.tsx`
    - `.repos/t3code/apps/web/src/components/chat/CommandOutputPanel.tsx`
    - `.repos/t3code/packages/client-runtime/src/work-log/presentation.ts`
    - `.repos/t3code/packages/client-runtime/src/work-log/itemDetail.ts`
    - `.repos/t3code/packages/client-runtime/src/state/commandOutput.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/CommandOutputHub.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Adapters/ClaudeTaskOutputTail.ts`
  - Acceptance lines
    - In [search-activity-7.md](search-activity-7.md): SH-04.1, SH-04.2, SH-04.3, SH-04.4, SH-04.5, SH-04.6, SH-04.7, SH-04.8, SH-04.9, SH-04.10, SH-04.11, SH-04.12, SH-04.13, SH-04.14, SH-04.15, SH-04.16, SH-04.17, SH-04.18, SH-04.19, SH-04.20, SH-04.21, SH-04.22, SH-04.23, SH-04.24
    - In [search-activity-8.md](search-activity-8.md): SH-04.25, SH-04.26, SH-04.27, SH-04.28, SH-04.29, SH-04.30
  - Rows that bear on it
    - In [approvals-questions-10.md](approvals-questions-10.md): SS-21
    - In [search-activity-8.md](search-activity-8.md): LP-210, LP-211, HE-06, SS-A4, SS-A3, SS-06, ET-11, HT-103, HT-1321, MA-411, MA-Q5, RD-710, AS-5708, MD-05
    - In [mcp-settings-agent-10.md](mcp-settings-agent-10.md): MA-429
    - In [composer-commands-drafts-6.md](composer-commands-drafts-6.md): MA-621
    - In [mcp-project-skills-6.md](mcp-project-skills-6.md): HE-09
    - In [approvals-questions-6.md](approvals-questions-6.md): RD-2102
    - In [deletion-desktop.md](deletion-desktop.md): MA-328
    - In [diffs-rewind-toolbar-6.md](diffs-rewind-toolbar-6.md): MA-410, HE-07
    - In [harness-test-recordings-2.md](harness-test-recordings-2.md): MA-422, MA-419
    - In [harness-test-recordings.md](harness-test-recordings.md): MA-101
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Tool calls in chat

A person who does not want to see each call selects how much of the activity log shows.

<!-- decisions:features SH-05 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **SH-05** (feature, In, chat only, proof: scenario) Tool calls in chat: show all, hide successful, hide all, Zen (S) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: A setting selects Show all, Hide successful, Hide all, or Zen (only the prompt and the final reply). Approvals, questions, and errors always show.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/settings/SettingsPanels.tsx`
    - `.repos/t3code/packages/contracts/src/settings.ts`
    - `.repos/t3code/apps/web/src/components/chat/MessagesTimeline.tsx`
    - `.repos/t3code/apps/web/src/components/chat/MessagesTimeline.logic.ts`
    - `.repos/t3code/packages/client-runtime/src/work-log/presentation.ts`
  - Acceptance lines
    - In [search-activity-8.md](search-activity-8.md): SH-05.1, SH-05.2, SH-05.3, SH-05.4, SH-05.5, SH-05.6, SH-05.7, SH-05.8, SH-05.9, SH-05.10, SH-05.11, SH-05.12, SH-05.13, SH-05.14, SH-05.15, SH-05.16, SH-05.17, SH-05.18
    - In [search-activity-9.md](search-activity-9.md): SH-05.19, SH-05.20, SH-05.21, SH-05.22, SH-05.23, SH-05.24, SH-05.25, SH-05.26, SH-05.27, SH-05.28, SH-05.29, SH-05.30, SH-05.31, SH-05.32, SH-05.33
  - Rows that bear on it
    - In [search-activity-9.md](search-activity-9.md): LP-224, SP-CH-12, SP-CH-13, LP-208, LP-209, AS-6307
    - In [approvals-questions-6.md](approvals-questions-6.md): SP-CH-14
    - In [out-of-scope-groups-3.md](out-of-scope-groups-3.md): LP-217
    - In [approvals-questions-2.md](approvals-questions-2.md): LP-255
    - In [composer-input-mentions-2.md](composer-input-mentions-2.md): SP-CH-20, SP-FR-109
    - In [diffs-files-6.md](diffs-files-6.md): SP-FR-110
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Reasoning text

A person reads why the agent does a thing, when the Harness gives that text.

<!-- decisions:features SH-06 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **SH-06** (feature, In, chat only, proof: scenario) Reasoning text · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: The reasoning of the agent streams into the timeline.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/chat/TimelineWorkEntryRow.tsx`
    - `.repos/t3code/apps/web/src/components/chat/TimelineWorkEntryRow.logic.ts`
    - `.repos/t3code/apps/web/src/components/chat/TimelineWorkGroupRows.tsx`
    - `.repos/t3code/apps/web/src/components/chat/MessagesTimeline.logic.ts`
    - `.repos/t3code/apps/web/src/components/chat/V2ItemInspector.tsx`
    - `.repos/t3code/packages/client-runtime/src/work-log/presentation.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Adapters/ClaudeAdapterV2.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Adapters/CodexAdapterV2.ts`
    - `.repos/t3code/packages/provider-cursor/src/server/adapter.ts`
  - Acceptance lines
    - In [search-activity-9.md](search-activity-9.md): SH-06.1, SH-06.2, SH-06.3, SH-06.4, SH-06.5, SH-06.6, SH-06.7, SH-06.8
  - Rows that bear on it
    - In [search-activity-9.md](search-activity-9.md): HE-12, LP-209, ET-12, HE-20, LP-201, AS-6304
    - In [harness-test-recordings-2.md](harness-test-recordings-2.md): MA-420
    - In [out-of-scope-groups-3.md](out-of-scope-groups-3.md): LP-217
<!-- prettier-ignore-end -->
<!-- decisions:end -->
