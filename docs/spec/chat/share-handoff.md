# Copy, the portable handoff, references, linked items, and the search by the agent

This area is about how the content of a thread goes to a different place. A person copies a message, a
table or a formula, or a reference to a thread. A new Session gets the part of the conversation that it did
not see. The right panel lists the pull requests and the Work items of a thread. The agent finds a thread
and reads it. The threads, the timeline and the right panel are in other areas.

The words are those of the glossaries. **Portable handoff** and **native conversation** are the two terms
of PH-52.

## Copy a message, a table and a formula

A person takes a part of a conversation into a different app.

<!-- decisions:features SH-07 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **SH-07** (feature, In, chat only, proof: scenario) Copy a message; export a table; copy a formula · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: A button copies a message. A table exports as an image. A formula copies as TeX.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/chat/MessageCopyButton.tsx`
    - `.repos/t3code/apps/web/src/components/chat/TimelineAssistantRows.tsx`
    - `.repos/t3code/apps/web/src/components/chat/TimelineUserMessageRow.tsx`
    - `.repos/t3code/apps/web/src/components/chat/MarkdownTable.tsx`
    - `.repos/t3code/apps/web/src/components/chat/tablePng.ts`
    - `.repos/t3code/apps/web/src/markdown-clipboard.ts`
    - `.repos/t3code/apps/web/src/components/ChatMarkdown.tsx`
    - `.repos/t3code/apps/web/src/hooks/useCopyToClipboard.ts`
    - `.repos/t3code/apps/web/src/components/ui/anchoredCopyToast.ts`
  - Acceptance lines
    - In [share-handoff-2.md](share-handoff-2.md): SH-07.1, SH-07.2, SH-07.3, SH-07.4, SH-07.5, SH-07.6, SH-07.7, SH-07.8, SH-07.9, SH-07.10, SH-07.11, SH-07.12, SH-07.13
  - Rows that bear on it
    - In [composer-send-4.md](composer-send-4.md): LP-231
    - In [composer-send-5.md](composer-send-5.md): LP-236
    - In [share-handoff-2.md](share-handoff-2.md): LP-246, LP-238, AS-6407
    - In [composer-commands-drafts-6.md](composer-commands-drafts-6.md): SP-AP-57
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Portable handoff

A Harness keeps its own copy of a conversation, and a second Harness cannot read it. The portable handoff
gives a Session the part of the conversation that it did not see. This feature also has the Tool
`thread-read`, with which the agent reads the remaining part.

<!-- decisions:features SH-09 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **SH-09** (feature, In, chat only, proof: scenario) Portable handoff · Reason: ADR to write · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: When the provider changes, or a fork or a restart cannot continue the native session, t3code gives the new session a selection of the history within a token budget. The agent can read the rest with a tool.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/portable-handoffs.md`
    - `.repos/t3code/packages/provider-core/src/server/handoffBudget.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ContextHandoffService.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ContextHandoffDelivery.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ProviderTurnStartService.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/CommandPolicy.ts`
    - `.repos/t3code/packages/provider-core/src/server/failure.ts`
    - `.repos/t3code/packages/client-runtime/src/handoff.ts`
    - `.repos/t3code/apps/web/src/components/chat/V2LifecycleRow.tsx`
    - `.repos/t3code/apps/web/src/components/ChatView.tsx`
    - `.repos/t3code/apps/server/src/mcp/toolkits/orchestrator/tools.ts`
    - `.repos/t3code/apps/server/src/mcp/OrchestratorMcpService.ts`
  - Acceptance lines
    - In [share-handoff-2.md](share-handoff-2.md): SH-09.1, SH-09.2, SH-09.3, SH-09.4, SH-09.5, SH-09.6, SH-09.7, SH-09.8, SH-09.9, SH-09.10, SH-09.11, SH-09.12, SH-09.13, SH-09.14, SH-09.15, SH-09.16, SH-09.17, SH-09.18, SH-09.19, SH-09.20, SH-09.21, SH-09.22, SH-09.23, SH-09.24, SH-09.25, SH-09.26, SH-09.27, SH-09.28, SH-09.29, SH-09.30, SH-09.31, SH-09.32, SH-09.33, SH-09.34, SH-09.35, SH-09.36, SH-09.37, SH-09.38
    - In [share-handoff-3.md](share-handoff-3.md): SH-09.39, SH-09.40, SH-09.41, SH-09.42, SH-09.43, SH-09.44, SH-09.45, SH-09.46, SH-09.47, SH-09.48, SH-09.49, SH-09.50, SH-09.51, SH-09.52, SH-09.53, SH-09.54, SH-09.55, SH-09.56, SH-09.57, SH-09.58, SH-09.59, SH-09.60, SH-09.61, SH-09.62, SH-09.63
  - Rows that bear on it
    - In [diffs-rewind-toolbar-2.md](diffs-rewind-toolbar-2.md): PH-01
    - In [share-handoff-3.md](share-handoff-3.md): PH-02, PH-03, PH-20, PH-21, PH-22, PH-23, PH-24, PH-25, PH-30, PH-43, PH-44, PH-52, PH-80
    - In [composer-send-4.md](composer-send-4.md): PH-04, PH-82
    - In [models-picker-permissions-3.md](models-picker-permissions-3.md): PH-05, LP-222
    - In [diffs-rewind-toolbar-3.md](diffs-rewind-toolbar-3.md): PH-10, PH-40, PH-41, PH-51, PH-A2
    - In [diffs-rewind-toolbar-4.md](diffs-rewind-toolbar-4.md): PH-11, PH-50, PH-61, PH-70, MA-246, MA-929, CM-22, HM-15, HM-16, HM-17, HM-18
    - In [models-picker-permissions-7.md](models-picker-permissions-7.md): PH-12, PH-60, PH-71, PH-A6, FS-D3, CM-05, SL-17, HT-711, HT-712, HM-27, PO-33, AS-3905, AS-3906
    - In [composer-input-mentions-2.md](composer-input-mentions-2.md): PH-31, PH-32, PH-33, PH-62
    - In [composer-input-mentions-3.md](composer-input-mentions-3.md): PH-34
    - In [composer-commands-drafts-2.md](composer-commands-drafts-2.md): PH-42, HT-715, PO-04
    - In [share-handoff-4.md](share-handoff-4.md): PH-81, PH-90, PH-91, PH-92, PH-93, PH-A1, PH-A7, LP-98, MA-247, MA-248, MA-249, MA-251, MA-315, MA-316, MA-105, MA-106, MA-107, MA-409, MA-Q4, IN-02
    - In [search-activity-6.md](search-activity-6.md): PH-A3
    - In [projects-settings-7.md](projects-settings-7.md): PH-A4
    - In [composer-input-mentions-4.md](composer-input-mentions-4.md): PH-A5, TO-10
    - In [diffs-rewind-toolbar-5.md](diffs-rewind-toolbar-5.md): CS-08, AS-6406
    - In [harness-setup-accounts-16.md](harness-setup-accounts-16.md): HA-10
    - In [models-list-meter-5.md](models-list-meter-5.md): MA-250, MA-1026, MA-1027, IN-01
    - In [search-activity-8.md](search-activity-8.md): MA-411
    - In [mcp-project-skills-6.md](mcp-project-skills-6.md): IN-03, EN-25, EN-01, EN-03
    - In [share-handoff-5.md](share-handoff-5.md): HT-703, HT-713, AS-6403, HI-54
    - In [mcp-project-skills-7.md](mcp-project-skills-7.md): HT-813
    - In [harness-test-cases-2.md](harness-test-cases-2.md): HC-15, HC-16, HC-18
    - In [harness-test-cases-3.md](harness-test-cases-3.md): HC-19, HC-20
    - In [harness-test-cases-5.md](harness-test-cases-5.md): HM-34, AS-7712
    - In [approvals-questions-9.md](approvals-questions-9.md): LP-266, LP-267
    - In [diffs-files-3.md](diffs-files-3.md): GC-43
    - In [approvals-questions-8.md](approvals-questions-8.md): TO-11
    - In [issues-6.md](issues-6.md): TO-23
    - In [approvals-questions-12.md](approvals-questions-12.md): TO-40
    - In [mcp-project-skills-8.md](mcp-project-skills-8.md): TO-60
    - In [search-activity-5.md](search-activity-5.md): SS-34
    - In [settings-frame-10.md](settings-frame-10.md): AS-6402
    - In [share-handoff-6.md](share-handoff-6.md): AS-6408
    - In [issues-8.md](issues-8.md): AS-6504
    - In [projects-settings-11.md](projects-settings-11.md): HA-25
    - In [harness-test-cases-4.md](harness-test-cases-4.md): AS-7701
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Copy a reference

A person points to a thread or to its pull request in a different thread or in a different app.

<!-- decisions:features SH-10 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **SH-10** (feature, In, chat only, proof: scenario) Copy a reference · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: `mod+shift+c` copies the pull request URL or a thread link. The menu also copies the thread id. A pasted thread link becomes a chip.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/thread-sidebar.md`
    - `.repos/t3code/packages/shared/src/keybindings.ts`
    - `.repos/t3code/packages/client-runtime/src/threadReference.ts`
    - `.repos/t3code/packages/source-control-core/src/shared/threadPullRequests.ts`
    - `.repos/t3code/packages/shared/src/threadLinks.ts`
    - `.repos/t3code/apps/web/src/lib/copyThreadReference.ts`
    - `.repos/t3code/apps/web/src/components/threadActionMenu.logic.ts`
    - `.repos/t3code/apps/web/src/hooks/useThreadActionMenu.ts`
    - `.repos/t3code/apps/web/src/components/Sidebar.tsx`
    - `.repos/t3code/apps/web/src/components/ChatView.tsx`
    - `.repos/t3code/apps/web/src/components/CommandPalette.tsx`
    - `.repos/t3code/apps/web/src/components/composerInlineTokenPaste.ts`
    - `.repos/t3code/apps/web/src/components/chat/MarkdownThreadLink.tsx`
    - `.repos/t3code/packages/shared/src/composerContextClipboard.ts`
  - Acceptance lines
    - In [share-handoff-5.md](share-handoff-5.md): SH-10.1, SH-10.2, SH-10.3, SH-10.4, SH-10.5, SH-10.6, SH-10.7, SH-10.8, SH-10.9, SH-10.10, SH-10.11, SH-10.12, SH-10.13, SH-10.14, SH-10.15, SH-10.16
  - Rows that bear on it
    - In [composer-input-mentions-4.md](composer-input-mentions-4.md): LP-84, PH-A5, LP-252, AS-6405
    - In [share-handoff-5.md](share-handoff-5.md): KB-17
    - In [settings-keybindings-app-13.md](settings-keybindings-app-13.md): SP-Q508
    - In [settings-keybindings-app-12.md](settings-keybindings-app-12.md): LO-54
    - In [composer-send-5.md](composer-send-5.md): SP-KB-224
    - In [search-activity-6.md](search-activity-6.md): LP-292
    - In [pull-requests-link-7.md](pull-requests-link-7.md): MA-620
    - In [verification-proof.md](verification-proof.md): MA-801
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Linked items

A person sees which pull requests and Work items a thread is about.

<!-- decisions:features SH-13 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **SH-13** (feature, In, chat only, proof: scenario) Linked items panel · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: A panel lists the pull requests and issues that are linked to the thread.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/source-control.md`
    - `.repos/t3code/apps/web/src/components/pullRequest/ThreadPullRequestsPanel.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ThreadDetailsIssueRows.tsx`
    - `.repos/t3code/apps/web/src/components/pullRequest/PullRequestListRow.tsx`
    - `.repos/t3code/apps/web/src/components/chat/RightPanelSurfaceContent.tsx`
    - `.repos/t3code/packages/source-control-core/src/shared/threadPullRequests.ts`
    - `.repos/t3code/apps/web/src/lib/openPullRequestLink.ts`
  - Acceptance lines
    - In [share-handoff-5.md](share-handoff-5.md): SH-13.1, SH-13.2, SH-13.3, SH-13.4, SH-13.5, SH-13.6, SH-13.7, SH-13.8, SH-13.9, SH-13.10, SH-13.11
  - Rows that bear on it
    - In [issues-6.md](issues-6.md): CM-07, LP-152, CM-43, AS-5108, AS-5110
    - In [git-workspace-worktrees-8.md](git-workspace-worktrees-8.md): CM-42
    - In [diffs-files-10.md](diffs-files-10.md): LP-148
    - In [diffs-files-3.md](diffs-files-3.md): WR-67, AS-304
    - In [pull-requests-agent-cards-3.md](pull-requests-agent-cards-3.md): AS-5001
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The agent searches threads

The agent finds earlier work of the person that can help with the work of now.

<!-- decisions:features SH-15 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **SH-15** (feature, In, chat only, proof: scenario) The agent searches threads (N) (T) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: The agent searches threads by title, branch, pull request, project, then message text, with `t3_thread_search`.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/server/src/mcp/toolkits/thread/tools.ts`
    - `.repos/t3code/apps/server/src/mcp/toolkits/thread/handlers.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ThreadSearch.ts`
    - `.repos/t3code/packages/contracts/src/threadSearch.ts`
    - `.repos/t3code/apps/server/src/mcp/toolkits/orchestrator/tools.ts`
    - `.repos/t3code/apps/server/src/mcp/OrchestratorMcpService.ts`
    - `.repos/t3code/packages/contracts/src/orchestratorMcp.ts`
    - `.repos/t3code/packages/shared/src/paletteSearch.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/messageSearchIndex.ts`
  - Acceptance lines
    - In [share-handoff-5.md](share-handoff-5.md): SH-15.1, SH-15.2, SH-15.3, SH-15.4, SH-15.5, SH-15.6, SH-15.7, SH-15.8, SH-15.9, SH-15.10, SH-15.11, SH-15.12, SH-15.13
    - In [share-handoff-6.md](share-handoff-6.md): SH-15.14, SH-15.15, SH-15.16, SH-15.17, SH-15.18, SH-15.19, SH-15.20, SH-15.21, SH-15.22, SH-15.23, SH-15.24, SH-15.25, SH-15.26, SH-15.27, SH-15.28, SH-15.29, SH-15.30, SH-15.31, SH-15.32, SH-15.33
  - Rows that bear on it
    - In [search-activity-5.md](search-activity-5.md): SS-34, WR-Q4
    - In [approvals-questions-8.md](approvals-questions-8.md): TO-11
    - In [composer-input-mentions-4.md](composer-input-mentions-4.md): TO-10, AS-6405
    - In [issues-6.md](issues-6.md): TO-22, TO-23
    - In [approvals-questions-12.md](approvals-questions-12.md): TO-40
    - In [mcp-project-skills-6.md](mcp-project-skills-6.md): EN-01, EN-03, IN-03
    - In [mcp-project-skills-7.md](mcp-project-skills-7.md): HT-813
    - In [process-rules-2.md](process-rules-2.md): CS-05
    - In [share-handoff-6.md](share-handoff-6.md): AS-6404
    - In [notifications-3.md](notifications-3.md): HI-04
    - In [issues-8.md](issues-8.md): AS-6504
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Not in this spec

<!-- decisions:out-of-scope SH-08, SH-11, SH-12 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **SH-08** (feature, Later, chat only, proof: none, the answer is Later) SnapShots · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: A shortcut captures a desktop window, with its title and accessibility text, and attaches it to the draft.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/snap-shot.md`
- **SH-11** (feature, Out (map), chat only, proof: none, the answer is Out (map)) Prompt links · Reason: A local `cogwork://` link is Later · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: A URL opens t3code with a draft that holds a prompt, and optionally a repository, provider, model, or pull request. It does not send. The person copies such a link from the composer or a sent message.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/prompt-links.md`
    - `.repos/t3code/apps/web/src/components/promptLinks/copyPromptLink.ts`
- **SH-12** (feature, Out (map), chat only, proof: none, the answer is Out (map)) Guest links · Reason: Multi-user, remote · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: The person shares one thread with a second person in a browser, with no account. The guest sees the thread live. A guest message waits for approval.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/guest-links.md`
    - `.repos/t3code/apps/web/src/components/chat/GuestShareControls.tsx`
<!-- prettier-ignore-end -->
<!-- decisions:end -->
