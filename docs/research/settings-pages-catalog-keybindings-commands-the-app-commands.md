# Settings pages catalog: Keybindings, the App commands: part 2 of 2

Part of [Settings pages catalog: Keybindings, the App commands](./settings-pages-catalog-keybindings-commands.md).

## The App commands

| Command id                     | Label                           | Group           | Default key(s), in the library form | when                           | Feature ID |
| ------------------------------ | ------------------------------- | --------------- | ----------------------------------- | ------------------------------ | ---------- |
| `modelPicker.jump.5`           | Model Picker: Jump: 5           | Composer        | `Mod+5`                             | `modelPickerOpen && isDesktop` | MO-01      |
| `modelPicker.jump.6`           | Model Picker: Jump: 6           | Composer        | `Mod+6`                             | `modelPickerOpen && isDesktop` | MO-01      |
| `modelPicker.jump.7`           | Model Picker: Jump: 7           | Composer        | `Mod+7`                             | `modelPickerOpen && isDesktop` | MO-01      |
| `modelPicker.jump.8`           | Model Picker: Jump: 8           | Composer        | `Mod+8`                             | `modelPickerOpen && isDesktop` | MO-01      |
| `modelPicker.jump.9`           | Model Picker: Jump: 9           | Composer        | `Mod+9`                             | `modelPickerOpen && isDesktop` | MO-01      |
| `modelPicker.nextProvider`     | Model Picker: Next Provider     | Composer        | `Mod+Shift+ArrowDown`               | `modelPickerOpen`              | MO-01      |
| `modelPicker.previousProvider` | Model Picker: Previous Provider | Composer        | `Mod+Shift+ArrowUp`                 | `modelPickerOpen`              | MO-01      |
| `modelPicker.toggle`           | Model Picker: Toggle            | Composer        | `Mod+Shift+M`                       | `!terminalFocus`               | MO-01      |
| `terminal.close`               | Terminal: Close                 | Terminal        | `Mod+W`                             | `terminalFocus`                | TE-01      |
| `terminal.new`                 | Terminal: New                   | Terminal        | `Mod+N`                             | `terminalFocus`                | TE-01      |
| `terminal.next`                | Terminal: Next                  | Terminal        | `Control+Alt+]`                     | `terminalFocus && !isMac`      | TE-01      |
| `terminal.next`                | Terminal: Next                  | Terminal        | `Meta+}`                            | `terminalFocus && isMac`       | TE-01      |
| `terminal.previous`            | Terminal: Previous              | Terminal        | `Control+Alt+[`                     | `terminalFocus && !isMac`      | TE-01      |
| `terminal.previous`            | Terminal: Previous              | Terminal        | `Meta+{`                            | `terminalFocus && isMac`       | TE-01      |
| `terminal.split`               | Terminal: Split                 | Terminal        | `Mod+D`                             | `terminalFocus`                | TE-01      |
| `terminal.splitVertical`       | Terminal: Split Vertical        | Terminal        | `Mod+Shift+D`                       | `terminalFocus`                | TE-01      |
| `terminal.toggle`              | Terminal: Toggle                | Terminal        | `Mod+J`                             | Always                         | TE-01      |
| `diff.toggle`                  | Diff: Toggle                    | Preview & diff  | `Mod+D`                             | `!terminalFocus`               | DI-01      |
| `appearance.cycle`             | Appearance: Cycle               | Appearance      | `Mod+Alt+Shift+A`                   | `!terminalFocus`               | ST-06      |
| `theme.select`                 | Theme: Select                   | Appearance      | `Mod+Alt+A`                         | `!terminalFocus`               | ST-06      |
| `themeEditor.toggle`           | Theme Editor: Toggle            | Appearance      | `Mod+Alt+Shift+T`                   | Always                         | ST-07      |
| `script.dev.run`               | Run Script: Dev                 | Project scripts | none (fixture rule `Mod+Shift+R`)   | —                              | PJ-08      |
| `script.test.run`              | Run Script: Test                | Project scripts | none (fixture rule `Mod+Alt+T`)     | —                              | PJ-08      |
| `threadPanel.toggle`           | Thread Panel: Toggle            | Other           | `Mod+Shift+B`                       | `!terminalFocus`               | TH-24      |
| `usage.open`                   | Usage: Toggle                   | Other           | `Mod+U`                             | `!terminalFocus`               | US-01      |
| `usage.cost`                   | Usage: Cost                     | Other           | `C`                                 | `usagePageOpen`                | US-01      |
| `usage.tokens`                 | Usage: Tokens                   | Other           | `T`                                 | `usagePageOpen`                | US-01      |
| `usage.limits`                 | Usage: Limits                   | Other           | `L`                                 | `usagePageOpen`                | US-01      |
| `usage.period.day`             | Usage: Period: Past 24h         | Other           | `Mod+Shift+1`                       | `usagePageOpen`                | US-01      |
| `usage.period.week`            | Usage: Period: 7 days           | Other           | `Mod+Shift+2`                       | `usagePageOpen`                | US-01      |
| `usage.period.month`           | Usage: Period: 30 days          | Other           | `Mod+Shift+3`                       | `usagePageOpen`                | US-01      |
| `usage.period.quarter`         | Usage: Period: 90 days          | Other           | `Mod+Shift+4`                       | `usagePageOpen`                | US-01      |
| `view.reopenClosed`            | Reopen Closed Tab               | Other           | `Mod+Shift+T`                       | Always                         | TH-25      |
| `workspace.focusNext`          | Focus Next Workspace Area       | Other           | `F6`                                | Always                         | ST-05      |
| `workspace.focusNext`          | Focus Next Workspace Area       | Other           | `Mod+F6`                            | Always                         | ST-05      |
| `workspace.focusPrevious`      | Focus Previous Workspace Area   | Other           | `Shift+F6`                          | Always                         | ST-05      |
| `workspace.focusPrevious`      | Focus Previous Workspace Area   | Other           | `Mod+Shift+F6`                      | Always                         | ST-05      |

## Command ids of t3code that are left out

t3code has 92 fixed command ids. The prototype has 80. These twelve are not in the list of Cogwork. The key and the `when` are the t3code defaults, in the t3code form.

| Command id               | Label in t3code                     | Default in t3code   | when             | Answer | Reason or feature ID                                |
| ------------------------ | ----------------------------------- | ------------------- | ---------------- | ------ | --------------------------------------------------- |
| `composer.dictation`     | Composer: Start or Finish Dictation | `mod+shift+d`       | `!terminalFocus` | Defer  | CO-17                                               |
| `composer.stash`         | Composer: Stash                     | `mod+s`             | `!terminalFocus` | Defer  | CO-16                                               |
| `preview.toggle`         | Preview: Toggle                     | `mod+shift+j`       | Always           | Defer  | BR-01                                               |
| `preview.refresh`        | Preview: Refresh                    | `mod+r`             | `previewFocus`   | Defer  | BR-01                                               |
| `preview.focusUrl`       | Preview: Focus URL                  | `mod+l`             | `previewFocus`   | Defer  | BR-01                                               |
| `preview.zoomIn`         | Preview: Zoom In                    | `mod+=` and `mod++` | `previewFocus`   | Defer  | BR-01                                               |
| `preview.zoomOut`        | Preview: Zoom Out                   | `mod+-`             | `previewFocus`   | Defer  | BR-01                                               |
| `preview.resetZoom`      | Preview: Reset Zoom                 | `mod+0`             | `previewFocus`   | Defer  | BR-01                                               |
| `preview.find`           | Preview: Find on Page               | `mod+f`             | `previewFocus`   | Defer  | BR-01                                               |
| `composer.host`          | Composer: Host                      | `mod+shift+h`       | `!terminalFocus` | Reject | RM-04, out                                          |
| `composer.cycleHost`     | Composer: Cycle Host                | none                | —                | Reject | RM-04, out                                          |
| `pullRequest.copyNumber` | Pull Request: Copy Number           | `mod+shift+k`       | `!terminalFocus` | Reject | SH-10 (inf.); pull request review in the app is out |

When the `preview.*` commands come back, `composer.dictation` and `terminal.splitVertical` have the same key (`mod+shift+d`) with opposite conditions, and `preview.find` and `chat.find` have the same key (`mod+f`): the condition `!previewFocus` of "Chat: Find" keeps the two apart (an inference from the two rules).
