# Composer commands drafts: the next sections of the area (part 9)

This file continues [composer-commands-drafts.md](composer-commands-drafts.md). It holds the next
sections of that file.

## The preview of an image or a video

A picture in the conversation is small. The preview shows it in full. The prototype has images only, so
the lines about videos and about the menu of the media come from the UI of t3code (CD-04).

<!-- decisions:features CO-19 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **CO-19** (feature, In, chat only, proof: scenario) Preview of an image or a video · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: A click opens media. The person saves it or copies its path.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/composer.md`
    - `.repos/t3code/apps/web/src/components/chat/ExpandedImageDialog.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ExpandedImagePreview.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ZoomableImage.tsx`
    - `.repos/t3code/apps/web/src/components/media/MediaActions.tsx`
    - `.repos/t3code/apps/web/src/components/media/mediaContent.ts`
    - `.repos/t3code/apps/web/src/components/media/MediaVideoPlayer.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ChatMarkdownMedia.tsx`
    - `.repos/t3code/apps/web/src/components/chat/markdownImageGallery.ts`
    - `.repos/t3code/apps/web/src/components/chat/ComposerAttachmentStrip.tsx`
    - `.repos/t3code/apps/web/src/components/chat/TimelineUserMessageRow.tsx`
    - `.repos/t3code/apps/web/src/components/chat/TimelineWorkGroupRows.tsx`
  - Acceptance lines
    - In [composer-commands-drafts-6.md](composer-commands-drafts-6.md): CO-19.1
    - In [composer-commands-drafts-7.md](composer-commands-drafts-7.md): CO-19.2, CO-19.3, CO-19.4, CO-19.5, CO-19.6, CO-19.7, CO-19.8, CO-19.9, CO-19.10, CO-19.11, CO-19.12, CO-19.13, CO-19.14, CO-19.15, CO-19.16, CO-19.17, CO-19.18, CO-19.19, CO-19.20, CO-19.21, CO-19.22, CO-19.23, CO-19.24, CO-19.25, CO-19.26, CO-19.27, CO-19.28, CO-19.29, CO-19.30, CO-19.31
  - Rows that bear on it
    - In [composer-commands-drafts-6.md](composer-commands-drafts-6.md): LP-232, AS-4204
    - In [composer-commands-drafts-7.md](composer-commands-drafts-7.md): LP-249, LP-216, MA-628
    - In [approvals-questions-10.md](approvals-questions-10.md): LP-286, MA-624, AS-4102
    - In [search-activity-3.md](search-activity-3.md): SS-51
    - In [process-rules-2.md](process-rules-2.md): CS-05
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Drafts

A person moves between threads while a message is not complete.

<!-- decisions:features CO-20 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **CO-20** (feature, In, chat only, proof: scenario) Drafts · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: Each thread keeps its draft. A new thread is a draft with its own route until the first send.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/composerDraftStore.ts`
    - `.repos/t3code/apps/web/src/threadRoutes.ts`
    - `.repos/t3code/apps/web/src/hooks/useHandleNewThread.ts`
    - `.repos/t3code/apps/web/src/components/chat/composerImagePersistence.ts`
    - `.repos/t3code/apps/web/src/components/chat/useComposerSend.ts`
    - `.repos/t3code/apps/web/src/lib/discardComposerDraft.ts`
    - `.repos/t3code/apps/web/src/components/sidebar/SidebarDraftBlock.tsx`
    - `.repos/t3code/apps/web/src/components/sidebar/SidebarThreadRow.tsx`
    - `.repos/t3code/apps/web/src/components/ChatView.tsx`
    - `.repos/t3code/apps/web/src/components/Sidebar.tsx`
    - `.repos/t3code/apps/web/src/components/threadActionMenu.logic.ts`
  - Acceptance lines
    - In [composer-commands-drafts-7.md](composer-commands-drafts-7.md): CO-20.1, CO-20.2, CO-20.3, CO-20.4, CO-20.5, CO-20.6, CO-20.7, CO-20.8, CO-20.9, CO-20.10, CO-20.11, CO-20.12, CO-20.13, CO-20.14
    - In [composer-commands-drafts-8.md](composer-commands-drafts-8.md): CO-20.15, CO-20.16, CO-20.17, CO-20.18, CO-20.19, CO-20.20, CO-20.21, CO-20.22, CO-20.23, CO-20.24, CO-20.25, CO-20.26, CO-20.27, CO-20.28, CO-20.29, CO-20.30, CO-20.31
  - Rows that bear on it
    - In [composer-commands-drafts-8.md](composer-commands-drafts-8.md): AS-219, AS-4205, AS-4207, SP-FR-258
    - In [approvals-questions-10.md](approvals-questions-10.md): AS-4102, MA-444, MA-624
    - In [process-rules-4.md](process-rules-4.md): MA-1101
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Not in this spec

<!-- decisions:out-of-scope CO-15, CO-16, CO-17 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **CO-15** (feature, Later, chat only, proof: none, the answer is Later) Suggested next prompt · Reason: Labs · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: After a turn, a predicted next message shows. `Tab` accepts it.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/composer.md`
    - `.repos/t3code/apps/web/src/components/chat/usePromptSuggestion.ts`
- **CO-16** (feature, Later, chat only, proof: none, the answer is Later) Prompt stash · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: `mod+S` puts the draft and its attachments in a stash. The same shortcut brings it back.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/composer.md`
    - `.repos/t3code/apps/web/src/promptStashStore.ts`
- **CO-17** (feature, Later, chat only, proof: none, the answer is Later) Dictation · Reason: Voice · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: A microphone button or `mod+shift+d` dictates into the draft. Audio goes on-device, to a machine, or to a cloud provider that the person selects.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/voice-input.md`
    - `.repos/t3code/apps/web/src/components/chat/ComposerSpeechButton.tsx`
<!-- prettier-ignore-end -->
<!-- decisions:end -->
