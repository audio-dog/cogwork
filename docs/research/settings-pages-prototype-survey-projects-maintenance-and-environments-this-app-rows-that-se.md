## Maintenance and "Environments › This app": rows that serve an In feature

Read in `S/SettingsPanels.tsx:2387-2526`, `S/BackgroundActivitySettings.tsx`, `S/StorageSettings.tsx:437-594` and `:894-988`, `S/ConnectionsSettings.tsx:1851-1855`, `S/LocalEnvironmentSetting.tsx`.

Serve an In feature:

- **Maintenance › Updates › "Provider update checks"** (`enableProviderUpdateChecks`, default on). Text: "Check installed provider CLIs for newer available versions and fetch model catalog updates. When off, new models may not appear." Serves ST-14a, PS-07 and PS-14. The update button itself is on the Providers page, not here.
- **Maintenance › Updates › "Continue threads after restarts"** (`continueThreadsAfterServerUpdate`, default on, a Project can override it). Text: "Automatically resume interrupted threads after an update, crash, or machine restart on the selected environments." Serves TC-09.
- **Maintenance › Background activity › "Keep awake while agents work"** (`keepAwakeWhileAgentsWork`, default on). Text: "Stop the computer from going to sleep while agents are working, and let it sleep once they finish. Closing a laptop lid still puts it to sleep." Serves AU-16.
- **Maintenance › Background activity › "Background activity" › the dialog "Background Activity" › "Git fetch interval"** (default 30 seconds, `K/settings.ts:1165`). Text: "Refresh remote branch status in the background." Serves GI-25. The row "Background activity" itself (select "Balanced", "Performance", "Battery saver", "Advanced") has no feature row.
- **Maintenance › Cleanup › "Delete now" and "Last run"** (section id `storage-cleanup`). They run and report the worktree cleanup rules. They serve GI-09.

Serve no In feature:

- Maintenance › Background activity › the dialog rows "Provider health interval", "Host power monitor", "Idle host monitor", and the four pause switches: no feature row.
- Maintenance › Artifacts and logs › "Delete old browser artifacts": built-in browser, Later.
- Maintenance › Artifacts and logs › "Delete old rotated logs": ST-15, Later.
- Maintenance › Diagnostics › "Diagnostics" (button "View diagnostics"): ST-16, Later.
- Environments › This app › "Local environment" (the only row of the section, desktop only): RM-10, Out (map). It turns the local server off so that the app is a remote only.

"Install the CLI command" (ST-29) is not on Maintenance. It is the row "t3 command" on the About page.

---

