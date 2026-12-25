# The composer: commands, Skills, chips, quotes, previews and drafts

This area is what a person puts into a message beside plain text, and what the composer keeps for the
person. It has the two menus that open with `/` and `$`, the chips for context and for quotes, the return
of an earlier message, the previews of files, images and videos, and the text that a person did not send
yet. The text field itself, the attachments, and the mentions with `@` and `#` are in the area
`composer-input-mentions`. The controls bar, the send key and the sent message are in the area
`composer-send`.

The words are those of the glossaries. A **Skill** is a procedure that a Harness loads. A **chip** is a
small part in the text that stands for a file, a thread, a Skill, a pull request or a quote.

## Slash commands

A person controls the thread and the Harness from the keyboard, with no search for a button.

<!-- decisions:features CO-10 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **CO-10** (feature, In, chat only, proof: scenario) Slash commands · Reason: `/model`, `/side`, `/btw`, `/clear`, and Harness commands · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: `/` lists t3code commands (`/model`, `/plan`, `/default`) and the commands of the provider (`/compact`, `/clear`, `/context`).
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/composer.md`
    - `.repos/t3code/packages/shared/src/composerTrigger.ts`
    - `.repos/t3code/apps/web/src/components/chat/useComposerTriggerState.ts`
    - `.repos/t3code/apps/web/src/components/chat/useComposerMenuItems.ts`
    - `.repos/t3code/apps/web/src/components/chat/composerSlashCommandSearch.ts`
    - `.repos/t3code/apps/web/src/components/chat/ComposerCommandMenu.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ComposerCommandMenuLayer.tsx`
    - `.repos/t3code/apps/web/src/components/chat/composerCommandKey.ts`
    - `.repos/t3code/apps/web/src/components/chat/ChatComposer.tsx`
    - `.repos/t3code/apps/web/src/components/chat/useComposerSend.ts`
    - `.repos/t3code/packages/client-runtime/src/providerSkills.ts`
    - `.repos/t3code/packages/client-runtime/src/state/composerDispatch.ts`
    - `.repos/t3code/apps/server/src/provider/ClaudeProvider.ts`
    - `.repos/t3code/apps/server/src/provider/CodexProvider.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ContextHandoffDelivery.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ProviderTurnStartService.ts`
  - Acceptance lines
    - In [composer-commands-drafts-2.md](composer-commands-drafts-2.md): CO-10.1, CO-10.2, CO-10.3, CO-10.4, CO-10.5, CO-10.6, CO-10.7, CO-10.8, CO-10.9, CO-10.10, CO-10.11, CO-10.12, CO-10.13, CO-10.14, CO-10.15, CO-10.16, CO-10.17, CO-10.18, CO-10.19, CO-10.20, CO-10.21, CO-10.22, CO-10.23, CO-10.24, CO-10.25, CO-10.26, CO-10.27, CO-10.28
  - Rows that bear on it
    - In [composer-commands-drafts-2.md](composer-commands-drafts-2.md): HI-A1, PH-42, SK-04, LP-289, HI-55, HT-715, LP-270, HI-01, PO-04, FS-D6, HA-21, AS-4201, AS-313, AS-6002, AS-5903
    - In [harness-test-cases-3.md](harness-test-cases-3.md): HC-20
    - In [composer-commands-drafts-3.md](composer-commands-drafts-3.md): AS-5902, MA-1127, SP-TO-154, AS-5907
    - In [approvals-questions-6.md](approvals-questions-6.md): SP-CH-14
    - In [process-rules-3.md](process-rules-3.md): DL-08
    - In [harness-test-recordings.md](harness-test-recordings.md): TS-05
    - In [harness-test-cases-4.md](harness-test-cases-4.md): AS-7701
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The Skills menu

A person tells the agent which procedure to use, and does not depend on the choice of the model.

<!-- decisions:features CO-11 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **CO-11** (feature, In, chat only, proof: scenario) Skills menu (`$`) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: `$` lists the Skills of the selected provider. A Skill chip goes in the message.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/composer.md`
    - `.repos/t3code/apps/web/src/providerSkillSearch.ts`
    - `.repos/t3code/packages/client-runtime/src/providerSkills.ts`
    - `.repos/t3code/packages/shared/src/inlineSkills.ts`
    - `.repos/t3code/apps/web/src/components/chat/useComposerMenuItems.ts`
    - `.repos/t3code/apps/web/src/components/chat/ComposerCommandMenu.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ChatComposer.tsx`
    - `.repos/t3code/apps/web/src/components/ComposerPromptEditorTiptap.tsx`
    - `.repos/t3code/apps/web/src/components/composerInlineChip.ts`
    - `.repos/t3code/apps/web/src/components/chat/SkillInlineText.tsx`
    - `.repos/t3code/apps/server/src/provider/Drivers/ClaudeSkills.ts`
    - `.repos/t3code/apps/server/src/provider/Drivers/ClaudeSkillDispatch.ts`
    - `.repos/t3code/apps/server/src/provider/CodexProvider.ts`
    - `.repos/t3code/packages/provider-cursor/src/server/skills.ts`
    - `.repos/t3code/packages/provider-cursor/src/server/adapter.ts`
  - Acceptance lines
    - In [composer-commands-drafts-3.md](composer-commands-drafts-3.md): CO-11.1, CO-11.2, CO-11.3, CO-11.4, CO-11.5, CO-11.6, CO-11.7, CO-11.8, CO-11.9, CO-11.10, CO-11.11, CO-11.12, CO-11.13, CO-11.14, CO-11.15, CO-11.16, CO-11.17, CO-11.18, CO-11.19, CO-11.20, CO-11.21, CO-11.22, CO-11.23, CO-11.24, CO-11.25
  - Rows that bear on it
    - In [process-rules-3.md](process-rules-3.md): DL-08
    - In [composer-commands-drafts-2.md](composer-commands-drafts-2.md): SK-04, LP-289
    - In [composer-commands-drafts-3.md](composer-commands-drafts-3.md): LP-253, SK-07, HT-1101, HT-1102, MA-1127, MA-1205, CD-02, SK-01, SK-02, SK-05, SP-TO-154
    - In [harness-test-cases.md](harness-test-cases.md): HT-1103
    - In [harness-test-cases-3.md](harness-test-cases-3.md): HC-36
    - In [composer-commands-drafts-4.md](composer-commands-drafts-4.md): SK-08, SK-10, SK-13, SK-14, SK-16, SK-17, MA-109, MA-1129, PM-36, SP-CH-5, SP-D10, SP-AP-181, AS-4203, AS-4101, AS-4202, LP-233, LP-290, MA-434, AS-6505
    - In [process-rules-2.md](process-rules-2.md): CS-19
    - In [approvals-questions-6.md](approvals-questions-6.md): SP-CH-14
    - In [harness-test-recordings.md](harness-test-recordings.md): MA-101
    - In [harness-test-cases-4.md](harness-test-cases-4.md): AS-7701
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Context chips

A chip gives the agent the exact thing that the person talks about, and it keeps the message short.

<!-- decisions:features CO-12 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **CO-12** (feature, In, chat only, proof: scenario) Context chips · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: Terminal text, review comments, browser annotations, pull requests, and threads show as chips at the cursor. Copy and paste keep them.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/composer.md`
    - `.repos/t3code/apps/web/src/components/ContextChip.tsx`
    - `.repos/t3code/apps/web/src/components/contextChipParts.tsx`
    - `.repos/t3code/apps/web/src/components/composerContextPresentation.tsx`
    - `.repos/t3code/apps/web/src/components/ComposerPromptEditorTiptap.tsx`
    - `.repos/t3code/apps/web/src/components/composerInlineTokenPaste.ts`
    - `.repos/t3code/apps/web/src/components/chat/useComposerContextImport.ts`
    - `.repos/t3code/apps/web/src/components/chat/UserMessageContextChips.tsx`
    - `.repos/t3code/apps/web/src/components/ThreadContextChip.tsx`
    - `.repos/t3code/apps/web/src/lib/composerContextRecords.ts`
    - `.repos/t3code/packages/shared/src/composerContextReferences.ts`
    - `.repos/t3code/packages/shared/src/composerContextClipboard.ts`
    - `.repos/t3code/packages/contracts/src/composerContext.ts`
  - Acceptance lines
    - In [composer-commands-drafts-4.md](composer-commands-drafts-4.md): CO-12.1, CO-12.2, CO-12.3, CO-12.4, CO-12.5, CO-12.6, CO-12.7, CO-12.8, CO-12.9, CO-12.10, CO-12.11, CO-12.12, CO-12.13, CO-12.14, CO-12.15, CO-12.16, CO-12.17, CO-12.18
  - Rows that bear on it
    - In [composer-commands-drafts-4.md](composer-commands-drafts-4.md): LP-233, LP-290, SP-D10, MA-434, SP-AP-181, AS-4202, AS-4101
    - In [composer-commands-drafts-5.md](composer-commands-drafts-5.md): MA-614, LP-D10, AS-4206, SP-AP-133, SP-AP-134, SP-AP-135
    - In [approvals-questions-10.md](approvals-questions-10.md): AS-4102
    - In [approvals-questions-6.md](approvals-questions-6.md): RD-2102
    - In [deletion-desktop.md](deletion-desktop.md): MA-328
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Quote selected text

A long reply has many statements. A quote shows the agent which one the person answers.

<!-- decisions:features CO-13 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **CO-13** (feature, In, chat only, proof: scenario) Quote selected text of a reply (Cite) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: The person selects text in a reply or a plan and clicks Cite. A quote chip with an optional comment goes in the composer.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/composer.md`
    - `.repos/t3code/apps/web/src/components/chat/AssistantSelectionToolbar.tsx`
    - `.repos/t3code/apps/web/src/lib/assistantTextSelection.ts`
    - `.repos/t3code/apps/web/src/lib/selectionActions.ts`
    - `.repos/t3code/apps/web/src/components/chat/AssistantCitationChip.tsx`
    - `.repos/t3code/apps/web/src/components/chat/AssistantCitationCommentEditor.tsx`
    - `.repos/t3code/apps/web/src/components/chat/assistantCitationCommentDismissal.ts`
    - `.repos/t3code/apps/web/src/components/chat/AssistantCitationSource.tsx`
    - `.repos/t3code/apps/web/src/lib/assistantCitationNavigation.ts`
    - `.repos/t3code/apps/web/src/components/chat/ProposedPlanCard.tsx`
    - `.repos/t3code/apps/web/src/components/ComposerPromptEditorTiptap.tsx`
    - `.repos/t3code/packages/shared/src/assistantCitations.ts`
  - Acceptance lines
    - In [composer-commands-drafts-5.md](composer-commands-drafts-5.md): CO-13.1, CO-13.2, CO-13.3, CO-13.4, CO-13.5, CO-13.6, CO-13.7, CO-13.8, CO-13.9, CO-13.10, CO-13.11, CO-13.12, CO-13.13, CO-13.14
  - Rows that bear on it
    - In [composer-commands-drafts-5.md](composer-commands-drafts-5.md): LP-239, LP-240
    - In [composer-commands-drafts-4.md](composer-commands-drafts-4.md): LP-290, MA-434, AS-4202, AS-4101
    - In [approvals-questions-6.md](approvals-questions-6.md): RD-2102
    - In [deletion-desktop.md](deletion-desktop.md): MA-328
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Recall a sent prompt

A person often sends almost the same message again.

<!-- decisions:features CO-14 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **CO-14** (feature, In, chat only, proof: scenario) Recall sent prompts · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: `ArrowUp` in an empty composer brings back earlier prompts.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/composer.md`
    - `.repos/t3code/apps/web/src/components/chat/composerPromptHistory.ts`
    - `.repos/t3code/apps/web/src/components/chat/composerCommandKey.ts`
    - `.repos/t3code/apps/web/src/components/chat/ChatComposer.tsx`
    - `.repos/t3code/apps/web/src/components/ChatView.tsx`
  - Acceptance lines
    - In [composer-commands-drafts-5.md](composer-commands-drafts-5.md): CO-14.1, CO-14.2, CO-14.3, CO-14.4, CO-14.5, CO-14.6, CO-14.7, CO-14.8, CO-14.9
  - Rows that bear on it
    - In [composer-commands-drafts-2.md](composer-commands-drafts-2.md): LP-289
    - In [composer-commands-drafts-5.md](composer-commands-drafts-5.md): LP-205, CM-11
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The preview of an attached file

A person looks into a file before or after the send, and does not leave Cogwork. Most of this surface has
no UI prototype, so the lines about its controls come from the UI of t3code (CD-04).

<!-- decisions:features CO-18 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **CO-18** (feature, In, chat only, proof: scenario) Preview of an attached file · Reason: File kinds as DI-07a · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: A file chip opens a preview: code, Markdown, CSV, PDF, ZIP, audio. A password prompt unlocks protected files.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/composer.md`
    - `.repos/t3code/apps/web/src/components/files/AttachmentFilePreview.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ComposerAttachmentStrip.tsx`
    - `.repos/t3code/apps/web/src/components/chat/TimelineUserMessageRow.tsx`
    - `.repos/t3code/apps/web/src/rightPanelStore.ts`
    - `.repos/t3code/apps/web/src/components/files/FilePreviewPanel.tsx`
    - `.repos/t3code/apps/web/src/components/files/fileSurfaceChrome.tsx`
    - `.repos/t3code/apps/web/src/components/files/ReadOnlySourcePreview.tsx`
    - `.repos/t3code/apps/web/src/components/files/LargeTextViewer.tsx`
    - `.repos/t3code/apps/web/src/components/files/DelimitedTablePreview.tsx`
    - `.repos/t3code/apps/web/src/components/files/BrowserDocumentFrame.tsx`
    - `.repos/t3code/apps/web/src/components/files/PdfViewer.tsx`
    - `.repos/t3code/apps/web/src/components/files/FilePasswordPrompt.tsx`
    - `.repos/t3code/packages/shared/src/filePreview.ts`
    - `.repos/t3code/apps/web/src/components/files/RenderedMarkdownFind.tsx`
  - Acceptance lines
    - In [composer-commands-drafts-5.md](composer-commands-drafts-5.md): CO-18.1, CO-18.2, CO-18.3, CO-18.4, CO-18.5, CO-18.6, CO-18.7, CO-18.8, CO-18.9, CO-18.10, CO-18.11
    - In [composer-commands-drafts-6.md](composer-commands-drafts-6.md): CO-18.12, CO-18.13, CO-18.14, CO-18.15, CO-18.16, CO-18.17, CO-18.18, CO-18.19, CO-18.20, CO-18.21, CO-18.22, CO-18.23, CO-18.24, CO-18.25, CO-18.26, CO-18.27, CO-18.28, CO-18.29, CO-18.30, CO-18.31, CO-18.32, CO-18.33, CO-18.34, CO-18.35
  - Rows that bear on it
    - In [composer-commands-drafts-6.md](composer-commands-drafts-6.md): MA-621, LP-232, SP-AP-57, SP-AP-136, SP-AP-141, SP-AP-152, AS-4204, AS-4503, SP-AP-169, SP-AP-180
    - In [approvals-questions-10.md](approvals-questions-10.md): SS-21, AS-4102
    - In [search-activity-3.md](search-activity-3.md): SS-51
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The next sections

The sections that come after this point are in these files:

- [composer-commands-drafts-9.md](composer-commands-drafts-9.md)
