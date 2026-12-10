# Audit: Composer (CO), Turn control (TC), Timeline (TL)

**Labels.** S = read in source. D = read in docs. Paths use the inventory prefixes; `chat/` is `web/components/chat/`. "Missed" = the code was at the old commit (checked with `git grep` or `git cat-file`).

**Timeline check.** Some timeline features have rows in other parts: SH-04 to SH-07, BR-10 to BR-12, PL-02, PL-04, DI-11, DI-12, TH-21, TH-28, TH-32, SH-02. The `TL` rows below are the timeline features with no row in any part file.

## 1. New features

| ID | Feature | The person sees and does | Agents | Evidence | Added or missed | Out of scope |
|---|---|---|---|---|---|---|
| CO-25 | Read replies aloud | A Read aloud button is beside a completed reply. The spoken word is highlighted. A small player pauses, stops, and sets the speed. A click on a word, or "Read from here" on a selection, starts there. Voices: system, local model, Grok TTS, OpenRouter, ElevenLabs. | — | D `user/composer.md`; S `chat/ReadAloudBar.tsx`, `con/readAloud.ts` | Added | model API (cloud voices only) |
| CO-26 | Send and go to next thread | `mod+Enter` in an idle thread sends, then opens the next thread in the list. | — | D `user/thread-sidebar.md`; S `con/keybindings.ts` (`composer.sendAndNextThread`) | Added | — |
| CO-27 | Send and start a new thread | `mod+alt+Enter` in an existing thread sends, then opens a new draft. | — | D `user/keybindings.md`; S `web/composer-logic.ts` (`composer.sendAndNewThread`) | Missed | — |
| CO-28 | Reply to a response | A Reply button below a reply adds a response chip to the composer. The agent reads that response again by its id. | all | S `chat/TimelineAssistantRows.tsx`; `con/composerContext.ts` (`response`) | Missed | — |
| CO-29 | Machine mention (`@` machine) | `@` and a machine name adds a machine chip, when linked environments are available. | all | S `chat/useComposerMenuItems.ts` (`matchComposerEnvironmentItems`); D `user/composer.md` ("machine mentions") | Missed | remote access and hosting |
| CO-30 | Draw on an image | In the preview of a draft image, "Draw on image" adds freehand lines, arrows, and text labels. | all | S `chat/ImageAnnotationOverlay.tsx`; `chat/ExpandedImageDialog.tsx` | Missed | — |
| CO-31 | Type or paste anywhere | A character typed, or text pasted, outside a text field goes to the composer. | — | S `chat/composerFocusRedirect.ts`; `chat/usePasteToFocusComposer.ts` | Missed | — |
| CO-32 | Artifact templates | A reply shows a template card (document, presentation, spreadsheet, and more). "Use template" adds its prompt to the composer. | Codex (the type is `CodexArtifactTemplate`); other agents not verified | S `web/components/ChatMarkdown.tsx`; `pkg/shared/src/codexArtifactTemplates.ts` | Missed | — |
| TC-17 | Agent manages the queue | An agent lists, edits, cancels, reorders, and promotes queued messages with the `t3_queue` tool. | agents with t3code MCP tools | S `srv/mcp/toolkits/thread/tools.ts` | Missed | — |
| TL-1 | Turn fold | The work of a completed turn folds below one line: "Worked for 2m" or "You stopped after 40s". A click opens it and loads the work. Work after a steer folds below "Continued for…". An attempt that a steer stopped shows as "Superseded attempt". | all | S `chat/MessagesTimeline.logic.ts`; `chat/MessagesTimeline.tsx` | Missed | — |
| TL-2 | History paging | "Load earlier turns" and "Load skipped turns" load the older parts of a long thread. | all | S `chat/MessagesTimeline.tsx` | Missed | — |
| TL-3 | Follow and scroll | The timeline follows new output until the person scrolls away. A "Scroll to end" button says what waits there. A thread opens at the position where the person left it. | all | S `chat/useTimelineFollow.ts`; `chat/TimelineOverlays.tsx`; `chat/useTimelinePositionRestore.ts` | Missed | — |
| TL-4 | Code block actions | A code block shows its language or file name, with Wrap lines, Copy code, and, for a shell block, Run in terminal. A Markdown block changes between source and rendered view. | all | S `chat/MarkdownCodeBlock.tsx`; `web/components/ChatMarkdown.tsx` | Missed | — |
| TL-5 | Links in replies | A file link opens the file viewer. Its menu opens the editor, shows the file in the file manager, and copies the path. The menu of a web link opens the built-in browser or the system browser, or links a pull request to the thread. A thread link shows as a chip. | all | S `chat/MarkdownFileLink.tsx`; `chat/externalLinkContextMenu.ts`; `chat/MarkdownThreadLink.tsx` | Missed | — |
| TL-6 | Callouts, details, tables | Replies show callouts (Note, Tip, Important, Warning, Caution, Insight), sections that collapse, and tables with Copy table. | all | S `web/components/ChatMarkdown.tsx`; `chat/MarkdownDetails.tsx`; `chat/MarkdownTable.tsx` | Missed | — |
| TL-7 | Lifecycle dividers | Lines mark: Run interrupted (with the reason), a model or effort change, Context handoff, Forked from conversation, Created thread, Thread moved, and Context compacted with token counts. | all | S `chat/V2LifecycleRow.tsx`; `chat/MessagesTimeline.tsx` | Missed | — |
| TL-8 | Typed tool results | An open tool row shows a result for its type: a file read with line numbers and syntax colours, search hits grouped by file, web results as links, tool images, and a strip of the images that the agent looked at. | all | S `chat/V2ItemInspector.tsx`; `chat/FileReadResult.tsx` | Missed. File read view: added | — |
| TL-9 | Sent message display | A long sent message folds ("Show full message"). An automation prompt folds with "Open automation". A steer shows "Steer · waiting to be read". A review comment shows as a card with its diff lines. | all | S `chat/TimelineUserMessageRow.tsx`; `chat/UserMessageReviewCommentCard.tsx` | Missed. Card file: added | — |
| TL-10 | Agent message in a turn | The agent calls `send_to_user`. The text shows as a reply before the turn ends. | agents with t3code MCP tools | S `srv/mcp/toolkits/message/tools.ts`; `chat/TimelineAssistantRows.tsx` | Missed | — |
| TL-11 | Error rows | A failed turn shows an error row with the message. A usage limit row gives the reset time. | all | S `chat/TimelineWorkEntryRow.tsx` | Missed | — |
| TL-12 | Timeline display settings | Chat width, time format, and word wrap for code. | — | S `con/settings.ts` (`chatWidth`, `timestampFormat`, `wordWrap`) | Missed | — |

## 2. Changed rows

- **CO-03:** A local environment, or one reached directly over Tailscale, takes files up to 2 GiB (D `user/composer.md`). A send waits until pasted images are ready (S `chat/ComposerHeldSendBanner.tsx`; missed).
- **CO-05:** `@name:12-20` (a name with a line number) does not open the file search (S `pkg/shared/src/composerTrigger.ts`, `isLineReferenceQuery`).
- **CO-13:** The button is now "Cite". The selection toolbar also has "Ask in side chat" (the quote goes to a new side chat draft) and "Read from here". Both are added (D `user/thread-sidebar.md`; S `chat/AssistantSelectionToolbar.tsx`).
- **CO-15:** `Right Arrow` also accepts. Agents did not change: Claude and Codex.
- **CO-17, CO-24:** ElevenLabs is a new cloud provider. "Sign in with OpenRouter" is an alternative to a key. "Unload now" removes the local model from memory (D `user/voice-input.md`; S `con/settings.ts`).
- **CO-18:** "Load anyway" loads a remote attachment that is larger than the preview limit. The docs no longer give a 50 MB ZIP limit (D `user/composer.md`).
- **TC-05:** `Ctrl+Enter` also sends the oldest queued message. The action "Send now" moves a slash command to the front of the queue. "Skip compaction and send" is a third form (D `user/composer.md`; S `chat/QueuedRunsControl.tsx`).
- **TC-11:** A goal banner at the end of the timeline shows the objective, with Resume and Clear (S `chat/ThreadActivityBanners.tsx`). Agent support did not change. `pkg/provider-cursor/src/server/adapter.ts` has no goal code.
- **TC-12:** A scheduled task that continues a thread sends `/compact` after its run (added). Idle compaction also has "Before the cache expires (beta)" and "Never" (D `user/providers-claude.md`).
- **TC-02, TC-03, TC-08:** No change. `git diff` shows no changed capability line for Claude, Codex, or Cursor SDK.
- **SH-11:** `repo` and `pr` accept a URL of each supported host, not only GitHub (D `user/prompt-links.md`).
- **MS-01 (not my area):** The row says there is no settings page. **Settings → Tools** now adds, edits, and removes MCP servers, and lists the servers "Found in your agents". A Labs "MCP gateway" signs in for all agents (D `user/tools.md`; S `web/routes/_chat.settings.tools.tsx`, added).
- **SA-06 (not my area):** Background work can have `needsUserAction`. The thread then asks for input (S `con/orchestrationV2.ts`; Claude and Cursor SDK adapters).

## 3. Rows that are wrong or not confirmed

- **CO-10:** `/plan` and `/default` are not commands in the app. The t3code list is `/model`, `/side`, `/btw`, `/clear` (S `chat/useComposerMenuItems.ts`; `apps/mobile/src/features/threads/use-composer-command-menu.ts`). The two names are only in a type that nothing uses (`pkg/shared/src/composerTrigger.ts`). The old commit is the same.
- **CO-05:** The evidence file is wrong. `chat/FileSearchResults.tsx` shows the results of the file search tool of the agent. The `@` search is `useComposerPathSearch` in `chat/useComposerMenuItems.ts`. The feature is correct.
- **TC-10:** Retry is narrower. The button shows only when workspace preparation failed (S `chat/TimelineWorkEntryRow.tsx`; `chat/TimelineV2EventRow.tsx`). I found no retry or regenerate control for a reply.
- **TC-07:** The person uses a "Force stop" button in the banner "Agent not responding to Stop". It kills the processes of the agent and needs the server capability `threadForceStop` (S `chat/ThreadActivityBanners.tsx`; `chat/useForceStopThread.ts`). `thread.interrupt.unresponsive` is an internal command.
- **Context meter:** The composer has no context meter. Only the Compact chip shows a token count (S `chat/ComposerPrimaryActions.tsx`). MO-10 is correct.
- **Not confirmed in the code** (file exists, not opened): CO-01, CO-07, CO-08, CO-09, CO-16, CO-20, CO-21, CO-22, TC-09, TC-14.

## 4. Open items resolved

- **Plan mode control:** The web composer has no control. Each send path gives `DEFAULT_INTERACTION_MODE` (S `chat/useComposerSend.ts`; `chat/useComposerResume.ts`; `chat/useMultipleModelSend.ts`). `web/components/settings/ScheduledTasksSettings.tsx` has an `interactionMode` field; I did not look for its control.
- **`queued-run.reorder`:** Confirmed. The agent path is the `t3_queue` tool (TC-17).
- **`chat/ChatCanvas.tsx`:** Still not opened.

## 5. Coverage

- **Read:** the brief, the index, my part file, the notes file, and the rows of the other parts by search. Docs at the latest commit and their diff: `composer.md`, `voice-input.md`, `prompt-links.md`, `question-attachments.md`, `tools.md`, `keybindings.md`, `activity-log.md`, `providers-grok.md`; the diff of `thread-sidebar.md` and `providers-claude.md`.
- **Read in source:** the full diff of `orchestrationV2.ts`, `keybindings.ts`, and `composerTrigger.ts`; the added lines of `settings.ts`; the list of added and deleted files in `apps/web/src`; `useComposerMenuItems.ts` and `TimelineAssistantRows.tsx` in full; parts of `MessagesTimeline.tsx`, `MessagesTimeline.logic.ts`, `V2ItemInspector.tsx`, `V2LifecycleRow.tsx`, `MarkdownCodeBlock.tsx`, `ChatMarkdown.tsx`, `TimelineWorkEntryRow.tsx`; the capability object of the Cursor SDK adapter. For about 60 more files in `chat/`, I read the UI strings and the comments only.
- **Not read:** `apps/mobile` (one function only), `apps/desktop/src`, `ChatComposer.tsx` and `ChatView.tsx` in full, `ComposerPromptEditorTiptap.tsx`, `DraftHeroHeadline.tsx`, `ChatCanvas.tsx`, the speech code, the settings pages, and the provider adapters other than their capability lines. I did not run t3code.
