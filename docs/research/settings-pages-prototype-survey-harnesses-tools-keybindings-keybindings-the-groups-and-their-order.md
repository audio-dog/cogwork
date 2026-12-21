### The groups and their order

[S] `KL:265-317`. The group of a command comes from the text before the first `.` of its id. A group with no row does not show.

| Order | Section title     | Id prefixes                                                                                      |
| ----- | ----------------- | ------------------------------------------------------------------------------------------------ |
| 1     | "Navigation"      | `navigation`, `sidebar`, `rightPanel`, `commandPalette`, `filePicker`, `projectSearch`, `editor` |
| 2     | "Threads"         | `thread`, `chat`, `pullRequest`                                                                  |
| 3     | "Composer"        | `composer`, `modelPicker`                                                                        |
| 4     | "Terminal"        | `terminal`                                                                                       |
| 5     | "Preview & diff"  | `preview`, `diff`                                                                                |
| 6     | "Appearance"      | `theme`, `appearance`, `themeEditor`                                                             |
| 7     | "Project scripts" | `script`                                                                                         |
| 8     | "Other"           | each other prefix: `threadPanel`, `usage`, `view`, `workspace`                                   |

- In a group, the rows are in the order of the command id (text compare), then of the stored key. [S] `KL:386-390`.
- Exception: the `usage.*` commands keep a fixed order: `usage.open`, then the metric commands, then the period commands. [S] `KL:31-52`. The order is cost, tokens, limits, day, week, month, quarter. [S] `apps/web/src/components/usage/usageShortcuts.ts:8-17`.
- No section has a description line or a header action. [S] `KS:1446`.
