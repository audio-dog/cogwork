# t3code feature inventory: composer and turn control

Part of the [t3code feature inventory](./t3code-feature-inventory.md). Date: 2026-12-03. Resolves
[#1515](https://github.com/audio-dog/cogwork/issues/1515).

The index gives the terms, the evidence labels (**[S]**, **[D]**, **[I]**), and the path prefixes.

Cogwork has no composer today: a person cannot type a message to a Harness in the app. The map
records a prototype on a branch (one Claude Code session with steer, an approval wait, and a
question). That prototype is not on `main`, so the rows below do not count it.

## Composer (24 features)

| ID | Feature | The person sees and does | Agents | t3code source | Cogwork today | Out of scope |
|---|---|---|---|---|---|---|
| CO-01 | Rich text composer | Markdown shows styled while the person types. Lists, quotes, and code blocks have keyboard rules. A setting turns it off. | all | `user/composer.md`; `web/components/ComposerPromptEditorTiptap.tsx` | none | — |
| CO-02 | Message limit and large paste | A message holds 120,000 characters. A paste of 32 KiB or more becomes a text-file attachment. | all | `user/composer.md`; `web/composer-logic.ts` | none | — |
| CO-03 | Attach files and images | Drag, paste, or pick up to 100 files. Images show as thumbnails. Files upload to the machine of the thread. | all. Video goes to the model only on Antigravity | `user/composer.md`; `web/components/chat/useComposerAttachmentIntake.ts` | none | — |
| CO-04 | Attach a folder by path | On desktop, a dropped folder adds its path. Nothing uploads. | all | `user/composer.md`; `web/components/chat/folderDrop.ts` | none | — |
| CO-05 | File mention (`@` path) **[S]** | `@` and part of a file name searches the workspace and inserts a file chip. | all | `web/components/chat/FileSearchResults.tsx`; `pkg/shared/src/composerTrigger.ts` | none | — |
| CO-06 | Thread reference (`@` thread) | `@` and part of a title, a dragged thread, or a pasted link adds a thread chip. The agent reads the thread on demand. | all | `user/composer.md`; `web/components/ThreadLinkPicker.tsx` | none | — |
| CO-07 | Project reference (`@` project) | `@` and part of a project name inserts the project folder path. | all | `user/composer.md`; `web/components/chat/useComposerMenuItems.ts` | none | — |
| CO-08 | Model mention (`@` model) | `@opus` names a model in the prompt (for delegation). The thread model does not change. | all | `user/composer.md`; `web/components/chat/ModelMentionChip.tsx` | none | — |
| CO-09 | Pull request reference (`#`) | `#` lists recent pull requests. Digits match a number. A word searches. | all | `user/composer.md`; `con/composerContext.ts` | none | — |
| CO-10 | Slash commands (`/`) | `/` lists t3code commands (`/model`, `/plan`, `/default`) and the commands of the provider (`/compact`, `/clear`, `/context`). | all. Provider commands differ | `user/composer.md`; `web/components/chat/ComposerCommandMenu.tsx` | none | — |
| CO-11 | Skills menu (`$`) | `$` lists the Skills of the selected provider. A Skill chip goes in the message. | Claude, Codex, Cursor SDK, OpenCode, Pi, fx, ACP. Not Muse Code | `user/composer.md`; `web/providerSkillSearch.ts` | Partial: Skills reach a Run through the Run plan. A person cannot call one (`eng/run-plan-skill-source.ts`) | — |
| CO-12 | Context chips | Terminal text, review comments, browser annotations, pull requests, and threads show as chips at the cursor. Copy and paste keep them. | all | `user/composer.md`; `web/components/ContextChip.tsx` | none | — |
| CO-13 | Quote a reply | The person selects text in a reply or a plan and clicks Cite. A quote chip with an optional comment goes in the composer. | all | `user/composer.md`; `web/components/chat/AssistantSelectionToolbar.tsx` | none | — |
| CO-14 | Recall sent prompts | `ArrowUp` in an empty composer brings back earlier prompts. | all | `user/composer.md`; `web/components/chat/composerPromptHistory.ts` | none | — |
| CO-15 | Suggested next prompt (Labs) | After a turn, a predicted next message shows. `Tab` accepts it. | Claude, Codex | `user/composer.md`; `web/components/chat/usePromptSuggestion.ts` | none | — |
| CO-16 | Prompt stash | `mod+S` puts the draft and its attachments in a stash. The same shortcut brings it back. | all | `user/composer.md`; `web/promptStashStore.ts` | none | — |
| CO-17 | Voice input | A microphone button or `mod+shift+d` dictates into the draft. Audio goes on-device, to a machine, or to a cloud provider that the person selects. | all | `user/voice-input.md`; `web/components/chat/ComposerSpeechButton.tsx` | none | — |
| CO-18 | Attachment preview | A file chip opens a preview: code, Markdown, CSV, PDF, ZIP, audio. A password prompt unlocks protected files. | all | `user/composer.md`; `web/components/files/AttachmentFilePreview.tsx` | none | — |
| CO-19 | Image and video preview | A click opens media. The person saves it or copies its path. | all | `user/composer.md`; `web/components/chat/ExpandedImageDialog.tsx` | none | — |
| CO-20 | Drafts **[S]** | Each thread keeps its draft. A new thread is a draft with its own route until the first send. | all | `web/composerDraftStore.ts`; `web/routes/_chat.draft.$draftId.tsx` | none | — |
| CO-21 | Composer controls bar | Pickers for model, effort, permissions, workspace mode, branch, and machine sit under the composer. Each has a shortcut. | all | `user/keybindings.md`; `web/components/chat/ComposerControlsBar.tsx` | Partial: Provider picker and Traits for each Operation (`rend/components/provider-picker.tsx`) | — |
| CO-22 | Send shortcut setting | `Enter` sends, or `mod+Enter` sends. `Shift+Enter` is a new line. | all | `user/keybindings.md`; `web/components/settings/SettingsPanels.tsx` | none | — |
| CO-23 | Sent message actions **[S]** | Under a sent message: Edit from here and Copy prompt link. Context chips stay visible. | all | `web/components/chat/TimelineUserMessageRow.tsx` | none | — |
| CO-24 | Voice settings | Settings select where the audio goes, download a local transcription model, hold a dictionary of terms, clean the transcript with a model, and set the order of microphones. | — | `user/voice-input.md`; `web/components/settings/VoiceSettingsPanel.tsx` | none | — |

## Turn control (16 features)

The capability values for Claude, Codex, and Cursor SDK are **read in source**:
`srv/orchestration-v2/Adapters/ClaudeAdapterV2.ts`, `srv/orchestration-v2/Adapters/CodexAdapterV2.ts`,
`pkg/provider-cursor/src/server/adapter.ts`.

| ID | Feature | The person sees and does | Agents | t3code source | Cogwork today | Out of scope |
|---|---|---|---|---|---|---|
| TC-01 | Send and stream | The person sends a message. The reply, the reasoning, and the tool activity stream in. A "Starting" phase shows before the first output. | all | `user/composer.md`; `web/components/chat/useComposerSend.ts` | none for send. Stream: Run transcript (`rend/components/run-transcript.tsx`) | — |
| TC-02 | Queue a follow-up | A message sent while the agent works stays on the server for the next turn. | all three declare `supportsQueuedMessages` | `user/composer.md`; `web/components/chat/QueuedRunsControl.tsx` | none | — |
| TC-03 | Steer the running turn | A message goes into the running turn. | Claude: after its active tool calls. Codex: yes, also during compaction. Cursor SDK: text only; a steer with an attachment starts the run again | `user/composer.md`; `con/orchestrationV2.ts` (`queued-message.promote-to-steer`) | none | — |
| TC-04 | Follow-up default and opposite action | A setting selects Queue or Steer as the default. `mod+Enter` does the other one. | all | `user/composer.md`; `web/components/chat/ComposerPrimaryActions.tsx` | none | — |
| TC-05 | Queued message actions | Each queued message has Send now, Edit, and Remove. `mod+Shift+Enter` steers the oldest one. | all | `user/composer.md`; `web/components/chat/useQueuedRunEdit.ts` | none | — |
| TC-06 | Stop the turn | Stop interrupts the agent. It also stops delegated subagents. | all | `user/keybindings.md`; `con/orchestrationV2.ts` (`run.interrupt`) | Cancel a Run from the Item tab (`rend/components/item-tab.tsx`; `eng/workflow-run-cancel.ts`) | — |
| TC-07 | Force stop **[S]** | When a thread does not react to Stop, a second action ends it. | all | `web/components/chat/useForceStopThread.ts`; `con/orchestrationV2.ts` (`thread.interrupt.unresponsive`) | none | — |
| TC-08 | Resume | After a stop or a server restart, queued messages pause. Resume in an empty composer continues. | Claude, Codex, Cursor SDK continue with no new prompt (`supportsNativeResume`) | `user/composer.md`; `web/components/chat/useComposerResume.ts` | Partial: Retry and Session resume start a new Run on the same Session (`eng/resume-policy.ts`) | — |
| TC-09 | Continue after a restart | After an update, a crash, or a reboot, active threads continue with no action from the person. Threads that wait for the person do not. | all that can resume | `user/updating.md`; `srv/orchestration-v2/ProviderRuntimeRecoveryService.ts` | Partial: Crash recovery (`eng/crash-recovery.ts`) | — |
| TC-10 | Retry a failed start **[S]** | A row in the timeline has a Retry button when a turn did not start. | all | `web/components/chat/V2LifecycleRow.tsx`; `con/orchestrationV2.ts` (`prepared-run.retry`) | Partial: the engine retries after one minute, then two (`packages/engine/GLOSSARY-runs.md`) | — |
| TC-11 | Goals | `/goal <criteria>` makes the agent work across turns until the goal is met. `/goal clear`, `pause`, and `resume` control it. | Codex, Claude, OpenCode 2.2.5+. Antigravity: `/goal` only. Not Cursor SDK | `user/composer.md`; `srv/orchestration-v2/ProviderTurnStartService.ts` | none | — |
| TC-12 | Compact the conversation | `/compact` makes the context smaller. Claude also has an auto-compact threshold and a Compact chip for idle threads. | `/compact`: where the provider has it. Idle and threshold: Claude only | `user/providers-claude.md`; `web/components/chat/compaction.logic.ts` | none | — |
| TC-13 | New session in the same thread | `/clear` starts a new provider session. Earlier messages stay above a "New session" line. | all | `user/composer.md`; `web/components/chat/ComposerFreshSession.tsx` | Partial: a fresh start makes a new Session (`eng/session-choice.ts`) | — |
| TC-14 | Usage limit recovery | When the provider is at its limit, the thread shows Resume, Resume at reset, and Snooze until reset. Settings can make these automatic. | Reset time: Claude, Codex | `user/thread-sidebar.md`; `web/components/chat/UsageLimitRecoveryBanner.tsx` | Partial: Cooldown window for a rate limit (`eng/cooldown.ts`) | — |
| TC-15 | Turn status line | A line shows what the agent does now and the elapsed time. | all | `user/activity-log.md`; `web/components/chat/ThreadNow.tsx` | The "Now" line and elapsed time in the Run transcript (`rend/components/run-transcript.tsx`) | — |
| TC-16 | Restart agent session | A palette command starts the provider session again, so new Skills and MCP servers load. | all | `user/composer.md`; `web/components/CommandPalette.tsx` | none | — |
