# Audit: settings, notifications, usage (ST, NO, US)

Labels: **[S]** read in source, **[D]** read in docs. Paths use the prefixes of the index. **new** = added after `cb0bdcc00b8b`. **missed** = present at the old commit (the setting id is in the old `web/components/settings/settingsSearch.ts`, or the file has no relevant diff), but the inventory has no row. I did not run t3code.

## 1. New features

| ID | Feature | The person sees and does | Agents | Evidence | Timing | Out of scope |
|---|---|---|---|---|---|---|
| ST-21 | Custom frontend (desktop) | **View → Use Custom Frontend…** takes a dev server URL or a build folder, then **Trust and Use**. The window loads that web UI. **Restore Bundled Frontend** goes back. An agent that edits t3code can show its UI edits live. | — | [D] `user/custom-frontends.md`; [S] `desk/app/DesktopCustomFrontend.ts`, `desk/window/DesktopApplicationMenu.ts` | new | — (a Tailscale or LAN source is remote) |
| ST-22 | Navigation entries | A menu in General → Sidebar hides the Pull requests, Issues, and Usage links of the sidebar. Per device. | — | [S] `web/components/settings/SidebarNavigationSettings.tsx`, `pkg/client-runtime/src/navigationEntries.ts` | new | — |
| ST-23 | Environment name | The person renames a machine. Each device shows the name. CLI: `t3 environment name "Big Box"`, `--reset`. | — | [S] `con/settings.ts` (`environmentName`), `web/components/settings/RenameEnvironmentDialog.tsx`; [D] `user/cli.md` | new | remote (in part) |
| ST-24 | Desktop menu bar and app zoom | Menus: Settings (`Cmd/Ctrl+,`), Paste as Text, Reload, Developer Tools, Zoom In / Out / Actual Size, Full Screen, Check for Updates (a dialog offers Download or Restart). A tap on `Alt` shows the menu on Windows and Linux (new). The right-click menu has spelling suggestions and Copy Image. I found no tray icon. | — | [S] `desk/window/DesktopApplicationMenu.ts`, `desk/window/AltMenuTap.ts`, `desk/window/DesktopWindow.ts` | missed | — |
| ST-25 | Confirmations | Switches: ask before unpin, archive (second click), delete thread, close terminal. | — | [S] `web/components/settings/SettingsPanels.tsx` (section `confirmations`) | missed | — |
| ST-26 | Interface options | Contrast, glass opacity, chat width, HTML preview width, effort as a name or as bars, Dev / Nightly identification, word wrap, font smoothing (macOS), time format. | — | [S] `web/components/settings/AppearanceSettingsPanel.tsx`, `TypographySettings.tsx`, `SettingsPanels.tsx` | missed | — |
| ST-27 | Sidebar layout options | The person selects what each thread row shows and where, how equal repositories on different machines combine, and the project order. | — | [S] `web/components/settings/SidebarRowLayoutRow.tsx`; `con/settings.ts` (`SidebarProjectGroupingMode`, `SidebarProjectSortOrder`) | missed | — |
| ST-28 | Response streaming | A setting selects "Show finished paragraphs" (default) or "Wait for the full response". A project can override it. | not checked for each agent | [S] `con/settings.ts` (`ResponseStreamingMode`), `SettingsPanels.tsx` | missed | — |
| ST-29 | Install the `t3` command | About → "t3 command" installs the CLI and adds it to PATH (desktop). | — | [S] `web/components/settings/CliCommandSettingsRow.tsx`, `desk/ipc/methods/cliCommand.ts` | missed | — |
| ST-30 | Desktop recovery window | When the desktop app cannot start, a window offers Update, the last version that worked, and Copy details. | — | [D] `user/updating.md`. [S] file name only: `desk/backend/DesktopBackendRecovery.ts` | missed | — |
| ST-31 | Agent changes preferences | An agent reads and changes machine preferences: default workspace mode, start from remote, provider update checks, background activity profile, commit writing style (`t3_environment_preferences_update`; "live full-access or default caller thread only"). | agents with t3code MCP tools | [S] `srv/mcp/toolkits/environment/tools.ts` | missed (AU-14 does not name it) | — |
| NO-04 | In-app notifications | A toast shows when a different thread finishes, fails, or needs input or approval while the app has focus. A switch turns it off. | all | [S] `SettingsPanels.tsx` (`in-app-notifications`), `web/components/ThreadNotificationCoordinator.tsx` | missed | — |
| US-09 | Show usage consumed | A switch makes each limit bar show "% used", not "% left". | as US-04 | [S] `con/settings.ts` (`usageLimitsShowUsed`), `web/components/usage/UsageLimits.tsx`, `web/components/chat/ThreadDetailsUsage.tsx` | new | — |
| US-10 | Fallback model | A machine setting gives the model for new threads when the provider of the default model is out of usage. | not checked for each agent | [S] `web/components/settings/ProjectDefaultsSettings.tsx` (`fallback-model`) | missed | — |
| US-11 | Usage filter and retention | `usageModelFilter` (include, exclude) and `usageHistoryRetentionDays` (default 92) in `settings.json`. No UI. | as US-01 | [D] `user/usage.md`; [S] `con/settings.ts` | missed | — |

**Features of other areas that the `settings.ts` diff shows.** All are new. The IDs are proposals; the owner of the area decides.

| ID | Feature | The person sees and does | Agents | Evidence | Out of scope |
|---|---|---|---|---|---|
| CO-25 | Read aloud | **Read aloud** below a reply speaks it. A player above the composer has pause, speed, and stop, and the word that is read is highlighted. Settings → Voice selects System voices, a local model, Grok TTS, OpenRouter, or ElevenLabs. | — | [D] `user/composer.md`; [S] `con/readAloud.ts`, `web/components/chat/ReadAloudBar.tsx` | model API (cloud voices only) |
| MS-07 | Tools settings page | The person adds, edits, removes, and signs in to MCP servers. "Found in your agents" copies a server from the config of Claude, Codex, Cursor SDK, Kiro, Antigravity, or fx. The page shows only when the MCP gateway is on [S]. | as MS-01 | [D] `user/tools.md`; [S] `web/components/settings/ToolsSettingsPanel.tsx`, `settingsSearch.ts` | — |
| MS-08 | MCP gateway (Labs) | t3code signs in to HTTP MCP servers. Each agent reaches them through t3code. When it is off, only Claude and Codex use `oauth`. | all with MCP servers | [D] `user/tools.md`; [S] `con/settings.ts` (`mcpGatewayEnabled`) | — |
| TH-33 | Thread groups (Labs) | A group keeps related threads together in the sidebar, across projects and machines. Agents can read and change groups. | agents with t3code MCP tools [D] | [D] `user/thread-sidebar.md`; [S] `con/settings.ts` (`threadGroupsEnabled`) | — |
| TH-34 | Thread pop-out windows (Labs, desktop) | **Pop out into window** opens a thread in its own window. **Bring back here** returns it. | — | [D] `user/thread-sidebar.md`; [S] `web/threadPopoutStore.ts` | — |
| TC-17 | Send and go to next thread | `mod+Enter` in an idle thread sends, then opens the next thread. | all | [D] `user/keybindings.md`; [S] `con/keybindings.ts` (`composer.sendAndNextThread`) | — |

Other-area settings with no row (missed, [S] `settingsSearch.ts`): thread title instructions, snooze presets, default merge method, follow pull request templates, source control writer model, "Add project starts in", "Clone into host folders", environment icon, provider health check interval, default browser viewport and zoom.

## 2. Changed rows

| ID | Change | Evidence |
|---|---|---|
| ST intro | The route list gets `tools`. | [S] `web/routes/_chat.settings.tools.tsx` |
| ST-01 | The Tools page shows only with the MCP gateway on. Secrets shows only with secret providers on. | [S] `settingsSearch.ts` (`settingsNavGroups`) |
| ST-03 | New `when` key `isMac`. New command `composer.sendAndNextThread`. `Ctrl+Enter` now sends the first queued message. | [D] `user/keybindings.md`; [S] `pkg/shared/src/keybindings.ts` |
| ST-04 | New palette action "Show subagents". | [S] `web/components/CommandPalette.tsx` |
| ST-11 | Render math: the composer and sent prompts do not show math. | [D] `user/appearance.md` |
| ST-13 | A lock on `linkedEnvironmentsEnabled: false` also stops existing links. A policy can lock `mcpServers`. | [D] `user/managed-policy.md`; [S] `ToolsSettingsPanel.tsx` |
| ST-17 | Saved OTLP endpoints get no headers. Headers need environment variables. | [D] `user/telemetry.md` |
| ST-19 | Labs has three new switches: Thread groups, Thread pop-out windows, MCP gateway. | [S] `web/components/settings/LabsSettingsPanel.tsx` |
| NO-01 | An alert closes when a different client reads the thread. Threads outside the project filter of the sidebar are quiet. A thread in a focused pop-out window gives no alert. A click on the alert shows the pop-out. | [S] `ThreadNotificationCoordinator.tsx` (diff) |
| US-01 | The environment menu of the Usage page has a pin for each machine. | [S] `web/components/usage/UsagePage.tsx` (diff) |
| US-04 | Antigravity limits now wait for usage access. | [D] `user/usage.md` (diff) |
| CO-24 | ElevenLabs is a new transcription provider. OpenRouter has a sign-in. | [S] `con/settings.ts`; [D] `user/voice-input.md` |
| AQ-09 | The person can turn off the sign-in notice of one MCP server (`dismissedMcpSignIns`). I did not find the control. | [S] `con/settings.ts` |
| BR-01 | `preview.find` also searches a PDF. | [D] `user/keybindings.md` |

No row of ST, NO, or US lost its feature.

## 3. Rows that are wrong or that I could not confirm

- **ST-02** is wrong for keybindings. Keybindings are on the machine of the environment (`~/.t3/userdata/keybindings.json`). Appearance and Confirmations are on the device. [D] `user/keybindings.md`, `user/project-settings.md`.
- **ST-19** and the **ST intro**: there is no Beta page. `beta`, `integrations`, and `storage` are redirect files to Labs, Browser, and Maintenance, also at the old commit. Labs has one section with the title "Beta". [S] `web/routes/_chat.settings.beta.tsx`.
- **ST-15** is not complete: Maintenance also has "Provider update checks", "Continue threads after restarts" (TC-09), and "Keep awake" (AU-16). [S] `SettingsPanels.tsx`.
- **US-04**: a Codex account that connects through ChatGPT shows no limits. The view gives a link to ChatGPT. Limits need a Codex CLI subscription login. [S] `web/components/usage/UsageLimitsPooled.tsx`.
- **ST-08** confirmed. The tools are `t3_theme_read` and `t3_theme_set`. The change reaches the web app of this server and the desktop app of this machine, not remote desktop apps. [S] `srv/mcp/toolkits/theme/tools.ts`.
- **ST-10** confirmed: 11 locales. **NO-02** confirmed.
- Not confirmed again: ST-20 (speech for threads that are not open), US-08, ST-07 (I did not read the diff of `ThemeEditorPanel.tsx`).

## 4. Open items that I resolved

- "Use reset" (US-06): the label is in `pkg/shared/src/usageLimitsCopy.ts`. [S]
- Tray: `apps/desktop/src` has no `Tray`. [S]

## 5. Settings pages and sections (latest commit)

[S] `settingsSearch.ts` (groups, order) and the panel files. The order in a page is not verified for Maintenance and Projects.

- General › Notifications
- General › Sidebar
- General › Confirmations
- General › Display (usage bars, language, time format)
- Appearance › Colors & themes
- Appearance › Interface
- Appearance › Typography
- Chat › Composer
- Chat › Follow-ups
- Chat › Subagents and side chats
- Chat › Activity
- Chat › Screen reader
- Diffs & pull requests › Diffs
- Diffs & pull requests › Pull requests
- Keybindings › Navigation, Threads, Composer, Terminal, Preview & diff, Appearance, Project scripts, Other
- Voice › Input
- Voice › Transcription
- Voice › Dictionary
- Voice › Cleanup
- Voice › Read aloud (new)
- SnapShots › SnapShots
- Providers › Providers (each instance: Setup, Runtime, Environment, Models, Usage access)
- Providers › Usage providers
- Providers › Text generators
- Providers › Advanced
- Tools › MCP servers (new)
- Tools › Found in your agents (new)
- Threads › New projects
- Threads › New threads
- Threads › Snooze
- Threads › Usage limits
- Threads › Auto-settle
- Threads › Text generation
- Browser › Agent access
- Browser › Browsing
- Browser › Recordings
- Devices › Devices
- Devices › Device sources
- Scheduled tasks › one section for each environment
- Projects › Project (name, icon, pin, archive)
- Projects › New threads
- Projects › Actions
- Projects › Repositories
- Projects › Worktree layout
- Projects › Checkouts
- Projects › Danger
- Source control & issues › Repositories
- Source control & issues › Version Control (or "Server environment")
- Source control & issues › one section for each host
- Source control & issues › Issue trackers
- Source control & issues › Commits & pull requests
- Worktrees › Creation
- Worktrees › Branches
- Worktrees › Cleanup
- Environments › This app (desktop)
- Environments › Environments (list or map, linked environments)
- Environments › Load balancing
- Environments › Pull request sharing
- Sharing & access › This machine
- Sharing & access › Authorized clients
- Sharing & access › T3 Connect devices
- Secrets › Secret providers
- Maintenance › Updates
- Maintenance › Background activity
- Maintenance › Database
- Maintenance › Artifacts and logs
- Maintenance › Cleanup
- Maintenance › Diagnostics (link)
- Diagnostics (14 sections) › Resource monitor; Host & collection; Resource timeline; Live process tree; Instrumented application I/O; Live Processes; Resource History; Trace Diagnostics; Latest Failures; Most Common Failures; Slowest Spans; Span Logs; Top Span Names; OpenTelemetry export
- Labs › Beta (12 rows)
- About › App
- About › Legal (links to the Open source licenses page)
- Archive › one section for each project

## 6. Keybinding command ids (92 ids and one pattern)

[S] `con/keybindings.ts`. Only five ids are text in the inventory. The other matches are my inference. **Bold** = no row names the action.

- ST-05: `workspace.focusNext`, `workspace.focusPrevious`. TH-09: `sidebar.toggle`.
- TH-29: `navigation.back`, `navigation.forward`, `thread.previous`, `thread.next`, `thread.jump.1`–`9`.
- TE-01: `terminal.toggle`, `.split`, `.splitVertical`, `.new`, `.close`, `.previous`, `.next`.
- TH-25: `rightPanel.toggle`, `.new`, `.close`, `view.reopenClosed`, **`rightPanel.toggleMaximized`**. TH-24: `threadPanel.toggle`.
- SH-10: `thread.copyReference`, **`pullRequest.copyNumber`**.
- DI-01: `diff.toggle`. DI-06: `filePicker.toggle`. SH-03: `projectSearch.toggle`. SH-02: `chat.find`.
- BR-01: `preview.toggle`, `.refresh`, `.focusUrl`, `.zoomIn`, `.zoomOut`, `.resetZoom`, `.find`.
- ST-04: `commandPalette.toggle`. ST-06: `theme.select`, `appearance.cycle`. ST-07: `themeEditor.toggle`.
- US-01: `usage.open`, `usage.cost`, `.tokens`, `.limits`, `usage.period.day`, `.week`, `.month`, `.quarter`.
- CO-16: `composer.stash`. TC-04: `composer.sendAlternate`. TH-04: `composer.sendBackground`. CO-17: `composer.dictation`.
- **`composer.sendAndNewThread`** (in a thread: send, then open a new draft). **`composer.sendAndNextThread`** (new).
- RM-04: `composer.host`, `composer.cycleHost`. MO-03: `composer.effort`, `.increaseEffort`, `.decreaseEffort`. MO-05: `composer.mode`.
- GI-01: `composer.workspace`. GI-03: `composer.previousWorktree`. GI-02: `composer.branch`.
- TH-01: `chat.new`. TH-02: `chat.newWithoutProject`. **`chat.newLocal`** ("Chat: New Local"; I did not read its handler). GI-15: `editor.openFavorite`.
- MO-01: `modelPicker.toggle`, `.previousProvider`, `.nextProvider`, `modelPicker.jump.1`–`9`.
- TC-06: `thread.stop`. TC-05: `thread.steerQueuedMessage`, `thread.editQueuedMessage`. TH-15: `thread.settle`. TH-10: `thread.pin`. TH-12: `thread.regenerateTitle`. TH-11: `thread.undo`.
- PJ-08: `script.{id}.run`.

## 7. Coverage statement

**Read:** all files of `/tmp/inv/`. The latest `docs/user/` files appearance, keybindings, keyboard-focus, usage, telemetry, mobile-notifications, updating, diagnostics, custom-frontends, project-settings. The diffs of install, managed-policy, tools, thread-sidebar, voice-input, welcome-page, cli, and `internals/14_i18n.md`. The full diff of `con/settings.ts` and `con/keybindings.ts`. All of `settingsSearch.ts` and `desk/window/DesktopApplicationMenu.ts`. The diffs of the Labs, General, notification, and usage components. The theme and environment MCP tool definitions. The `--stat` of `apps/desktop/src`, `web/components/settings`, and `web/components/usage`.

**Not read:** `apps/mobile`. `srv/usage/UsageService.ts` (1,293 changed lines; I searched it for provider names only). `desk/updates`, `desk/preview`, most of `desk/window/DesktopWindow.ts`. The theme editor and diagnostics components. The middle of `user/managed-policy.md`. The provider capability objects: I did not check again which agent reports limits or cost. The deep link code (`desk/app/DesktopClerk.ts`, `DesktopLinuxUrlHandler.ts`): file names only.
