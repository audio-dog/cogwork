# Settings pages catalog: General, notes

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

The item rows SP-GE-1 to SP-GE-34 are in `settings-pages-catalog-general.md`. That file explains the short forms `SP` and `P:`. The rows SP-GE-55 to SP-GE-60 come from the audit of 2026-12-18. This part has no row for a rejected variant (word sets B and C, problem displays B and C).

## The build must also make (not in the prototype)

| ID | What | Why it is not in the prototype | Source |
| --- | --- | --- | --- |
| SP-GE-35 | The real effect of each setting. `notifications.threads`: system notifications and sound for a thread that finishes, fails, or needs input or approval. `notifications.inApp`: a toast for a different thread while the app has focus. `sidebar.projectOrder`: the order in the Project picker of the sidebar and in the command palette. `sidebar.workingSection`: the Working section of the sidebar. The four confirmation settings: the confirmation before unpin, archive (second click), delete, and terminal close. `display.usageLimitsShowUsed`: the direction of the usage bars. `display.timestampFormat`: each time that the app shows. | The prototype changes only its file model. | The t3code key of each row is in `settings-pages-prototype-survey-core-page-1-general.md` |
| SP-GE-36 | The permission flow of "Thread notifications". When the person selects "Notifications only" or "Notifications with sound", the app asks the system for the permission. The select is disabled while the app asks. | An action with an effect outside the app changes only local state in the prototype. | `settings/NotificationSettings.tsx:35` |
| SP-GE-37 | Error text of "Thread notifications", in place of the description, when the permission fails. t3code has three texts: "Notifications need a supported browser over HTTPS, or the desktop app. Sound only is still available.", "Notifications are unavailable in this browser. Sound only is still available.", "Allow notifications in your browser or system settings, then choose this option again. Sound only is still available." Cogwork is a desktop app: the build needs the third text without "browser or", and must decide if the first two can occur. | Same as SP-GE-36. | `settings/NotificationSettings.tsx:47-67` |
| SP-GE-38 | "Manual" in "Project order" needs a way to move a Project by hand in the sidebar. That control is not in Settings. | Not a part of the Settings pages. | `SP:943` |
| SP-GE-39 | "Keep awake while agents work": hold the computer awake while a Run works. Decide what it does on a system that cannot do this (hide the row, or disable it with a reason). | Shown only. | `SP:2470` |
| SP-GE-40 | "Open": open `settings.jsonc` in the editor (SP-FR-211). When the file does not exist, Cogwork makes it and then opens it (SP-FR-213). Show an error when the open fails (SP-FR-212). | Shown only. | Cogwork |
| SP-GE-41 | The full path of the Settings file. The prototype shows only "settings.jsonc". The build must show the real path (in the Data folder), and cut a long path in the middle or wrap it. | The fixture has short paths. | Cogwork |
| SP-GE-42 | An error state for a write to `settings.jsonc` that fails (a toast or a line on the row), and the return of the control to the stored value. The frame row is SP-FR-214. | The prototype model cannot fail. | Cogwork |
| SP-GE-43 | A change to `settings.jsonc` on disk shows in the open page with no reload. The frame row is SP-FR-207. | The prototype has no file. | ADR 0062 |
| SP-GE-44 | "Restore machine defaults": a confirmation before the reset (SP-FR-217), and the scope of the reset (SP-FR-218). The prototype removes the keys of General at once and shows no undo and no toast. The button is on General only (SP-Q12). | The builder did not make a dialog. | `settings/settingsLayout.tsx` |
| SP-GE-55 | "Time format": the option "System default" must read the 12-hour or 24-hour preference of the operating system. The description says "your browser or OS clock preference": Cogwork is a desktop app, so decide if the words "browser or" stay. | The prototype copies the t3code words and reads nothing. | `SP:1239` |
| SP-GE-56 | The sound of "Sound only" and "Notifications with sound": the sound file, and when it plays (a thread finishes, fails, needs input, needs approval). | The prototype plays no sound. | `apps/web/src/threadNotifications.ts` |
| SP-GE-57 | "In-app notifications" needs a toast part. `@cogwork/ui` has none: SP-FR-215. The toast shows only for a thread that is not the open thread, and only while the app has focus. | The prototype has no toast. | `SP:888` |
| SP-GE-58 | The loading state of the page before the daemon gave the values the first time (SP-FR-216). It applies to General, Appearance, Chat, and Diffs & pull requests. | The values are in memory from the start. | Cogwork |
| SP-GE-59 | "Thread notifications": what the row shows when the system permission was allowed before and the person later takes it away in the system settings while the value is "Notifications only" or "Notifications with sound". | No fixture. t3code checks the permission only when the person selects the option. | `settings/NotificationSettings.tsx:35-67` |
| SP-GE-60 | "Keep awake while agents work" and "Thread notifications" say "while Cogwork is open" or act only while the app runs. The spec must say what happens while the window is closed and the daemon still runs a Run. | The prototype has no daemon. See SP-Q107. | Cogwork |
| SP-GE-45 | The reset button rule for a value in the file that is equal to the default. The prototype shows the button (the file holds the key). t3code shows it only when the value is not the default. Accepted as the prototype does: SP-Q15, SP-FR-110, SP-FR-248. The build must keep this rule and must not copy t3code here. | Rule of the prototype frame. | `settings/settingsLayout.tsx:652` |

## Different from t3code, on purpose

| ID | What | Reason |
| --- | --- | --- |
| SP-GE-46 | "Keep awake while agents work" is on General, in a new section "Background activity". | t3code has it on its Maintenance page. Cogwork has no Maintenance page. SP-Q102. |
| SP-GE-47 | The section "Files" and the row "Settings file" are new. | SP-D4. t3code has no row to copy. |
| SP-GE-48 | "Working section" does not have the sentence "The boring sidebar in Labs has no Working section." | The Labs sidebar is TH-14, Later. |
| SP-GE-49 | "Thread notifications" says "Cogwork", not "T3 Code". | Word rule. |
| SP-GE-50 | The two notification rows have a reset button. | The frame gives each row a reset button. t3code has none on these two rows. |
| SP-GE-51 | The reset button shows when the file holds the key. | Frame rule, ADR 0062. t3code: when the value is not the default. See SP-GE-45. |
| SP-GE-52 | No source mark on a row. | SP-D1. |
| SP-GE-53 | No line "Applying settings for" on this page. | t3code shows it on each page. In Cogwork, only a page with a setting that a Project can override shows it (and Keybindings, SP-D2). |
| SP-GE-54 | The page starts with its title as a heading, in the main view of the window. | SP-D8. t3code shows no page title in the panel. |

## Left out

| Row of t3code | Answer (Defer / Reject) | Reason or feature ID |
| --- | --- | --- |
| General › Sidebar › Navigation entries (menu "{n} of {total} on": "Pull requests", "Issues", "Usage") | Defer | TH-41, Later |
| General › Sidebar › Project grouping | Reject | PJ-15, Out |
| General › Confirmations › Quit shortcut ("Direct", "Hold", "Double press") | Defer | ST-18, Later |
| General › Display › Language | Defer | ST-10, Later |
| Maintenance › Background activity: the profile and the intervals ("Background activity profile", "Git fetch interval in seconds", and the others) | Defer | Not in the prototype and not in the In list of this page. Only "Keep awake while agents work" came over. |

## Accepted with the prototype

| ID | Question | Answer (what the prototype does) |
| --- | --- | --- |
| SP-Q102 | Where does "Keep awake while agents work" go? | On General, in the section "Background activity", before "Files". |
| SP-D4 | Is the place of "Open settings file" accepted? (Review 1: "The maintainer did not accept this place yet.") | Yes. The last section of General, "Files", has the row "Settings file" with the button "Open". |
| SP-Q10, SP-Q11 | Questions about the source mark. | Gone: SP-D1. |
| SP-D15 (SP-Q1) | Which words does Settings use? | Set A, the t3code words. On this page: tooltip "Reset to default", aria label "Reset {row title} to default", button "Restore machine defaults", row title "Settings file". |
| SP-D16 (SP-Q2) | How does Settings show a problem of a Settings file? | Display A: a banner at the top of the page (SP-FR-144) and warning text at the row (SP-FR-146). |
| SP-Q4 | Does this page hide the Project picker? | Yes. The page always shows the machine level (SP-FR-69). |
| SP-Q12 | Is "Restore machine defaults" on General in the product? | Yes, in the header of General (SP-FR-66). |
| SP-Q15 | When does the reset of a row show? | When the file holds the key, also with the default value (SP-FR-110). |
| File extension | `.json` or `.jsonc`? | `.jsonc` (the maintainer, 2026-12-17, #1738). The row shows "settings.jsonc". |

## Answered: the questions that were open

Each question of this table has an answer in [the answers to the open questions](./settings-pages-catalog-open-questions-answers.md) ([part 2](./settings-pages-catalog-open-questions-answers-2.md)). That answer has priority over the last column of the row.

| ID | Question | What the prototype shows |
| --- | --- | --- |
| SP-Q107 | Is "Keep awake while agents work" a setting that the engine reads, or a thing of the app window? | Only a machine setting with a switch. The prototype does not show which process reads it. |
