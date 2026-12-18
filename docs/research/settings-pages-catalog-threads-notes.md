# Settings pages catalog: Threads, the notes

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

The item rows of the page are in `settings-pages-catalog-threads.md`, `settings-pages-catalog-threads-snooze.md` and `settings-pages-catalog-threads-auto-settle-text-generation.md`. The notes for the model picker are in `settings-pages-catalog-model-picker.md`. More rows of each list, from the audit (SP-TH-128 and up), are in `settings-pages-catalog-threads-audit-additions.md`.

`S/` = `.repos/t3code/apps/web/src/components/settings/`. `K/` = `.repos/t3code/packages/contracts/src/`.

## The build must also make (not in the prototype)

| ID | What | Why it is not in the prototype | Source |
| --- | --- | --- | --- |
| SP-TH-78 | The effect of each setting of the page. The prototype keeps each value in memory and no part of the app reads it. See SP-TH-79 to SP-TH-90. | A prototype of the pages only. | ADR 0062 |
| SP-TH-79 | "Add project starts in": the Add Project browser opens in this folder, or in `~/` when the value is empty. The build decides what occurs for a folder that does not exist. | No Add Project browser in the prototype. | `S/SettingsPanels.tsx:2017-2047` |
| SP-TH-80 | "Clone into host folders": a clone goes to `<base>/github.com/owner/repo`. | No clone in the prototype. | `S/SettingsPanels.tsx:2048-2071` |
| SP-TH-81 | "Model" with "Automatic": the rule that selects the model. The model, its effort, "Permissions" and "Workspace" are the first values of the composer of a new thread, for the machine and for the Project of the thread. | No link to the composer. | `S/ProjectDefaultsSettings.tsx`, `BranchToolbar.logic.ts:123-125` |
| SP-TH-82 | "Permissions": the `settings` Tool of the agent cannot change this setting (ST-31, SET-21). The Setting definition has the mark. The row shows nothing for it. | No Tool in the prototype. | ADR 0062, "The Tool for the agent" |
| SP-TH-83 | "Permissions": what a new thread gets when its Harness does not have the default mode. The composer prototype keeps the mode in the list, disabled with a cause ("Cursor doesn't support approvals yet."), and the thread runs in "Full access". | The Settings select has no Harness. | `layout-prototype-composer-model.tsx:123-136` |
| SP-TH-84 | "Fallback model": a new thread uses it when the account of the default model is out of usage. The model is usable only when its Harness account is on for the Project, is ready, and has usage (HA-22). A model that is not usable is refused with the toast "Fallback model not saved" and the cause. | No Harness accounts behind the picker. | `S/ProjectDefaultsSettings.tsx:303-311` |
| SP-TH-85 | "Runs use the fallback model": a Run starts on the fallback model. The Workflow field `fallback: on \| off` has priority over the setting (HA-29). The build decides what the row shows when no fallback model is set. | No Runs in the prototype. | HA-29 |
| SP-TH-86 | "Resume after usage limits" and "Snooze until limits reset": the behaviour at a limit, the cancel of auto-resume in a thread, and what a Run does when it stops at a limit in the middle (HA-28). | No threads in the prototype. | `S/SettingsPanels.tsx:2083-2114` |
| SP-TH-87 | "Continue threads after restarts": the daemon continues interrupted threads after an update, a crash or a restart. | No daemon link. | `S/SettingsPanels.tsx:2387-2526` |
| SP-TH-88 | The three auto-settle settings: settle on merge, settle after N days with no activity, keep threads with a pull request. A closed pull request always settles. New activity un-settles a thread. | No threads in the prototype. | `S/SettingsPanels.tsx:2119-2214` |
| SP-TH-89 | "Text generation model", its effort and "Thread title instructions": used for thread titles and other generated text. "Source control & issues" has its own model. | No generation. | `S/SettingsPanels.tsx:2219-2324` |
| SP-TH-90 | "Response streaming": the chat timeline shows text by paragraph, or at the end of the turn. | No link to the chat. | `S/SettingsPanels.tsx:2329-2380` |
| SP-TH-91 | The status line of a model row for each Harness state, not only the fixture: "{Harness} is turned off.", "{Harness} is unavailable." It applies to "Model", "Fallback model" and "Text generation model". | One fixed line for one fixture value (SP-TH-15). | `S/ProjectDefaultsSettings.logic.ts:59-62` |
| SP-TH-92 | Empty states of the model rows when no Harness is available: "No providers available" ("Model", "Fallback model") and "No text generation providers available." ("Text generation model"). | No fixture with no Harness. | `S/ProjectDefaultsSettings.tsx:139-221`, `S/SettingsPanels.tsx:2219-2324` |
| SP-TH-93 | Error toasts when a save fails: "Default model not saved", "Fallback model not saved", "Text generation model not saved", each with the cause. And one error for each other row whose write to the Settings file fails (SP-FR-214, SP-FR-215). | The prototype saves in memory and cannot fail. | `S/ProjectDefaultsSettings.tsx`, `S/SettingsPanels.tsx` |
| SP-TH-94 | The snooze options are stored as one setting for the machine (t3code: `snoozePresets`), with a default of five options. The reset button compares with the default. | The list is the state of the page (SP-TH-38). | `K/settings.ts:148-154` |
| SP-TH-95 | The limits of the snooze list are a part of the schema of the setting: 8 options at most, a duration from 1 minute to 30 days, a time of the form HH:MM, a day from the fixed list. A file with a bad list gets a problem at the row. | The limits are only in the controls. | `K/settings.ts:119` |
| SP-TH-96 | The previews of the snooze editor ("Passed for today", "This morning", "Menu now: …") follow the clock while the page is open. | The prototype reads the clock one time, when the page opens. | `S/SnoozePresetsSettings.tsx:150-248` |
| SP-TH-97 | The weekday names and the form of the time in the snooze editor come from the locale, and from the time format setting of the General page if it applies. | English names in the code. | `S/SnoozePresetsSettings.tsx:250-511` |
| SP-TH-98 | A number field component in `@cogwork/ui` for "Amount" (an input with decrease and increase) and for "Days of inactivity before auto-settle". | `@cogwork/ui` has none. The prototype uses an input and two icon buttons. | `S/SnoozePresetsSettings.tsx`, `S/SettingsPanels.tsx:820-868` |
| SP-TH-99 | The snooze menus of the sidebar and of a thread read this list, drop an option that passed and an option of the same minute, and always add their own last items. The text for an empty list (SP-TH-53) must agree with the items that the menus really add. | The menus are a part of the chat. | `S/SnoozePresetsSettings.logic.ts` |
| SP-TH-100 | A number input that gets a value out of range, or a text that is not a number, shows the stored value again after the save (SP-FR-226). | In the prototype the input can keep the typed text when the limited value is the same as the stored value. | Cogwork |
| SP-TH-101 | A reset for the three effort settings (see SP-MP-36). | The reset of a model row removes the model key only. | Cogwork |
| SP-TH-102 | The Project file can hold only the keys that a decision permits. PF-05: the first build has the fields of `t3.json`, so of this page only "Workspace" (`threads.workspace`). PF-04 refuses a key that selects a model or a Harness, causes spending, or gives an agent more permission: the model keys, the effort keys and "Permissions". The prototype code accepts each key that a Project can override, but not "Permissions". The build must set the Scopes in each Setting definition: each other key of this page in a Project file gets the problem of SP-FR-134. | The prototype has one rule for all keys. | ADR 0062, "One table of Setting definitions" |
| SP-TH-103 | A loading state for the page while the settings and the Harness accounts load (SP-FR-216). | The prototype has all values at once. | — |

## Different from t3code, on purpose

| ID | What | Reason |
| --- | --- | --- |
| SP-TH-104 | "Continue threads after restarts" is on the Threads page, in a new section "Restarts". In t3code it is on the Maintenance page. | Cogwork has no Maintenance page. A Project can override the row, and its neighbours in "Usage limits" are for the machine only. |
| SP-TH-105 | The description of "Continue threads after restarts" does not end with "on the selected environments". | Cogwork has one machine. |
| SP-TH-106 | "Fallback model" is in "Usage limits", as the first row. In t3code it is in "New threads". | The maintainer: the settings for usage limits are together. |
| SP-TH-107 | A row for the machine only stays visible and is read-only when a Project is selected, with a tooltip (SP-TH-3). t3code hides "Fallback model" in that case. The section "Snooze" still hides, as in t3code. | "Runs use the fallback model" is a Project setting and needs the fallback row as context. |
| SP-TH-108 | "Runs use the fallback model" is a new row. | HA-29. t3code has no Runs. |
| SP-TH-109 | A row shows no mark for the source of its value. A value of the Project file looks the same as a default. | SP-D1 (SP-FR-201, SP-FR-241) |
| SP-TH-110 | The model rows use the model picker of the Cogwork chat composer, and the effort is a setting of its own. | SP-D6 |
| SP-TH-111 | The model picker has no item for "Automatic" or "None". The reset button of the row gives that value. | The picker lists real models only. |
| SP-TH-112 | "Workspace" has a reset button when a Project is selected. t3code has none there. | Each row of the frame has a reset button. |
| SP-TH-113 | The text "t3.json" in "Workspace" is "Project file". | The Cogwork name. |
| SP-TH-114 | "Text generation model" does not have the sentence "Text generators from Providers also appear here." | MO-11b is Out. |
| SP-TH-115 | The section "Auto-settle" always shows, and "Keep threads with a PR" has no server condition. | Cogwork has one machine and one daemon. |
| SP-TH-116 | "Auto-settle inactive threads" and "Days of inactivity before auto-settle" are two rows on one key, and the days row has no reset button of its own. | One key holds "off" or the number of days. |
| SP-TH-117 | No row shows "Mixed". | Cogwork has one machine. |

## Left out

| Row of t3code | Answer (Defer / Reject) | Reason or feature ID |
| --- | --- | --- |
| Model rows: the options of a model other than effort | Defer | MO-07 |
| Model rows: status line "This provider is not available on this environment." | Reject | Remote is out of scope. |
| "Text generation model": empty state "Connect an environment to choose its text generation model." | Reject | Remote is out of scope. |
| "Text generation model": the sentence "Text generators from Providers also appear here.", and the section "Text generators" of the Providers page | Reject | MO-11b |
| The "Mixed" state of each row | Reject | Cogwork has one machine. |
| "Keep threads with a PR": the condition on a server capability (`threadAutoSettlementScope`) | Reject | One daemon. |
| "Auto-settle": the condition "an environment is connected" | Reject | Remote is out of scope. |
| The Maintenance page (the home of "Continue threads after restarts" in t3code) | Defer | ST-15 is Later. Its rows that serve an In feature are on other pages: "Provider update checks" (Harnesses), "Keep awake while agents work" and "Git fetch interval" (General, Source control & issues), "Delete now" and "Last run" (Worktrees). |
| Maintenance › Background activity: the select "Background activity" ("Balanced", "Performance", "Battery saver", "Advanced") and the dialog rows "Provider health interval", "Host power monitor", "Idle host monitor", and the four pause switches | Reject | No feature row. |
| Maintenance › Diagnostics: "Diagnostics" with the button "View diagnostics" | Defer | ST-16 is Later. |
| Environments › This app: "Local environment" | Reject | RM-10 is Out. |
| The Secrets page ("Secret providers", "Add provider", the 1Password dialog, the remove confirmation) | Defer | SE-02, SE-03 and SE-06 are Later (SP-FR-37). |

## Accepted with the prototype

| ID | Question | Answer (what the prototype does) |
| --- | --- | --- |
| SP-Q200 | Where is "Continue threads after restarts", and what is the title of its section? | A section "Restarts" between "Usage limits" and "Auto-settle". |
| SP-Q201 | What are the title and the text of the HA-29 switch? | "Runs use the fallback model" / "Start a Run on the fallback model when the model of the Run is out of usage." |
| SP-Q202 | Does "Fallback model" show or hide when a Project is selected? | It shows, read-only, with the tooltip "Saved on this machine. Select All projects to change it." (the words of SP-D15) |
| SP-Q203 | Is the order in "Usage limits" correct? | Fallback model, Runs use the fallback model, Resume after usage limits, Snooze until limits reset. |
| SP-Q204 | Does the word "provider" in two texts become "Harness" or "Harness account"? | The t3code words stay: "Supported providers approve routine actions; others still ask." and "…when the default model's provider is out of usage." |
| SP-Q205 | What are the labels of the four Permission modes? | The four t3code labels, each with its icon and description (SP-D7): "Supervised", "Auto-accept edits", "Auto", "Full access". #1689 decides how the modes work. |
| SP-Q206 | ST-31 says the agent cannot change "Permissions". Does the row show this? | Nothing shows on the row. |
| SP-Q207 | Is effort a part of the model value, or its own setting? | SP-D6: its own setting, shown as a button with a menu. |
| SP-Q208 | Does "Workspace" have a reset button at the Project level? | Yes. |
| SP-TH-118 | Which keys of this page can the Project file hold, other than "Workspace"? | Settled by PF-04 and PF-05: none in the first build. Only `threads.workspace` (SP-TH-102). |
| SP-D15 | Which words does the page use for the two levels? | The t3code words: "Applying settings for", "All projects", "Reset to default", "Reset to inherited value", "Saved on this machine. Select All projects to change it." |
| SP-D16 | How does the page show a problem of a Settings file? | A banner at the top of the page and warning text at the row (SP-TH-5). |
| SP-Q209 | Which text shows for an empty snooze list? | "Menus offer only Custom…". The "Menu now" line of a list with options always ends with "Indefinitely". The two texts do not agree: see SP-TH-99. |

## Answered: the questions that were open

Each question of this table has an answer in [the answers to the open questions](./settings-pages-catalog-open-questions-answers.md) ([part 2](./settings-pages-catalog-open-questions-answers-2.md)). That answer has priority over the last column of the row.

No question of this page is open. SP-TH-118 is settled (see "Accepted with the prototype").
