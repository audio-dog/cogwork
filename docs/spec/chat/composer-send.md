# The controls of the composer, the send key, and a sent message

This area is about the send of a message and the time after it. It has the controls in and below the
composer card, the key that sends a message, and a second key that also opens a new thread. It has the
button below a message of the person that goes back to that message, and the button below a reply that
answers that reply. It also lets a person type with no click into the composer first. The text field, the
attachments, the menus and the drafts of the composer are in the other two composer areas. The queue and
the steer are in the area of the turns.

## Controls of the composer

A person sees and changes, near the text, how the agent works: the model, the effort, the Permission
mode, the workspace and the branch. Each picker is a feature of its own. This feature puts them together.

<!-- decisions:features CO-21 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **CO-21** (feature, In, chat only, proof: scenario) Controls bar · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: Pickers for model, effort, permissions, workspace mode, branch, and machine sit under the composer. Each has a shortcut.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/keybindings.md`
    - `.repos/t3code/apps/web/src/components/chat/ComposerControlsBar.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ComposerFooterControls.tsx`
    - `.repos/t3code/apps/web/src/components/chat/composerControlsOwnership.ts`
    - `.repos/t3code/apps/web/src/components/chat/ComposerModelEffort.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ComposerSurface.tsx`
    - `.repos/t3code/apps/web/src/components/chat/composerShortcuts.ts`
    - `.repos/t3code/apps/web/src/components/chat/ChatComposer.tsx`
    - `.repos/t3code/apps/web/src/components/BranchToolbar.tsx`
    - `.repos/t3code/apps/web/src/components/BranchToolbar.logic.ts`
    - `.repos/t3code/apps/web/src/components/BranchToolbarEnvModeSelector.tsx`
    - `.repos/t3code/apps/web/src/components/ComposerContextPermissions.tsx`
    - `.repos/t3code/apps/web/src/components/chat/composerEventScope.ts`
  - Acceptance lines
    - In [composer-send-2.md](composer-send-2.md): CO-21.1, CO-21.2, CO-21.3, CO-21.4, CO-21.5, CO-21.6, CO-21.7, CO-21.8, CO-21.9, CO-21.10, CO-21.11, CO-21.12, CO-21.13, CO-21.14, CO-21.15, CO-21.16, CO-21.17, CO-21.18, CO-21.19, CO-21.20, CO-21.21, CO-21.22, CO-21.23, CO-21.24, CO-21.25, CO-21.26
  - Rows that bear on it
    - In [composer-send-2.md](composer-send-2.md): LP-278, SP-AP-237, LP-G9, LP-279, LP-120, LP-169, SP-AP-63, KB-37, KB-39, KB-41, KB-48, KB-60, MA-623, RD-1036
    - In [composer-commands-drafts-5.md](composer-commands-drafts-5.md): LP-D10
    - In [approvals-questions-10.md](approvals-questions-10.md): LP-280
    - In [composer-commands-drafts-6.md](composer-commands-drafts-6.md): SP-AP-169
    - In [approvals-questions-6.md](approvals-questions-6.md): MA-622, RD-2102
    - In [composer-commands-drafts-2.md](composer-commands-drafts-2.md): FS-D6
    - In [deletion-desktop.md](deletion-desktop.md): MA-328
    - In [composer-send-3.md](composer-send-3.md): AS-5402
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Send key

Some people write long messages and want the Enter key for a new line. A setting gives them the choice.

<!-- decisions:features CO-22 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **CO-22** (feature, In, chat only, proof: scenario) Send key (S) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: `Enter` sends, or `mod+Enter` sends. `Shift+Enter` is a new line.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/keybindings.md`
    - `.repos/t3code/apps/web/src/components/settings/SettingsPanels.tsx`
    - `.repos/t3code/apps/web/src/composer-logic.ts`
    - `.repos/t3code/apps/web/src/components/chat/composerCommandKey.ts`
    - `.repos/t3code/apps/web/src/components/chat/ComposerPrimaryActions.tsx`
    - `.repos/t3code/packages/client-runtime/src/state/composerDispatch.ts`
    - `.repos/t3code/packages/shared/src/keybindings.ts`
    - `.repos/t3code/apps/web/src/components/settings/KeybindingsSettings.logic.ts`
  - Acceptance lines
    - In [composer-send-3.md](composer-send-3.md): CO-22.1, CO-22.2, CO-22.3, CO-22.4, CO-22.5, CO-22.6, CO-22.7, CO-22.8, CO-22.9, CO-22.10, CO-22.11, CO-22.12, CO-22.13, CO-22.14, CO-22.15, CO-22.16, CO-22.17, CO-22.18, CO-22.19, CO-22.20, CO-22.21, CO-22.22, CO-22.23, CO-22.24, CO-22.25, CO-22.26, CO-22.27, CO-22.28, CO-22.29, CO-22.30, CO-22.31, CO-22.32, CO-22.33, CO-22.34
  - Rows that bear on it
    - In [composer-send-3.md](composer-send-3.md): SP-CH-3, SP-CH-8, SP-CH-15, SP-CH-17, SP-CH-21, SP-KB-217, LP-281, LP-282
    - In [approvals-questions-6.md](approvals-questions-6.md): SP-CH-14
    - In [composer-commands-drafts-2.md](composer-commands-drafts-2.md): LP-289
    - In [composer-send-4.md](composer-send-4.md): KB-43, AS-4301, LP-229, LP-283, SP-CH-22, KB-33
    - In [composer-input-mentions-2.md](composer-input-mentions-2.md): SP-CH-20
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Edit from here

A person who sees that the work went the wrong way can go back to an earlier message and write it again.
The rewind of the files and of the conversation of the Harness is DI-09.

<!-- decisions:features CO-23 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **CO-23** (feature, In, chat only, proof: scenario) Sent message: Edit from here · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: Under a sent message: Edit from here and Copy prompt link. Context chips stay visible.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/chat/TimelineUserMessageRow.tsx`
    - `.repos/t3code/apps/web/src/components/chat/UserMessageContextChips.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ChatOverlayHosts.tsx`
    - `.repos/t3code/apps/web/src/components/chat/useTimelineRewind.ts`
    - `.repos/t3code/apps/web/src/components/chat/chatViewSend.ts`
    - `.repos/t3code/apps/web/src/components/chat/MessagesTimeline.logic.ts`
    - `.repos/t3code/packages/client-runtime/src/state/threadCheckpoints.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/CheckpointRollbackService.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/CheckpointRestoreSafety.ts`
  - Acceptance lines
    - In [composer-send-4.md](composer-send-4.md): CO-23.1, CO-23.2, CO-23.3, CO-23.4, CO-23.5, CO-23.6, CO-23.7, CO-23.8, CO-23.9, CO-23.10, CO-23.11, CO-23.12, CO-23.13, CO-23.14, CO-23.15, CO-23.16, CO-23.17, CO-23.18, CO-23.19, CO-23.20, CO-23.21
  - Rows that bear on it
    - In [composer-send-4.md](composer-send-4.md): PH-82, PH-04, LP-230, GC-52, GC-A6, LP-231, LP-234, GC-50
    - In [composer-commands-drafts-4.md](composer-commands-drafts-4.md): LP-233, MA-434
    - In [composer-send-5.md](composer-send-5.md): GC-51, GC-53, HM-26, AS-4302, LP-206, AS-4501, AS-4502, AS-4507
    - In [composer-commands-drafts-2.md](composer-commands-drafts-2.md): PO-04
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Send, then start a new thread

A person can send a message to a thread and immediately write the first message of the next one.

<!-- decisions:features CO-27 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **CO-27** (feature, In, chat only, proof: scenario) Send, then start a new thread (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: `mod+alt+Enter` in an existing thread sends, then opens a new draft.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/keybindings.md`
    - `.repos/t3code/packages/shared/src/keybindings.ts`
    - `.repos/t3code/apps/web/src/composer-logic.ts`
    - `.repos/t3code/apps/web/src/components/chat/composerCommandKey.ts`
    - `.repos/t3code/apps/web/src/components/chat/useComposerSend.ts`
    - `.repos/t3code/apps/web/src/components/ChatView.tsx`
    - `.repos/t3code/apps/web/src/lib/chatThreadActions.ts`
    - `.repos/t3code/apps/web/src/hooks/useHandleNewThread.ts`
  - Acceptance lines
    - In [composer-send-5.md](composer-send-5.md): CO-27.1, CO-27.2, CO-27.3, CO-27.4, CO-27.5, CO-27.6, CO-27.7
  - Rows that bear on it
    - In [composer-send-5.md](composer-send-5.md): KB-44, SP-KB-224
    - In [composer-send-3.md](composer-send-3.md): SP-KB-217, LP-282
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Reply to one response

In a long thread, a person can say which reply the message is about.

<!-- decisions:features CO-28 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **CO-28** (feature, In, chat only, proof: scenario) Reply to one response (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: A Reply button below a reply adds a response chip to the composer. The agent reads that response again by its id.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/chat/TimelineAssistantRows.tsx`
    - `.repos/t3code/packages/contracts/src/composerContext.ts`
    - `.repos/t3code/apps/web/src/lib/composerContextRecords.ts`
    - `.repos/t3code/apps/web/src/lib/assistantTextSelection.ts`
    - `.repos/t3code/apps/web/src/components/chat/ChatComposer.tsx`
    - `.repos/t3code/apps/web/src/components/chat/useComposerSend.ts`
    - `.repos/t3code/packages/shared/src/composerContextReferences.ts`
    - `.repos/t3code/apps/web/src/components/chat/UserMessageContextChips.tsx`
    - `.repos/t3code/apps/web/src/components/chat/AssistantCitationChip.tsx`
    - `.repos/t3code/apps/web/src/lib/assistantCitationNavigation.ts`
    - `.repos/t3code/apps/web/src/composerDraftStore.ts`
    - `.repos/t3code/apps/web/src/components/ChatView.tsx`
  - Acceptance lines
    - In [composer-send-5.md](composer-send-5.md): CO-28.1, CO-28.2, CO-28.3, CO-28.4, CO-28.5, CO-28.6, CO-28.7, CO-28.8, CO-28.9, CO-28.10, CO-28.11, CO-28.12, CO-28.13
  - Rows that bear on it
    - In [composer-send-5.md](composer-send-5.md): LP-236, LP-271
    - In [approvals-questions-9.md](approvals-questions-9.md): LP-266, LP-267
    - In [composer-commands-drafts-4.md](composer-commands-drafts-4.md): MA-434
    - In [approvals-questions-8.md](approvals-questions-8.md): TO-11
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Type or paste outside a field

A person can start to type with no click into the composer first.

<!-- decisions:features CO-31 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **CO-31** (feature, In, chat only, proof: scenario) Type or paste outside a field goes to the composer (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: A character typed, or text pasted, outside a text field goes to the composer.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/chat/composerFocusRedirect.ts`
    - `.repos/t3code/apps/web/src/components/chat/usePasteToFocusComposer.ts`
    - `.repos/t3code/apps/web/src/components/chat/useChatShortcuts.ts`
    - `.repos/t3code/apps/web/src/components/chat/ChatComposer.tsx`
    - `.repos/t3code/apps/web/src/lib/surfaceShortcutKey.ts`
    - `.repos/t3code/apps/web/src/lib/sideChatPane.ts`
  - Acceptance lines
    - In [composer-send-5.md](composer-send-5.md): CO-31.1, CO-31.2, CO-31.3, CO-31.4
  - Rows that bear on it
    - In [approvals-questions-8.md](approvals-questions-8.md): LP-261
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Rows that later rows replaced

These rows are about the composer of the first pass of the prototype. They belong to no feature. The
words of each row name the rows that have its place.

<!-- decisions:rows LP-121, LP-123, LP-124, LP-125, LP-127 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **LP-121** (prototype item, layout, chat only, proof: none, replaced by LP-278) Replaced by LP-278. · Reason: `chat/ComposerSurface.tsx`, `chat/ChatComposer.tsx` | S | Serves: CO · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/research/chat-home-layout-prototype-catalog-home-and-first-pass.md) [2](https://github.com/audio-dog/cogwork/issues/1535#issuecomment-7715376958)
- **LP-123** (prototype item, layout, chat only, proof: none, replaced by LP-280) Replaced by LP-280. · Reason: `chat/ChatComposer.tsx`, `chat/ComposerControl.tsx` | S | Serves: CO, MO · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/research/chat-home-layout-prototype-catalog-home-and-first-pass.md) [2](https://github.com/audio-dog/cogwork/issues/1535#issuecomment-7715376958)
- **LP-124** (prototype item, state, shared, proof: none, replaced by LP-281) Replaced by LP-281. · Reason: `chat/ComposerPrimaryActions.tsx` | S | Serves: TC, HI-02 · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/research/chat-home-layout-prototype-catalog-home-and-first-pass.md) [2](https://github.com/audio-dog/cogwork/issues/1535#issuecomment-7715376958)
- **LP-125** (prototype item, layout, shared, proof: none, replaced by LP-279) Replaced by LP-279. · Reason: `chat/ComposerSurface.tsx` (`ContextStrip`), `BranchToolbar.logic.ts`, `chat/runtimeModeConfig.ts` | S | Serves: GI, SP · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/research/chat-home-layout-prototype-catalog-home-and-first-pass.md) [2](https://github.com/audio-dog/cogwork/issues/1535#issuecomment-7715376958)
- **LP-127** (prototype item, layout, chat only, proof: none, replaced by LP-201 to LP-294) Replaced by LP-201 to LP-294. · Reason: Cogwork: voice is Later | W | Serves: — · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/research/chat-home-layout-prototype-catalog-home-and-first-pass.md) [2](https://github.com/audio-dog/cogwork/issues/1535#issuecomment-7715376958)
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Not in this spec

These features have a different answer than In.

<!-- decisions:out-of-scope CO-23b, CO-24, CO-25, CO-29, CO-30, CO-32 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **CO-23b** (feature, Out (map), chat only, proof: none, the answer is Out (map)) Sent message: copy a prompt link · Reason: Hosted site · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
- **CO-24** (feature, Later, chat only, proof: none, the answer is Later) Voice settings · Reason: Voice · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: Settings select where the audio goes, download a local transcription model, hold a dictionary of terms, clean the transcript with a model, and set the order of microphones. Changed: Settings → Voice now has a Read aloud section also. Evidence: S `web/components/settings/ReadAloudSettingsSection.tsx`.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/voice-input.md`
    - `.repos/t3code/apps/web/src/components/settings/VoiceSettingsPanel.tsx`
    - `.repos/t3code/apps/web/src/components/settings/ReadAloudSettingsSection.tsx`
- **CO-25** (feature, Later, chat only, proof: none, the answer is Later) Read replies aloud (N) · Reason: Voice · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: A Read aloud button is beside a completed reply. The spoken word is highlighted. A small player pauses, stops, and sets the speed. A click on a word, or "Read from here" on a selection, starts there. Voices: system, local model, Grok TTS, OpenRouter, ElevenLabs. **Read aloud** below a reply speaks it. A player above the composer has pause, speed, and stop, and the word that is read is highlighted. Settings → Voice selects System voices, a local model, Grok TTS, OpenRouter, or ElevenLabs.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/composer.md`
    - `.repos/t3code/apps/web/src/components/chat/ReadAloudBar.tsx`
    - `.repos/t3code/packages/contracts/src/readAloud.ts`
- **CO-29** (feature, Out (map), chat only, proof: none, the answer is Out (map)) Machine mention (N) · Reason: Remote access · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: `@` and a machine name adds a machine chip, when linked environments are available.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/chat/useComposerMenuItems.ts`
    - `.repos/t3code/docs/user/composer.md`
- **CO-30** (feature, Later, chat only, proof: none, the answer is Later) Draw on an attached image (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: In the preview of a draft image, "Draw on image" adds freehand lines, arrows, and text labels.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/chat/ImageAnnotationOverlay.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ExpandedImageDialog.tsx`
- **CO-32** (feature, Later, chat only, proof: none, the answer is Later) Artifact template cards (N) · Reason: Codex only · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: A reply shows a template card (document, presentation, spreadsheet, and more). "Use template" adds its prompt to the composer.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/ChatMarkdown.tsx`
    - `.repos/t3code/packages/shared/src/codexArtifactTemplates.ts`
<!-- prettier-ignore-end -->
<!-- decisions:end -->
