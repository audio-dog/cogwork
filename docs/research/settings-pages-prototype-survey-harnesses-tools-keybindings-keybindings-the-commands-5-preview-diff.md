# The commands: part 2 of 2

Part of [The commands](./settings-pages-prototype-survey-harnesses-tools-keybindings-keybindings-the-commands.md).

#### 5. Preview & diff

| Command id        | Label (exact)       | Group          | Default key(s)              | when                  | Feature ID | Answer | Proposal |
| ----------------- | ------------------- | -------------- | --------------------------- | --------------------- | ---------- | ------ | -------- |
| `preview.zoomIn`  | "Preview: Zoom In"  | Preview & diff | `mod+=`; `mod++` (two rows) | `previewFocus` (each) | BR-01      | Later  | Defer    |
| `preview.zoomOut` | "Preview: Zoom Out" | Preview & diff | `mod+-`                     | `previewFocus`        | BR-01      | Later  | Defer    |

- With the seven `preview.*` commands deferred, the group holds one row. The title "Preview & diff" then needs a decision.

#### 6. Appearance

| Command id           | Label (exact)          | Group      | Default key(s)    | when             | Feature ID | Answer | Proposal |
| -------------------- | ---------------------- | ---------- | ----------------- | ---------------- | ---------- | ------ | -------- |
| `appearance.cycle`   | "Appearance: Cycle"    | Appearance | `mod+alt+shift+a` | `!terminalFocus` | ST-06      | In     | Add      |
| `theme.select`       | "Theme: Select"        | Appearance | `mod+alt+a`       | `!terminalFocus` | ST-06      | In     | Add      |
| `themeEditor.toggle` | "Theme Editor: Toggle" | Appearance | `mod+alt+shift+t` | (none)           | ST-07      | In     | Add      |

#### 7. Project scripts

| Command id                  | Label (exact)        | Group           | Default key(s) | when   | Feature ID | Answer | Proposal |
| --------------------------- | -------------------- | --------------- | -------------- | ------ | ---------- | ------ | -------- |
| `script.{id}.run` (pattern) | "Run Script: {name}" | Project scripts | none           | (none) | PJ-08      | In     | Add      |

- Cogwork change: PJ-08, PF-09. The Cogwork word is "Project action". The group title "Project scripts", the label "Run Script: {name}", the badge "Project" and the id prefix `script.` use the t3code word.

#### 8. Other

| Command id                | Label (exact)                   | Group | Default key(s)                        | when             | Feature ID | Answer | Proposal |
| ------------------------- | ------------------------------- | ----- | ------------------------------------- | ---------------- | ---------- | ------ | -------- |
| `threadPanel.toggle`      | "Thread Panel: Toggle"          | Other | `mod+shift+b`                         | `!terminalFocus` | TH-24      | In     | Add      |
| `usage.open`              | "Usage: Toggle"                 | Other | `mod+u`                               | `!terminalFocus` | US-01      | In     | Add      |
| `usage.cost`              | "Usage: Cost"                   | Other | `c`                                   | `usagePageOpen`  | US-01      | In     | Add      |
| `usage.tokens`            | "Usage: Tokens"                 | Other | `t`                                   | `usagePageOpen`  | US-01      | In     | Add      |
| `usage.limits`            | "Usage: Limits"                 | Other | `l`                                   | `usagePageOpen`  | US-01      | In     | Add      |
| `usage.period.day`        | "Usage: Period: Past 24h"       | Other | `mod+shift+1`                         | `usagePageOpen`  | US-01      | In     | Add      |
| `usage.period.week`       | "Usage: Period: 7 days"         | Other | `mod+shift+2`                         | `usagePageOpen`  | US-01      | In     | Add      |
| `usage.period.month`      | "Usage: Period: 30 days"        | Other | `mod+shift+3`                         | `usagePageOpen`  | US-01      | In     | Add      |
| `usage.period.quarter`    | "Usage: Period: 90 days"        | Other | `mod+shift+4`                         | `usagePageOpen`  | US-01      | In     | Add      |
| `view.reopenClosed`       | "Reopen Closed Tab"             | Other | `mod+shift+t`                         | (none)           | TH-25      | In     | Add      |
| `workspace.focusNext`     | "Focus Next Workspace Area"     | Other | `f6`; `mod+f6` (two rows)             | (none)           | ST-05      | In     | Add      |
| `workspace.focusPrevious` | "Focus Previous Workspace Area" | Other | `shift+f6`; `mod+shift+f6` (two rows) | (none)           | ST-05      | In     | Add      |

- `threadPanel.toggle` is in "Other" because the prefix `threadPanel` is in no group list. `rightPanel` is in "Navigation". [S] `KL:265-301`.
- The source comment gives the reason for `mod+f6`: "Some browsers keep plain F6 for their own toolbars". [S] `sh/kb:65`. A desktop app does not need the second row.
- Cogwork change: D1. The labels "Focus Next Workspace Area" and "Focus Previous Workspace Area" use the word "Workspace", which Project replaced. The Cogwork words are not decided.
