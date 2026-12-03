# t3code feature inventory: settings, notifications, and usage

Part of the [t3code feature inventory](./t3code-feature-inventory.md). Date: 2026-12-03. Resolves
[#1515](https://github.com/audio-dog/cogwork/issues/1515).

The index gives the terms, the evidence labels (**[S]**, **[D]**, **[I]**), and the path prefixes.

## Settings, keybindings, themes, and languages (20 features)

The t3code settings routes are (**read in source**, `web/routes/_chat.settings.*.tsx`): about,
access, appearance, archived, beta, browser, chat, connections, devices, diagnostics, diffs, general,
integrations, keybindings, labs, maintenance, open-source-licenses, projects, providers,
scheduled-tasks, secrets, snap-shot, source-control, storage, threads, voice, worktrees.

| ID | Feature | The person sees and does | Agents | t3code source | Cogwork today | Out of scope |
|---|---|---|---|---|---|---|
| ST-01 | Settings with search | Settings have sections, a search field, and a breadcrumb. | — | `user/project-settings.md`; `web/components/settings/SettingsSidebarNav.tsx` | Settings: General, Appearance, Providers, Scheduling, with no search (`rend/components/settings-sidebar.tsx`) | — |
| ST-02 | Device settings and server settings | Appearance and keybinding preferences stay on the device. Provider, thread, and worktree settings stay on the server. | — | `user/project-settings.md`; `con/settings.ts` | One machine: the Control store (`eng/control-store.ts`) and window preferences (`main/window-preferences.ts`) | — |
| ST-03 | Keybindings | A page lists each command and its shortcut. The person changes or removes a shortcut. `keybindings.json` has `when` conditions. | — | `user/keybindings.md`; `web/components/settings/KeybindingsSettings.tsx` | none. I found no shortcut code in the renderer | — |
| ST-04 | Command palette | `Cmd/Ctrl+K` searches threads, projects, actions, settings, and themes. | — | `user/thread-sidebar.md`; `web/components/CommandPalette.tsx` | none | — |
| ST-05 | Keyboard focus | `F6` moves between the sidebar, the conversation, the composer, and the panels. Arrow keys move in lists. | — | `user/keyboard-focus.md`; `con/keybindings.ts` (`workspace.focusNext`) | none | — |
| ST-06 | Themes and appearance | Built-in themes, and light, dark, or system. A theme picker opens from each page. | — | `user/appearance.md`; `web/components/settings/ThemeSettings.tsx` | System, Light, Dark (`rend/routes/settings/appearance.tsx`) | — |
| ST-07 | Custom themes | A theme editor changes the palette, imports a VS Code theme, exports JSON, and holds custom CSS and a background image. | — | `user/appearance.md`; `web/components/settings/ThemeEditorPanel.tsx` | none | — |
| ST-08 | Themes from the server | The server publishes themes. `t3 theme set` changes connected clients. An agent in Full access can restyle the app. | agents with t3code MCP tools | `user/appearance.md`; `srv/environmentTheme.ts` | none | — |
| ST-09 | Fonts **[S]** | Settings select the font for the UI, the code, and the terminal. | — | `web/components/settings/TypographySettings.tsx` | none | — |
| ST-10 | Languages **[S]** | The UI has 11 languages: de, en, es, fr, ja, ko, pl, pt-BR, ru, sv, zh. A Language setting selects one. | — | `web/i18n/locales.ts`; `internals/14_i18n.md` | none. English only | — |
| ST-11 | Display options | Render math, panel animation time, rows of the thread details card, branch controls that stay under the composer. | — | `user/appearance.md`; `web/components/settings/AppearanceSettingsPanel.tsx` | none | — |
| ST-12 | Chat options | Tool calls in chat, rich text, follow-up behaviour, send shortcut, where subagents open. | — | `user/activity-log.md`; `web/routes/_chat.settings.chat.tsx` | none | — |
| ST-13 | Managed policy | An administrator sets defaults, locks settings, limits the permission mode, and limits the providers for each person on a machine. | — | `user/managed-policy.md`; `web/components/ManagedPolicy.tsx` | none | multi-user |
| ST-14 | Updates | One Update button in the sidebar updates providers, servers, and the desktop app. A Stable or Nightly track. Release notes. | — | `user/updating.md`; `web/components/sidebar/UpdateEverythingDialog.tsx` | none found | — |
| ST-15 | Maintenance | Background activity profile (Balanced, Performance, Battery saver), reclaim database space, and retention for captures and logs. | — | `user/diagnostics.md`; `web/routes/_chat.settings.maintenance.tsx` | Partial: Scheduling limits of the daemon (`rend/routes/settings/scheduling.tsx`) | — |
| ST-16 | Diagnostics | Live server logs, trace spans, CPU and memory history, child processes with stop controls, and export to OpenTelemetry. `t3 trace summary` on the host. | — | `user/diagnostics.md`; `web/components/settings/DiagnosticsSettings.tsx` | Partial: Profiling switch (`rend/routes/settings/general.tsx`); Activity tab (`rend/components/activity-view.tsx`); `cogwork metrics` | — |
| ST-17 | Telemetry and agent feedback | Product usage events go to t3code unless the person opts out. Agent feedback (Labs) lets an agent send a bug report after the person approves a card. | — | `user/telemetry.md`; `web/components/chat/FeedbackRequestCard.tsx` | none. A local Telemetry store only (`packages/engine/GLOSSARY-performance.md`) | — |
| ST-18 | Quit and close behaviour | Quit needs a hold of 1.2 seconds or two presses. A setting changes it. | — | `user/keybindings.md`; `web/components/QuitHoldOverlay.tsx` | Close-to-hide setting (`rend/routes/settings/general.tsx`); the tray has Quit (`main/tray.ts`) | — |
| ST-19 | Labs and Beta pages | Switches for features that are not final: Workflows, guest links, linked environments, suggested prompt, and more. | — | `user/workflows.md`; `web/components/settings/LabsSettingsPanel.tsx` | none | — |
| ST-20 | Screen reader support | Settings make the app speak turn progress, and put the thread status in the window title. The app also speaks status changes of threads that are not open **[S]**. | — | `user/activity-log.md`; `web/components/BackgroundThreadAnnouncer.tsx` | none | — |

## Notifications (3 features)

| ID | Feature | The person sees and does | Agents | t3code source | Cogwork today | Out of scope |
|---|---|---|---|---|---|---|
| NO-01 | System notifications **[S]** | The desktop or the browser shows a system alert when a thread finishes, fails, or needs input or approval. A setting selects alerts, sound only, or off. | all | `web/components/settings/NotificationSettings.tsx`; `web/components/ThreadNotificationCoordinator.tsx` | OS notification "Cogwork needs you" for a Park (`rend/features/desktop-notifications.tsx`; `main/desktop-notifications.ts`) | — |
| NO-02 | Dock badge **[S]** | The app icon shows the count of notifications that the person did not read. | all | `desk/ipc/methods/notificationBadge.ts`; `web/components/ThreadNotificationCoordinator.tsx` | none. A Notification record stays on the Board until dismissed (`rend/components/attention-board-notification.tsx`) | — |
| NO-03 | Mobile push and live activities | The phone gets push alerts, iOS Live Activities, Android Live Updates, and widgets. | all | `user/mobile-notifications.md`; `con/relay.ts` | none | mobile, remote |

## Usage, limits, and cost (8 features)

Cogwork has one thing that t3code does not: a daily budget (a count of Runs for each day) and
concurrency limits that the daemon enforces (`rend/components/scheduler-gauges.tsx`,
`rend/routes/settings/scheduling.tsx`). The budget does not count tokens or cost.

| ID | Feature | The person sees and does | Agents | t3code source | Cogwork today | Out of scope |
|---|---|---|---|---|---|---|
| US-01 | Usage page | A page shows tokens, cache hit rate, and API-equivalent cost for each provider and model, for 24 hours to 90 days. Shortcuts change the view. | Codex, Claude Code, Cursor SDK, OpenCode, Antigravity, Pi, Muse Code | `user/usage.md`; `web/components/usage/UsagePage.tsx` | Partial: total tokens of one Run on the Item tab (`rend/components/item-tab.tsx`) | — |
| US-02 | Usage access | t3code reads the local history of an agent only after the person allows it for that agent. | as US-01 | `user/usage.md`; `web/components/usage/UsageAccessDialog.tsx` | none | — |
| US-03 | Model prices | The person sets a price for a model, or maps one model id to another. | — | `user/usage.md`; `web/components/usage/UsagePriceOverrides.tsx` | none | — |
| US-04 | Subscription limits | A Limits view shows the quota windows of each account, pooled across machines. | Codex, Claude, Cursor SDK (monthly), OpenCode, Antigravity, Muse Code. Not pure API keys | `user/usage.md`; `web/components/usage/UsageLimitsPooled.tsx` | none | — |
| US-05 | Limits in the chat | `/usage-limits` shows the limits of the current model with no agent run. A row in the thread details shows them also. | as US-04 | `user/usage.md`; `web/components/chat/useUsageLimitsPanel.ts` | none | — |
| US-06 | Reset credits | The person uses a banked reset credit from the Limits view. | Codex, Claude | `user/usage.md`; `srv/provider/resetCreditCoordinator.ts` | none | — |
| US-07 | External quota sources | Settings add a CLIProxyAPI hub or an HTTP endpoint that reports quota windows. | — | `user/usage.md`; `web/components/settings/AddUsageLimitSourceDialog.tsx` | none | — |
| US-08 | Limit stop message | When a turn stops at a limit, the thread names the window and the reset time. | Claude, Codex | `user/providers-codex.md`; `web/components/chat/ThreadErrorBanner.tsx` | Partial: the engine holds a rate-limited scope for a Cooldown window (`eng/cooldown.ts`) | — |
