# Coverage sweep: t3code features that fit no inventory row

Latest source: `61ee644f16f3`. Old commit: `cb0bdcc00b8b`.

**Labels.** **S** = read in source. **D** = read in docs. **S\*** = read in source from UI strings and file names only; I did not read the logic. Paths use the inventory prefixes (`web/`, `desk/`, `srv/`, `con/`, `user/`).

**When.** *New* = added after the old commit. *Missed* = the file or setting was in the old commit. *Omitted* = the notes file says the inventory left it out on purpose.

## 1. New features

| ID | Feature | The person sees and does | Agents | Evidence | When | Out of scope |
|---|---|---|---|---|---|---|
| XX-1 | Custom frontends on desktop | **View → Use Custom Frontend…** loads a Vite dev server URL or a build folder as the app UI. The person selects **Trust and Use**. **Restore Bundled Frontend** goes back. Servers and agents continue. | — | D `user/custom-frontends.md`; S `desk/app/DesktopCustomFrontend.ts`, `desk/window/DesktopApplicationMenu.ts` | New | — (the Tailscale or LAN source is remote) |
| XX-2 | Startup recovery window | When the local server does not start, a window says "T3 Code could not start". It offers Update, download of the last version that started, Open releases, Copy details, Quit. | — | S `desk/app/DesktopStartupRecovery.ts`; D `user/updating.md` | Missed | — |
| XX-3 | Error screen | "Something went wrong" with Copy error, Try again, Reload app, **Use bundled frontend**. Also "Page not found" with Go home. | — | S `web/routes/__root.tsx` | Missed (the bundled-frontend button is new) | — |
| XX-4 | Desktop menu and right-click menu | Menu: Check for Updates, Settings, Paste as Text, Reload, Force Reload, Developer Tools, app zoom, full screen, macOS Speech. A tap on `Alt` opens the menu on Windows and Linux (new). Right-click: spelling suggestions, Copy Link, Copy Image. | — | S `desk/window/DesktopApplicationMenu.ts`, `desk/window/DesktopWindow.ts`, `desk/window/AltMenuTap.ts` | Missed | — |
| XX-5 | Threads from version 1 | First start of version 2 copies and migrates the old database. Messages migrate; sessions, diffs, and tool activity do not. | all | D `user/thread-migration.md` | Omitted | — |
| XX-6 | Open source licences page | Settings → About → View licenses, with search. | — | D `user/open-source-licenses.md`; S `web/routes/_chat.settings.open-source-licenses.tsx` | Omitted | — |
| XX-7 | GitHub star prompt | A prompt asks the person to star the repository. | — | S\* `web/components/GitHubStarPrompt.tsx` | Omitted | — |
| TH+ | Thread groups (Labs) | A group keeps threads with one goal together across projects and machines. Add to group, New thread in group, drag, rename, ungroup. A thread that an agent starts joins the group. | Agents with t3code MCP tools read and change groups (`t3_thread_group`) | D `user/thread-sidebar.md`; S `web/components/ThreadGroupDialog.tsx`, `con/orchestrationV2.ts` (`thread.group.set`) | New | — |
| TH+ | Thread pop-out window (Labs, desktop) | Right-click → **Pop out into window**. The window has the chat and composer only. **Bring back here** returns it. | all | D `user/thread-sidebar.md`; S `web/components/ThreadPopoutHost.tsx`, `desk/ipc/methods/window.ts` | New | — |
| TH+ | Sidebar project filter | A menu limits the sidebar to selected projects, with search and "All projects". | — | S\* `web/components/sidebar/SidebarProjectScopeMenu.tsx`; D `user/thread-sidebar.md` (one sentence) | Missed | — |
| TH+ | Send and go to next thread | In an idle thread, `mod+Enter` sends and opens the next thread in the list. | all | D `user/thread-sidebar.md`; S `con/keybindings.ts` (`composer.sendAndNextThread`) | New | — |
| TH+ | Ask in side chat | The person selects text in a reply and opens a side chat with that text quoted. | all | D `user/thread-sidebar.md` | New | — |
| TH+ | Lineage control | "Related threads" shows the parent, the subagents, and "Previous agents". It has merge back, stop subagent, and disconnect agent session. | all | S\* `web/components/chat/ThreadRelationshipsControl.tsx`; D `user/thread-sidebar.md` names "Lineage" | Missed (the notes list the file as not opened) | — |
| TH+ | Machine load in thread details | A block shows disk space used and free, with warnings when it is low. | — | S\* `web/components/chat/ThreadDetailsMachineLoad.tsx` | Missed (not opened) | — |
| TH+ | Snooze options and title instructions | Settings edit the choices of the snooze menu. A text field adds instructions to the title prompt. | — | S\* `web/components/settings/SnoozePresetsSettings.tsx`, `ThreadTitleInstructionsSettings.tsx` | Missed | — |
| CO+ | Read replies aloud | **Read aloud** beside a reply speaks it. The word is highlighted. A player above the composer pauses, stops, and changes speed. **Read from here** starts at a selection. Voices: system, Grok TTS, OpenRouter, ElevenLabs, or a local model that the person downloads. | — | D `user/composer.md`; S `web/components/chat/ReadAloudBar.tsx`, `srv/speech/LocalSpeechSynthesis.ts`, `packages/audio-cpp` | New | model API (cloud voices) |
| CO+ | Draw on an image attachment | An overlay draws freehand lines, arrows, and text labels on an attached image, with erase and undo. | — | S\* `web/components/chat/ImageAnnotationOverlay.tsx` (used by `ExpandedImageDialog.tsx`) | Missed | — |
| DI+ | EPUB narration | The EPUB viewer has Read aloud and Pause narration. | — | S\* `web/components/files/EpubNarration.tsx` | Missed (not opened) | — |
| BR+ | Voice input for a browser annotation | An annotation takes dictated text. | — | S\* `web/components/preview/PreviewAnnotationSpeech.tsx` (one string) | Missed | — |
| MO+ | Fallback model | "Used for new threads when the default model's provider is out of usage." | all | S `web/components/settings/ProjectDefaultsSettings.tsx`, `con/settings.ts` (`fallbackModelSelection`) | Missed | — |
| MS+ | Settings → Tools page | The person adds, edits, and removes MCP servers. **Found in your agents** lists servers from the config of each agent; **Add** copies one. A field marked Secret goes to the secret store. | Found in: Claude, Codex, Cursor SDK, Kiro, Antigravity, fx | D `user/tools.md`; S `web/components/settings/ToolsSettingsPanel.tsx`, `McpServerDialog.tsx` | New | — |
| MS+ | MCP gateway (Labs) | t3code signs in to OAuth MCP servers itself. Each agent reaches them through t3code. When off, only Claude and Codex use `oauth`. | all that get the servers | D `user/tools.md`; S `con/settings.ts` | New | — |
| ST+ | Sidebar navigation entries | A setting hides the Pull requests, Issues, and Usage links of the sidebar. | — | S `web/components/settings/SidebarNavigationSettings.tsx` | New | — |
| ST+ | `t3` command in Settings | Settings → About installs or removes the `t3` command and has **Add to PATH**. | — | S `web/components/settings/CliCommandSettingsRow.tsx`; D `user/install.md` | Missed | — |
| ST+ | General settings with no row | Confirmations for unpin, archive, delete, and terminal close. Time format. Project order. Show usage consumed. Response streaming (by turn or by paragraph). Environment identification. Contrast, glass opacity, chat width. | — | S `web/components/settings/settingsSearch.ts`, `con/settings.ts` (`responseStreamingMode`) | Missed | — |
| NO+ | In-app notification | A toast shows when a different thread finishes, fails, or needs input while the app has focus. | all | S `web/components/settings/SettingsPanels.tsx` (`in-app-notifications`) | Missed | — |
| SC+ | Sign in with the GitHub app | A third GitHub connection: the "T3 Code for GitHub" app. On only when `T3CODE_FEATURE_FLAGS` has `github_app_client_id=…`. | — | S `web/components/settings/SourceControlAppSignInSettings.tsx`, `packages/shared/src/FeatureFlags.ts` | Missed | — |
| SC+ | Merge defaults | Default merge method. Follow pull request templates. | — | S `web/components/settings/settingsSearch.ts` | Missed | PR review (merge method) |
| PS+ | Controls of the other providers | Kiro: an Agent selector beside the model. Pi: extension dialogs show in the composer. Antigravity: four sign-in methods and a managed runtime. OpenCode: an external server URL. fx: backends as groups in the model picker. | those providers | D `user/providers-kiro.md`, `-pi.md`, `-antigravity.md`, `-opencode.md`, `-fx.md` | Missed (PS-09 names the providers only) | — |
| SE+ | 1Password with no desktop prompt | A service account token or a Connect server lets a server with no screen read secrets. | — | D `user/secrets-1password-service-account.md`, `-connect.md` | Missed | — |
| AU+ | CLI commands with no row | `t3 up`, `status`, `pair`, `connect`, `auth`, `environment`, `policy`, `browser setup`, `feedback`, `install`, `uninstall`; `t3 service status`, `restart`, `uninstall`, `protect`; `t3 project remove`, `rename`. | — | D `user/cli.md`; S `srv/cli/*.ts` | Missed (`environment name` and `connect --for` are new) | remote for `up`, `status`, `pair`, `connect`, `auth`, `environment link` |
| AU+ | Linux memory protection | `t3 service protect` keeps the server alive when memory is low. `--undo` removes it. | — | D `user/background-service.md`; S `srv/cli/service.ts` | Missed | — |
| RM+ | Add a machine with no sign-in on it | `t3 connect --for <email>` prints a code. The person approves it under "Machines waiting to join" on a signed-in device. | — | D `user/remote-access.md`; S `srv/cli/connectRequest.ts`, `web/components/cloud/HostRequests.tsx` | New | remote |
| RM+ | Name an environment | **Rename…** in Settings → Environments, or `t3 environment name`. All devices show the name. | — | D `user/remote-access.md`; S `srv/cli/environment.ts` | Dialog missed; CLI new | remote |
| RM+ | Add a project to another machine | A dialog clones the project on a second machine and can copy ignored files. | — | S\* `web/components/AddProjectToMachineDialog.tsx` | Missed | remote |
| RM+ | More machines with T3 Chat | A paid T3 Chat account raises the limit of 3 hosts to 10 or 100. | — | D `user/remote-access.md`, `user/faq.md`; S\* `web/components/cloud/TunnelUsage.tsx` | Missed | remote |
| RM+ | Nitro UI mobile app (trial) | A second mobile client on Nitro UI: threads, composer, pull requests, issues, usage, notifications. | all | S `apps/mobile-nitro/README.md` | New | mobile |

## 2. Changed rows

- **MS-01.** The row says "There is no settings page". Settings → Tools now exists. Evidence: D `user/tools.md`; S `web/routes/_chat.settings.tools.tsx`.
- **Notes, fact 9.** "t3code has no settings page" for MCP servers is now false.
- **TH-13.** The Working section is not beta now. It is on by default, at Settings → General. Evidence: D `user/thread-sidebar.md`.
- **ST-19 and notes, fact 8.** The Labs page now has 13 switches (see the list in section 5). Three are new: Thread groups, Thread pop-out windows, MCP gateway. `/settings/beta` is a stub: "Renamed to /settings/labs". Evidence: S `web/components/settings/LabsSettingsPanel.tsx`, `web/routes/_chat.settings.beta.tsx`.
- **Settings route list** (settings part file). Add `tools`.
- **CO-24.** Settings → Voice now has a Read aloud section also. Evidence: S `web/components/settings/ReadAloudSettingsSection.tsx`.
- **AU-13.** `t3 project` also has `remove` and `rename`. They were in the old commit. Evidence: S `srv/cli/project.ts`.
- **TH-31.** The notice can now be hidden until the problem clears, for an hour, or until tomorrow. Evidence: D `user/background-service.md`.

## 3. Rows that are wrong or that I could not confirm

- **MS-01** is wrong at the latest commit (see section 2).
- **ST-14.** I found no tray icon. `desk/` has no `Tray` use (S, search). Updates are in the menu and the sidebar only.
- **Sample prompts.** I found none. The empty state shows "What should we work on?" and a project picker (S `web/components/NoProjectsHero.tsx`, `web/components/chat/DraftHeroHeadline.tsx`).
- **Deep links.** `t3code://app` is the origin of the app. I did not confirm a `t3code://` link that opens a thread. Links to `app.t3.codes` open in the desktop app (S `desk/app/DesktopWebLinks.ts`, comments only). SH-11 and BR-09 cover them.
- **S\* rows.** For those rows I read UI strings only. The behaviour text is an inference from the strings.

## 4. Open items of the inventory that I resolved

- Three of the four files that the notes list as "saw and did not open" hold a feature: `ThreadRelationshipsControl.tsx` (Lineage), `ThreadDetailsMachineLoad.tsx` (machine load), `EpubNarration.tsx` (narration). `ChatCanvas.tsx` is layout code and holds no feature.

## 5. Coverage statement

**Docs (step 1).** `docs/user/` has 62 files. 12 have no citation in any part file:

- `custom-frontends.md` (new) → XX-1.
- `thread-migration.md` → XX-5. `open-source-licenses.md` → XX-6.
- `providers-antigravity.md`, `-opencode.md`, `-kiro.md`, `-pi.md`, `-muse.md`, `-fx.md` → PS-09 names the providers; see PS+.
- `secrets-1password-service-account.md`, `secrets-1password-connect.md` → SE+.
- `README.md` → an index. It has no feature of its own.

I read those 12 files, `docs/README.md`, and these in full: `cli.md`, `install.md`, `welcome-page.md`, `background-service.md`, `updating.md`, `diagnostics.md`, `telemetry.md`, `faq.md`, `managed-policy.md`, `outside-agents.md`, `keyboard-focus.md`, `default-browser.md`, `triage.md`, `guest-links.md`, `tools.md`. I read the added lines of `/tmp/t3code-docs-user.diff`. I did not read `t3-json.md`, `multi-repo-projects.md`, `browser-import.md`, or `question-attachments.md`; each has a citation.

**Apps and packages (step 2).** New: `apps/mobile-nitro` (RM+) and `packages/audio-cpp` (the native runtime for local Read aloud voices). `apps/docs` and `apps/marketing` are web sites, in both commits.

**Routes (step 3).** One new route: `_chat.settings.tools`. `approve-agent` and `connect-agent` are in AU-09. `projects.$projectKey` and `threads.$environmentId.$threadId` are link routes (SH-10, SH-11). I compared each `.tsx` file name of `apps/web/src` with the inventory text, and read the strings of about 45 files with no citation. I extracted 179 setting titles from `settingsSearch.ts` and 63 command palette titles.

**First run (step 4).** PS-02 and PJ-12 cover the Welcome page. The page also has **Set up all**, a Phone step (QR code and T3 Connect), **Start without an agent**, and **Add to PATH**. These have no row of their own.

**CLI (step 5).** I listed each `Command.make` in `srv/cli`. Rows exist for `t3`, `serve`, `app`, `project add`, `doctor`, `update` (AU-13), `thread` (AU-12), `workflow` (AU-08), `triage` (AU-15), `service install` (AU-16), `theme set` (ST-08), `trace summary` (ST-16). The others are in AU+.

**Desktop shell (step 6).** Rows exist for update (ST-14), quit hold (ST-18), dock badge (NO-02), default browser (BR-09), SnapShots (SH-08), WSL (RM-12), SSH (RM-03). No row: XX-1, XX-2, XX-4, pop-out windows. I did not read `desk/preview`, `desk/snapShot`, `desk/ssh`, `desk/wsl`, or `desk/updates`.

**Timeline rendering (step 7).** Rows exist for: streaming (TC-01), status line (TC-15), work log, commands, file edits, tool calls and command output (SH-04, SH-05), reasoning (SH-06), copy and export (SH-07), images (CO-19), sent message (CO-23), plan card (PL-02), diff links and counts (DI-11, DI-12), HTML renders (BR-10), Mermaid and math (BR-12), limit stop (US-08), failed start (TC-10). No row for:

- Markdown rendering of a reply (code blocks, tables, file links, thread links).
- A general error row.
- The todo list in the timeline (PL-04 is the thread details only).
- File read and file tool result rows (`FileReadResult.tsx`, `FileToolResult.tsx`, new).
- The review comment card on a sent message (`UserMessageReviewCommentCard.tsx`, new).

I did not read the rendering code.

**Flags (step 8).** A person can turn on:

- **Labs:** Boring sidebar (group by project), Thread groups, Two-line folder rows, Thread pop-out windows, Guest links, Linked environments, Workflows (with "Skipped runs kept"), Suggest next prompt, MCP gateway, Simlock device hosts (alpha), Fast worktree checkout, Agent feedback.
- **Beta outside Labs:** Review guides (Source control); Claude idle compaction "Before the cache expires (beta)" (`con/settings.ts`).
- **`T3CODE_FEATURE_FLAGS`:** `secret_providers` (the Secrets settings), `tanstack_source`, `github_app_client_id=…` (S `packages/shared/src/FeatureFlags.ts`).
- **Update track:** Nightly.

**Not read:** `apps/mobile`, `apps/mobile-nitro/src`, `docs/internals`, `docs/operations`, the provider packages, and most of `apps/server/src`. I did not run t3code.
