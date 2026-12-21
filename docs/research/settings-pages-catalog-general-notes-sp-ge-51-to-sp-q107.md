# Settings pages catalog: General, notes: part 2 of 2

Part of [Settings pages catalog: General, notes](./settings-pages-catalog-general-notes.md).

## Different from t3code, on purpose

| ID       | What                                                                         | Reason                                                                                                                              |
| -------- | ---------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| SP-GE-51 | The reset button shows when the file holds the key.                          | Frame rule, ADR 0062. t3code: when the value is not the default. See SP-GE-45.                                                      |
| SP-GE-52 | No source mark on a row.                                                     | SP-D1.                                                                                                                              |
| SP-GE-53 | No line "Applying settings for" on this page.                                | t3code shows it on each page. In Cogwork, only a page with a setting that a Project can override shows it (and Keybindings, SP-D2). |
| SP-GE-54 | The page starts with its title as a heading, in the main view of the window. | SP-D8. t3code shows no page title in the panel.                                                                                     |

## Left out

| Row of t3code                                                                                                                                     | Answer (Defer / Reject) | Reason or feature ID                                                                                     |
| ------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------- | -------------------------------------------------------------------------------------------------------- |
| General › Sidebar › Navigation entries (menu "{n} of {total} on": "Pull requests", "Issues", "Usage")                                             | Defer                   | TH-41, Later                                                                                             |
| General › Sidebar › Project grouping                                                                                                              | Reject                  | PJ-15, Out                                                                                               |
| General › Confirmations › Quit shortcut ("Direct", "Hold", "Double press")                                                                        | Defer                   | ST-18, Later                                                                                             |
| General › Display › Language                                                                                                                      | Defer                   | ST-10, Later                                                                                             |
| Maintenance › Background activity: the profile and the intervals ("Background activity profile", "Git fetch interval in seconds", and the others) | Defer                   | Not in the prototype and not in the In list of this page. Only "Keep awake while agents work" came over. |

## Accepted with the prototype

| ID             | Question                                                                                                   | Answer (what the prototype does)                                                                                                                                            |
| -------------- | ---------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SP-Q102        | Where does "Keep awake while agents work" go?                                                              | On General, in the section "Background activity", before "Files".                                                                                                           |
| SP-D4          | Is the place of "Open settings file" accepted? (Review 1: "The maintainer did not accept this place yet.") | Yes. The last section of General, "Files", has the row "Settings file" with the button "Open".                                                                              |
| SP-Q10, SP-Q11 | Questions about the source mark.                                                                           | Gone: SP-D1.                                                                                                                                                                |
| SP-D15 (SP-Q1) | Which words does Settings use?                                                                             | Set A, the t3code words. On this page: tooltip "Reset to default", aria label "Reset {row title} to default", button "Restore machine defaults", row title "Settings file". |
| SP-D16 (SP-Q2) | How does Settings show a problem of a Settings file?                                                       | Display A: a banner at the top of the page (SP-FR-144) and warning text at the row (SP-FR-146).                                                                             |
| SP-Q4          | Does this page hide the Project picker?                                                                    | Yes. The page always shows the machine level (SP-FR-69).                                                                                                                    |
| SP-Q12         | Is "Restore machine defaults" on General in the product?                                                   | Yes, in the header of General (SP-FR-66).                                                                                                                                   |
| SP-Q15         | When does the reset of a row show?                                                                         | When the file holds the key, also with the default value (SP-FR-110).                                                                                                       |
| File extension | `.json` or `.jsonc`?                                                                                       | `.jsonc` (the maintainer, 2026-12-17, #1738). The row shows "settings.jsonc".                                                                                               |

## Answered: the questions that were open

Each question of this table has an answer in [the answers to the open questions](./settings-pages-catalog-open-questions-answers.md) ([part 2](./settings-pages-catalog-open-questions-answers-2.md)). That answer has priority over the last column of the row.

| ID      | Question                                                                                         | What the prototype shows                                                                  |
| ------- | ------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------- |
| SP-Q107 | Is "Keep awake while agents work" a setting that the engine reads, or a thing of the app window? | Only a machine setting with a switch. The prototype does not show which process reads it. |
