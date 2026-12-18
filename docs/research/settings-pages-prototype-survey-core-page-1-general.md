## Page 1: General

Route: `apps/web/src/routes/_chat.settings.general.tsx`. Panel: `GeneralSettingsPanel` (`SP:871`). The page has no title of its own in the panel. The navigation label is "General" (`settingsSearch.ts:107`).

### Section 1.1: Notifications

| Row title (exact t3code words) | Description (exact words) | Control (kind; options with their labels; default) | t3code setting key | Project can override (yes/no) | Feature ID | Answer (In/Later/Never/Out) | Proposal (Add/Defer/Reject) | Source (file:line) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Thread notifications | "System alerts when a thread finishes, fails, or needs input or approval. Applies to this device while T3 Code is open." | Select. "Off", "Notifications only", "Sound only", "Notifications with sound" (`apps/web/src/threadNotifications.ts:9-14`). Default: Off (`con:434`). | `notificationMode` | no | NO-01 | In | Add | `NotificationSettings.tsx:26` |
| In-app notifications | "Show a toast when another thread finishes, fails, or needs input or approval while this app has focus." | Switch. Default: off (`con:437`). | `inAppNotificationsEnabled` | no | NO-04 | In | Add | `SP:888` |

- Section title: "Notifications" (`SP:886`). No section description. No header action.
- The description of "Thread notifications" changes to an error text when the system permission fails (`NotificationSettings.tsx:47-67`). The three texts:
  - "Notifications need a supported browser over HTTPS, or the desktop app. Sound only is still available."
  - "Notifications are unavailable in this browser. Sound only is still available."
  - "Allow notifications in your browser or system settings, then choose this option again. Sound only is still available."
- The select is disabled while the app asks for the permission (`NotificationSettings.tsx:35`).
- The two rows have no reset button (no `resetAction` in source).

### Section 1.2: Sidebar

| Row title (exact t3code words) | Description (exact words) | Control (kind; options with their labels; default) | t3code setting key | Project can override (yes/no) | Feature ID | Answer (In/Later/Never/Out) | Proposal (Add/Defer/Reject) | Source (file:line) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Navigation entries | "Choose which links appear in the sidebar. Settings always stays visible. Saved on this device." | Menu button with check items. Button text template: "`{visibleCount}` of `{total}` on". Items: "Pull requests", "Issues", "Usage" (`packages/client-runtime/src/navigationEntries.ts:3-9`). Default: all on. | Not in `con`. The hook `useHiddenNavigationEntries` holds it. | no | TH-41 | Later | Defer | `SidebarNavigationSettings.tsx:30` |
| Project grouping | "Combine matching repositories across environments." | Switch. On = mode `repository` or `repository_path`. Off = mode `separate`. Default: on (`repository`, `con:106`). | `sidebarProjectGroupingMode` | no | PJ-15 | Out (map) | Reject | `SP:908` |
| Project order | "Order of projects in the sidebar project picker and command palette." | Select. "Last user message", "Created at", "Manual" (`SP:157-161`). Default: Last user message (`con:94`). | `sidebarProjectSortOrder` | no | PJ-16 | In | Add | `SP:943` |
| Working section | "Fold working and monitoring threads into a Working section. They return to the top of the inbox when they need you. The boring sidebar in Labs has no Working section." | Switch. Default: on (`con:598`). | `sidebarWorkingShelfEnabled` | no | TH-13 | In | Add | `SP:983` |

- Section title: "Sidebar" (`SP:906`). No section description. No header action.
- "Navigation entries" has the flag `devicePreference`. In the scope of one Project its control is inert, with the tooltip "Saved on this device. Select All projects to change it." (`settingsLayout.tsx:394`, `settingsLayout.tsx:507`).
- Reset label of "Navigation entries": "Show all navigation entries" (`SidebarNavigationSettings.tsx:42`).
- When the person turns "Project grouping" off, the app keeps the last mode in local storage. When the person turns it on again, the app uses that mode (`SP:927-937`, `SettingsPanels.logic.ts:32-40`).
- The last sentence of "Working section" names the Labs sidebar. That feature is TH-14, Later. The Cogwork text must not have that sentence.

### Section 1.3: Confirmations

| Row title (exact t3code words) | Description (exact words) | Control (kind; options with their labels; default) | t3code setting key | Project can override (yes/no) | Feature ID | Answer (In/Later/Never/Out) | Proposal (Add/Defer/Reject) | Source (file:line) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Unpin confirmation | "Ask before unpinning a thread from the pinned section." | Switch. Default: off (`con:506`). | `confirmThreadUnpin` | no | TH-44 | In | Add | `SP:1017` |
| Archive confirmation | "Require a second click on the inline archive action before a thread is archived." | Switch. Default: off (`con:503`). | `confirmThreadArchive` | no | TH-44 | In | Add | `SP:1042` |
| Delete confirmation | "Ask before deleting a thread and its chat history." | Switch. Default: on (`con:505`). | `confirmThreadDelete` | no | TH-44 | In | Add | `SP:1069` |
| Terminal close confirmation | "Ask before closing terminals and stopping their running processes." | Switch. Default: on (`con:504`). | `confirmTerminalClose` | no | TE-09 | In | Add | `SP:1094` |
| Quit shortcut | "Hold mode also quits on two quick presses." | Select. "Direct", "Hold", "Double press" (`SP:175-179`). Default: Hold (`con:299`). | `confirmQuit` | no | ST-18 | Later | Defer | `SP:1120` |

- Section title: "Confirmations" (`SP:1016`). No section description. No header action.
- "Quit shortcut" shows only in the desktop app (`isElectron`, `SP:1119`).

### Section 1.4: Display

| Row title (exact t3code words) | Description (exact words) | Control (kind; options with their labels; default) | t3code setting key | Project can override (yes/no) | Feature ID | Answer (In/Later/Never/Out) | Proposal (Add/Defer/Reject) | Source (file:line) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Show usage consumed | "Fill usage limit bars from 0% to 100% used instead of draining the remaining allowance." | Switch. Default: off (`con:445`). | `usageLimitsShowUsed` | no | US-09 | In | Add | `SP:1165` |
| Language | "System default follows your browser or OS language." | Select. "System default", then one item for each locale, with its name in that language (`nativeLanguageName`). Locales: en, de, es, fr, ja, ko, pl, pt-BR, ru, sv, zh (`apps/web/gt.config.json`). Default: `en` (`con:636`). | `language` | no | ST-10 | Later | Defer | `SP:1195` |
| Time format | "System default follows your browser or OS clock preference." | Select. "System default", "12-hour", "24-hour" (`SP:164-168`). Default: System default (`con:86`). | `timestampFormat` | no | TL-12 | In | Add | `SP:1239` |

- Section title: "Display" (`SP:1164`). No section description. No header action.
