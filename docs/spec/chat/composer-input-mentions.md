# The input of the composer: text, attachments and mentions

The composer is the place where a person writes to the agent. It is on the home screen and in each open
thread. This area has what a person puts into the composer: formatted text, a long text, files, images
and folders. It also has the things that a person names with a character: a file, a thread or a Project
with `@`, and a pull request with `#`. The commands, the Skills, the quotes, the previews and the drafts
are in the area `composer-commands-drafts`. The controls below the text and the send are in the area
`composer-send`.

## Rich text composer

A person sees the form of a message while the person writes it.

<!-- decisions:features CO-01 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **CO-01** (feature, In, chat only, proof: scenario) Rich text composer (S) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: Markdown shows styled while the person types. Lists, quotes, and code blocks have keyboard rules. A setting turns it off.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/composer.md`
    - `.repos/t3code/apps/web/src/components/ComposerPromptEditorTiptap.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ChatComposer.tsx`
    - `.repos/t3code/apps/web/src/components/chat/composerCommandKey.ts`
    - `.repos/t3code/apps/web/src/composer-rich-text-doc.ts`
    - `.repos/t3code/apps/web/src/composer-rich-text.ts`
    - `.repos/t3code/apps/web/src/composer-list-continuation.ts`
    - `.repos/t3code/apps/web/src/composer-code-block.ts`
    - `.repos/t3code/apps/web/src/components/chat/ComposerCodeBlockNodeView.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ComposerCodeBlockLanguagePicker.tsx`
    - `.repos/t3code/apps/web/src/composer-undo-grouping.ts`
    - `.repos/t3code/apps/web/src/composerPlaceholder.ts`
    - `.repos/t3code/apps/web/src/composer-markdown-source.ts`
  - Acceptance lines
    - In [composer-input-mentions-2.md](composer-input-mentions-2.md): CO-01.1, CO-01.2, CO-01.3, CO-01.4, CO-01.5, CO-01.6, CO-01.7, CO-01.8, CO-01.9, CO-01.10, CO-01.11, CO-01.12, CO-01.13, CO-01.14, CO-01.15, CO-01.16, CO-01.17, CO-01.18, CO-01.19, CO-01.20, CO-01.21
  - Rows that bear on it
    - In [composer-input-mentions-2.md](composer-input-mentions-2.md): SP-CH-1, SP-CH-2, SP-CH-20, SP-FR-109
    - In [approvals-questions-6.md](approvals-questions-6.md): SP-CH-14, LP-287, LP-D11, MA-622, RD-2102
    - In [composer-commands-drafts-2.md](composer-commands-drafts-2.md): LP-289
    - In [composer-commands-drafts-6.md](composer-commands-drafts-6.md): SP-AP-57
    - In [approvals-questions-7.md](approvals-questions-7.md): AS-6205
    - In [deletion-desktop.md](deletion-desktop.md): MA-328
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Message limit and large paste

A person can paste a long log or a long document and keep a short message.

<!-- decisions:features CO-02 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **CO-02** (feature, In, chat only, proof: scenario) Message limit; a large paste becomes a text file · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: A message holds 120,000 characters. A paste of 32 KiB or more becomes a text-file attachment.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/composer.md`
    - `.repos/t3code/packages/client-runtime/src/textPaste.ts`
    - `.repos/t3code/apps/web/src/components/chat/useComposerAttachmentIntake.ts`
    - `.repos/t3code/apps/web/src/components/chat/composerSubmission.ts`
    - `.repos/t3code/apps/web/src/components/chat/ComposerPromptLengthValidation.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ChatComposer.tsx`
    - `.repos/t3code/apps/web/src/lib/desktopPasteAsText.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ProviderTurnStartService.ts`
    - `.repos/t3code/apps/web/src/components/composerAttachmentInsertion.ts`
    - `.repos/t3code/apps/web/src/components/chat/TimelineUserMessageRow.tsx`
    - `.repos/t3code/apps/web/src/components/chat/TimelineUserMessageRow.logic.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ContextHandoffDelivery.ts`
    - `.repos/t3code/packages/provider-core/src/server/handoffBudget.ts`
    - `.repos/t3code/packages/provider-core/src/server/failure.ts`
  - Acceptance lines
    - In [composer-input-mentions-2.md](composer-input-mentions-2.md): CO-02.1, CO-02.2, CO-02.3, CO-02.4, CO-02.5, CO-02.6, CO-02.7, CO-02.8, CO-02.9, CO-02.10, CO-02.11, CO-02.12
  - Rows that bear on it
    - In [composer-input-mentions-2.md](composer-input-mentions-2.md): PH-33, PH-62, PH-31, PH-32
    - In [composer-commands-drafts-6.md](composer-commands-drafts-6.md): LP-232
    - In [approvals-questions-10.md](approvals-questions-10.md): SS-21, AS-4102
    - In [composer-input-mentions-3.md](composer-input-mentions-3.md): PH-34
    - In [composer-commands-drafts-4.md](composer-commands-drafts-4.md): AS-4101, AS-4202
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Attach files and images

A person can show the agent a picture, or give it a file that is not in the working folder.

<!-- decisions:features CO-03 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **CO-03** (feature, In, chat only, proof: scenario) Attach files and images · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: Drag, paste, or pick up to 100 files. Images show as thumbnails. Files upload to the machine of the thread.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/composer.md`
    - `.repos/t3code/apps/web/src/components/chat/useComposerAttachmentIntake.ts`
    - `.repos/t3code/apps/web/src/components/chat/ComposerAttachmentStrip.tsx`
    - `.repos/t3code/apps/web/src/components/chat/composerAttachmentFiles.ts`
    - `.repos/t3code/apps/web/src/components/chat/workspaceFileDrop.ts`
    - `.repos/t3code/apps/web/src/components/chat/ComposerImageThumbnail.tsx`
    - `.repos/t3code/apps/web/src/components/chat/preparingComposerImages.ts`
    - `.repos/t3code/apps/web/src/components/chat/ComposerHeldSendBanner.tsx`
    - `.repos/t3code/apps/web/src/lib/imageCompression.ts`
    - `.repos/t3code/apps/web/src/lib/attachmentUploadQueue.ts`
    - `.repos/t3code/apps/server/src/assets/AttachmentUpload.ts`
    - `.repos/t3code/packages/provider-core/src/server/attachmentPrompt.ts`
    - `.repos/t3code/apps/web/src/components/chat/ChatComposer.tsx`
    - `.repos/t3code/apps/web/src/components/composerAttachmentInsertion.ts`
    - `.repos/t3code/apps/web/src/components/chat/composerAttachmentReferences.ts`
    - `.repos/t3code/apps/web/src/components/chat/TimelineUserMessageRow.tsx`
  - Acceptance lines
    - In [composer-input-mentions-3.md](composer-input-mentions-3.md): CO-03.1, CO-03.2, CO-03.3, CO-03.4, CO-03.5, CO-03.6, CO-03.7, CO-03.8, CO-03.9, CO-03.10, CO-03.11, CO-03.12, CO-03.13, CO-03.14, CO-03.15, CO-03.16, CO-03.17, CO-03.18, CO-03.19
  - Rows that bear on it
    - In [approvals-questions-10.md](approvals-questions-10.md): SS-21, LP-286, LP-280, MA-444, MA-624, MA-1008, AS-4102
    - In [composer-commands-drafts-6.md](composer-commands-drafts-6.md): LP-232, MA-621
    - In [search-activity-3.md](search-activity-3.md): SS-51
    - In [composer-input-mentions-3.md](composer-input-mentions-3.md): HT-208, HI-A5, AS-4103
    - In [composer-commands-drafts-2.md](composer-commands-drafts-2.md): LP-270
    - In [composer-commands-drafts-4.md](composer-commands-drafts-4.md): AS-4101, AS-4202
    - In [approvals-questions-9.md](approvals-questions-9.md): LP-267, AS-4106
    - In [harness-test-cases-2.md](harness-test-cases-2.md): HC-3
    - In [approvals-questions-6.md](approvals-questions-6.md): RD-2102
    - In [deletion-desktop.md](deletion-desktop.md): MA-328
    - In [verification-proof-5.md](verification-proof-5.md): MD-06
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Attach a folder by its path

A person can point the agent to a folder outside the working folder.

<!-- decisions:features CO-04 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **CO-04** (feature, In, chat only, proof: scenario) Attach a folder by its path · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: On desktop, a dropped folder adds its path. Nothing uploads.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/composer.md`
    - `.repos/t3code/apps/web/src/components/chat/folderDrop.ts`
    - `.repos/t3code/apps/web/src/components/chat/workspaceFileDrop.ts`
    - `.repos/t3code/apps/web/src/components/chat/ChatComposer.tsx`
    - `.repos/t3code/packages/shared/src/composerTrigger.ts`
    - `.repos/t3code/apps/desktop/src/preload.ts`
    - `.repos/t3code/apps/web/src/components/ComposerPromptEditorTiptap.tsx`
  - Acceptance lines
    - In [composer-input-mentions-3.md](composer-input-mentions-3.md): CO-04.1, CO-04.2, CO-04.3, CO-04.4, CO-04.5, CO-04.6, CO-04.7, CO-04.8
  - Rows that bear on it
    - In [approvals-questions-10.md](approvals-questions-10.md): LP-286, AS-4102
    - In [composer-commands-drafts-4.md](composer-commands-drafts-4.md): AS-4101, AS-4202
    - In [composer-input-mentions-3.md](composer-input-mentions-3.md): AS-4103
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## File mention

A person can name a file or a folder of the working folder with a part of its name.

<!-- decisions:features CO-05 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **CO-05** (feature, In, chat only, proof: scenario) File mention (`@` path) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: `@` and part of a file name searches the workspace and inserts a file chip.
  - Files of t3code to read before the build
    - `.repos/t3code/packages/shared/src/composerTrigger.ts`
    - `.repos/t3code/apps/web/src/composer-logic.ts`
    - `.repos/t3code/apps/web/src/components/chat/useComposerMenuItems.ts`
    - `.repos/t3code/apps/web/src/components/chat/ComposerCommandMenu.tsx`
    - `.repos/t3code/apps/web/src/components/chat/composerCommandKey.ts`
    - `.repos/t3code/apps/web/src/components/chat/ChatComposer.tsx`
    - `.repos/t3code/apps/web/src/components/chat/FileTagChip.tsx`
    - `.repos/t3code/apps/web/src/composer-editor-mentions.ts`
    - `.repos/t3code/apps/web/src/state/queries.ts`
    - `.repos/t3code/apps/server/src/workspace/WorkspaceEntries.ts`
    - `.repos/t3code/apps/server/src/workspace/WorkspaceSearchIndex.ts`
    - `.repos/t3code/apps/web/src/components/chat/UserMessageContextChips.tsx`
    - `.repos/t3code/apps/web/src/components/ComposerPromptEditorTiptap.tsx`
  - Acceptance lines
    - In [composer-input-mentions-3.md](composer-input-mentions-3.md): CO-05.1, CO-05.2, CO-05.3, CO-05.4, CO-05.5, CO-05.6, CO-05.7, CO-05.8, CO-05.9, CO-05.10, CO-05.11, CO-05.12, CO-05.13, CO-05.14, CO-05.15, CO-05.16, CO-05.17, CO-05.18, CO-05.19, CO-05.20
  - Rows that bear on it
    - In [composer-commands-drafts-2.md](composer-commands-drafts-2.md): LP-289
    - In [composer-commands-drafts-4.md](composer-commands-drafts-4.md): SP-D10, LP-233, LP-290, MA-434, AS-4101, SP-AP-181, AS-4202
    - In [composer-commands-drafts-5.md](composer-commands-drafts-5.md): MA-614
    - In [composer-input-mentions-3.md](composer-input-mentions-3.md): GC-01
    - In [composer-input-mentions-4.md](composer-input-mentions-4.md): CM-41
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Thread reference

A person can give the agent the work of a second thread, with no copy of its text.

<!-- decisions:features CO-06 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **CO-06** (feature, In, chat only, proof: scenario) Thread reference (`@` thread) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: `@` and part of a title, a dragged thread, or a pasted link adds a thread chip. The agent reads the thread on demand.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/composer.md`
    - `.repos/t3code/apps/web/src/components/chat/useComposerMenuItems.ts`
    - `.repos/t3code/packages/client-runtime/src/composerThreadItems.ts`
    - `.repos/t3code/apps/web/src/components/chat/threadContextDrag.ts`
    - `.repos/t3code/apps/web/src/components/chat/threadContextDrop.logic.ts`
    - `.repos/t3code/apps/web/src/components/chat/ThreadContextDragGhost.tsx`
    - `.repos/t3code/apps/web/src/components/Sidebar.tsx`
    - `.repos/t3code/apps/web/src/components/composerInlineTokenPaste.ts`
    - `.repos/t3code/packages/shared/src/threadLinks.ts`
    - `.repos/t3code/packages/shared/src/composerContextReferences.ts`
    - `.repos/t3code/apps/web/src/components/ThreadContextChip.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ChatComposer.tsx`
    - `.repos/t3code/apps/web/src/components/chat/UserMessageContextChips.tsx`
    - `.repos/t3code/packages/shared/src/composerTrigger.ts`
    - `.repos/t3code/apps/web/src/components/composerContextPresentation.tsx`
  - Acceptance lines
    - In [composer-input-mentions-4.md](composer-input-mentions-4.md): CO-06.1, CO-06.2, CO-06.3, CO-06.4, CO-06.5, CO-06.6, CO-06.7, CO-06.8, CO-06.9, CO-06.10, CO-06.11, CO-06.12, CO-06.13, CO-06.14, CO-06.15, CO-06.16, CO-06.17, CO-06.18, CO-06.19
  - Rows that bear on it
    - In [composer-input-mentions-4.md](composer-input-mentions-4.md): PH-A5, LP-252, LP-291, TO-10, WR-D8, AS-4104, LP-84, AS-6405
    - In [composer-commands-drafts-2.md](composer-commands-drafts-2.md): LP-289
    - In [composer-commands-drafts-4.md](composer-commands-drafts-4.md): LP-233, LP-290, MA-434, AS-4101, AS-4202
    - In [approvals-questions-11.md](approvals-questions-11.md): WR-47
    - In [composer-commands-drafts-5.md](composer-commands-drafts-5.md): MA-614
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Project reference

A person can point the agent to a second Project.

<!-- decisions:features CO-07 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **CO-07** (feature, In, chat only, proof: scenario) Project reference (`@` Project) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: `@` and part of a project name inserts the project folder path.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/composer.md`
    - `.repos/t3code/apps/web/src/components/chat/useComposerMenuItems.ts`
    - `.repos/t3code/packages/client-runtime/src/composerThreadItems.ts`
    - `.repos/t3code/apps/web/src/components/chat/ChatComposer.tsx`
    - `.repos/t3code/packages/shared/src/composerTrigger.ts`
    - `.repos/t3code/apps/web/src/components/chat/ComposerCommandMenu.tsx`
    - `.repos/t3code/apps/web/src/components/ComposerPromptEditorTiptap.tsx`
  - Acceptance lines
    - In [composer-input-mentions-4.md](composer-input-mentions-4.md): CO-07.1, CO-07.2, CO-07.3, CO-07.4, CO-07.5, CO-07.6, CO-07.7, CO-07.9, CO-07.10, CO-07.11, CO-07.12
  - Rows that bear on it
    - In [composer-commands-drafts-2.md](composer-commands-drafts-2.md): LP-289
    - In [composer-commands-drafts-4.md](composer-commands-drafts-4.md): LP-290, MA-434, AS-4101, LP-233, AS-4202
    - In [composer-input-mentions-4.md](composer-input-mentions-4.md): SP-PR-200
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The next sections

The sections that come after this point are in these files:

- [composer-input-mentions-6.md](composer-input-mentions-6.md)
