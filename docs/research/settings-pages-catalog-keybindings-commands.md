# Settings pages catalog: Keybindings, the App commands

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

The words and the short names are in `settings-pages-catalog-keybindings.md`.

## How this table was made

A script made the table from the data file of the prototype. No line was typed by hand.

- Data file: `apps/desktop/src/renderer/src/components/settings-prototype-page-keybindings-data.ts` (`staticKeybindingCommands`, `projectActionCommands`, `commandLabel`, `keybindingGroupFor`, `defaultKeybindings`, `initialPersonKeybindingRules`).
- Command, from `apps/desktop` of the worktree, on 2026-12-18: `node_modules/.bin/tsx /tmp/1739-kb/table.mts`. The script is outside the repo. It imports the data file, and it takes the feature ID of each command id from the first-pass file `settings-pages-prototype-catalog-keybindings-commands.md`.
- The script stops with an error when a command has no feature ID, and when `validateHotkey` of the library gives an error or a warning for a default key. It did not stop.
- Result: 82 commands (80 fixed ids and 2 fixture Project actions), 83 default rules, 89 lines.
- Audit of 2026-12-18: a second script (`tsx`, outside the repo, not the script above) made the lines again from the data file and compared each cell of the five first columns. Result: 82 commands, 83 default rules, 89 lines, no difference. The order of the commands is the order of the page.

## The App commands

- One line is one default rule. A command with two defaults has two lines. Seven commands have two: `chat.new`, `thread.steerQueuedMessage`, `composer.sendBackground`, `terminal.next`, `terminal.previous`, `workspace.focusNext`, `workspace.focusPrevious`.
- The order is the order of the page: the groups, then the command id, with the fixed order of the `usage.*` commands. The lines of one command are in the order of the data file; on the page they are in the order of the key text.
- The key is the text of the data file, in the form of the library. `Mod` is Command on macOS and Control on other systems.
- Five defaults are not in the canonical form of each system. The page shows and writes the canonical form: `Control+Enter` is `Mod+Enter` on Windows and Linux; `Control+Alt+[` and `Control+Alt+]` are `Mod+Alt+[` and `Mod+Alt+]` on Windows and Linux; `Meta+{` and `Meta+}` are `Mod+{` and `Mod+}` on macOS.
- "none (no row)": the command has no default. It shows only in the "Command" menu of "Add keybinding".
- "none (fixture rule …)": the command has no default. The prototype starts with one rule of the person for it, with no condition.
- "(inf.)" marks a feature ID that the survey selected because the audit names no row. The audit says that most feature IDs of the commands are an inference.
- Source of the ids, labels and defaults: t3code `packages/contracts/src/keybindings.ts`, `apps/web/src/components/settings/KeybindingsSettings.logic.ts:489-596`, `packages/shared/src/keybindings.ts:61-170`.
- The label of a `thread.jump.{n}` command is "Thread: Jump: {n}". The label of a `modelPicker.jump.{n}` command is "Model Picker: Jump: {n}". The label of a `script.{id}.run` command is "Run Script: {name}" (SP-KB-73).

| Command id | Label | Group | Default key(s), in the library form | when | Feature ID |
| --- | --- | --- | --- | --- | --- |
| `commandPalette.toggle` | Command Palette: Toggle | Navigation | `Mod+K` | `!terminalFocus` | ST-04 |
| `editor.openFavorite` | Editor: Open Favorite | Navigation | `Mod+O` | Always | GI-15 |
| `filePicker.toggle` | File Picker: Toggle | Navigation | `Mod+P` | `!terminalFocus` | DI-06 |
| `navigation.back` | Navigation: Back | Navigation | `Mod+[` | `!terminalFocus` | TH-29 |
| `navigation.forward` | Navigation: Forward | Navigation | `Mod+]` | `!terminalFocus` | TH-29 |
| `projectSearch.toggle` | Project Search: Toggle | Navigation | `Mod+Shift+F` | `!terminalFocus` | SH-03 |
| `rightPanel.close` | Right Panel: Close | Navigation | `Mod+W` | `!terminalFocus` | TH-25 |
| `rightPanel.new` | Right Panel: New | Navigation | `Mod+T` | `rightPanelOpen && !terminalFocus` | TH-25 |
| `rightPanel.toggle` | Right Panel: Toggle | Navigation | `Mod+Alt+B` | Always | TH-25 |
| `rightPanel.toggleMaximized` | Right Panel: Toggle Maximized | Navigation | `Mod+Alt+E` | Always | TH-25 (inf.) |
| `sidebar.toggle` | Sidebar: Toggle | Navigation | `Mod+B` | Always | TH-09 |
| `chat.find` | Chat: Find | Threads | `Mod+F` | `!terminalFocus && !previewFocus` | SH-02 |
| `chat.new` | Chat: New | Threads | `Mod+N` | `!terminalFocus` | TH-01 |
| `chat.new` | Chat: New | Threads | `Mod+Shift+O` | `!terminalFocus` | TH-01 |
| `chat.newLocal` | Chat: New Local | Threads | `Mod+Shift+N` | `!terminalFocus` | TH-01, GI-01 (inf.) |
| `chat.newWithoutProject` | Chat: New Without Project | Threads | `Mod+Alt+N` | `!terminalFocus` | TH-02 |
| `thread.copyReference` | Pull Request: Copy Link or Thread | Threads | `Mod+Shift+C` | `!terminalFocus` | SH-10 |
| `thread.editQueuedMessage` | Queue: Edit Last Queued Message | Threads | `Alt+ArrowUp` | `composerFocus` | TC-05 |
| `thread.jump.1` | Thread: Jump: 1 | Threads | `Mod+1` | `!modelPickerOpen && isDesktop` | TH-29 |
| `thread.jump.2` | Thread: Jump: 2 | Threads | `Mod+2` | `!modelPickerOpen && isDesktop` | TH-29 |
| `thread.jump.3` | Thread: Jump: 3 | Threads | `Mod+3` | `!modelPickerOpen && isDesktop` | TH-29 |
| `thread.jump.4` | Thread: Jump: 4 | Threads | `Mod+4` | `!modelPickerOpen && isDesktop` | TH-29 |
| `thread.jump.5` | Thread: Jump: 5 | Threads | `Mod+5` | `!modelPickerOpen && isDesktop` | TH-29 |
| `thread.jump.6` | Thread: Jump: 6 | Threads | `Mod+6` | `!modelPickerOpen && isDesktop` | TH-29 |
| `thread.jump.7` | Thread: Jump: 7 | Threads | `Mod+7` | `!modelPickerOpen && isDesktop` | TH-29 |
| `thread.jump.8` | Thread: Jump: 8 | Threads | `Mod+8` | `!modelPickerOpen && isDesktop` | TH-29 |
| `thread.jump.9` | Thread: Jump: 9 | Threads | `Mod+9` | `!modelPickerOpen && isDesktop` | TH-29 |
| `thread.next` | Thread: Next | Threads | `Mod+}` | Always | TH-29 |
| `thread.pin` | Thread: Pin | Threads | `Mod+Shift+P` | `!terminalFocus` | TH-10 |
| `thread.previous` | Thread: Previous | Threads | `Mod+{` | Always | TH-29 |
| `thread.regenerateTitle` | Thread: Regenerate Title | Threads | none (no row) | — | TH-12 |
| `thread.settle` | Thread: Settle | Threads | `Mod+Shift+S` | `!terminalFocus` | TH-15 |
| `thread.steerQueuedMessage` | Queue: Send First Queued Message | Threads | `Mod+Shift+Enter` | `!terminalFocus` | TC-05 |
| `thread.steerQueuedMessage` | Queue: Send First Queued Message | Threads | `Control+Enter` | `!terminalFocus && (!editableFocus \|\| composerFocus) && (isMac \|\| !composerFocus \|\| composerEmpty)` | TC-05 |
| `thread.stop` | Thread: Stop | Threads | none (no row) | — | TC-06 |
| `thread.undo` | Thread: Undo | Threads | `Mod+Z` | `!terminalFocus && !editableFocus` | TH-11 |
| `composer.branch` | Composer: Branch | Composer | `Mod+Shift+G` | `!terminalFocus` | GI-02 |
| `composer.decreaseEffort` | Composer: Decrease Effort | Composer | none (no row) | — | MO-03 |
| `composer.effort` | Composer: Effort | Composer | `Mod+Shift+E` | `!terminalFocus` | MO-03 |
| `composer.increaseEffort` | Composer: Increase Effort | Composer | none (no row) | — | MO-03 |
| `composer.mode` | Composer: Mode | Composer | `Mod+Shift+A` | `!terminalFocus` | MO-05 |
| `composer.previousWorktree` | Composer: Previous Worktree | Composer | `Mod+Shift+L` | `!terminalFocus` | GI-03 |
| `composer.sendAlternate` | Composer: Opposite Queue or Steer Action | Composer | `Mod+Enter` | `composerFocus && turnRunning` | TC-04 |
| `composer.sendAndNewThread` | Composer: Send and Start New Thread | Composer | `Mod+Alt+Enter` | `composerFocus && !draftThreadRoute` | CO-27 (inf.) |
| `composer.sendAndNextThread` | Composer: Send and Go to Next Thread | Composer | `Mod+Enter` | `composerFocus && !draftThreadRoute && !turnRunning` | TH-36 |
| `composer.sendBackground` | Composer: Start in Background | Composer | `Mod+Enter` | `composerFocus && draftThreadRoute` | TH-04 |
| `composer.sendBackground` | Composer: Start in Background | Composer | `Mod+Alt+Enter` | `composerFocus && draftThreadRoute` | TH-04 |
| `composer.workspace` | Composer: Workspace | Composer | `Mod+Shift+X` | `!terminalFocus` | GI-01 |
| `modelPicker.jump.1` | Model Picker: Jump: 1 | Composer | `Mod+1` | `modelPickerOpen && isDesktop` | MO-01 |
| `modelPicker.jump.2` | Model Picker: Jump: 2 | Composer | `Mod+2` | `modelPickerOpen && isDesktop` | MO-01 |
| `modelPicker.jump.3` | Model Picker: Jump: 3 | Composer | `Mod+3` | `modelPickerOpen && isDesktop` | MO-01 |
| `modelPicker.jump.4` | Model Picker: Jump: 4 | Composer | `Mod+4` | `modelPickerOpen && isDesktop` | MO-01 |
| `modelPicker.jump.5` | Model Picker: Jump: 5 | Composer | `Mod+5` | `modelPickerOpen && isDesktop` | MO-01 |
| `modelPicker.jump.6` | Model Picker: Jump: 6 | Composer | `Mod+6` | `modelPickerOpen && isDesktop` | MO-01 |
| `modelPicker.jump.7` | Model Picker: Jump: 7 | Composer | `Mod+7` | `modelPickerOpen && isDesktop` | MO-01 |
| `modelPicker.jump.8` | Model Picker: Jump: 8 | Composer | `Mod+8` | `modelPickerOpen && isDesktop` | MO-01 |
| `modelPicker.jump.9` | Model Picker: Jump: 9 | Composer | `Mod+9` | `modelPickerOpen && isDesktop` | MO-01 |
| `modelPicker.nextProvider` | Model Picker: Next Provider | Composer | `Mod+Shift+ArrowDown` | `modelPickerOpen` | MO-01 |
| `modelPicker.previousProvider` | Model Picker: Previous Provider | Composer | `Mod+Shift+ArrowUp` | `modelPickerOpen` | MO-01 |
| `modelPicker.toggle` | Model Picker: Toggle | Composer | `Mod+Shift+M` | `!terminalFocus` | MO-01 |
| `terminal.close` | Terminal: Close | Terminal | `Mod+W` | `terminalFocus` | TE-01 |
| `terminal.new` | Terminal: New | Terminal | `Mod+N` | `terminalFocus` | TE-01 |
| `terminal.next` | Terminal: Next | Terminal | `Control+Alt+]` | `terminalFocus && !isMac` | TE-01 |
| `terminal.next` | Terminal: Next | Terminal | `Meta+}` | `terminalFocus && isMac` | TE-01 |
| `terminal.previous` | Terminal: Previous | Terminal | `Control+Alt+[` | `terminalFocus && !isMac` | TE-01 |
| `terminal.previous` | Terminal: Previous | Terminal | `Meta+{` | `terminalFocus && isMac` | TE-01 |
| `terminal.split` | Terminal: Split | Terminal | `Mod+D` | `terminalFocus` | TE-01 |
| `terminal.splitVertical` | Terminal: Split Vertical | Terminal | `Mod+Shift+D` | `terminalFocus` | TE-01 |
| `terminal.toggle` | Terminal: Toggle | Terminal | `Mod+J` | Always | TE-01 |
| `diff.toggle` | Diff: Toggle | Preview & diff | `Mod+D` | `!terminalFocus` | DI-01 |
| `appearance.cycle` | Appearance: Cycle | Appearance | `Mod+Alt+Shift+A` | `!terminalFocus` | ST-06 |
| `theme.select` | Theme: Select | Appearance | `Mod+Alt+A` | `!terminalFocus` | ST-06 |
| `themeEditor.toggle` | Theme Editor: Toggle | Appearance | `Mod+Alt+Shift+T` | Always | ST-07 |
| `script.dev.run` | Run Script: Dev | Project scripts | none (fixture rule `Mod+Shift+R`) | — | PJ-08 |
| `script.test.run` | Run Script: Test | Project scripts | none (fixture rule `Mod+Alt+T`) | — | PJ-08 |
| `threadPanel.toggle` | Thread Panel: Toggle | Other | `Mod+Shift+B` | `!terminalFocus` | TH-24 |
| `usage.open` | Usage: Toggle | Other | `Mod+U` | `!terminalFocus` | US-01 |
| `usage.cost` | Usage: Cost | Other | `C` | `usagePageOpen` | US-01 |
| `usage.tokens` | Usage: Tokens | Other | `T` | `usagePageOpen` | US-01 |
| `usage.limits` | Usage: Limits | Other | `L` | `usagePageOpen` | US-01 |
| `usage.period.day` | Usage: Period: Past 24h | Other | `Mod+Shift+1` | `usagePageOpen` | US-01 |
| `usage.period.week` | Usage: Period: 7 days | Other | `Mod+Shift+2` | `usagePageOpen` | US-01 |
| `usage.period.month` | Usage: Period: 30 days | Other | `Mod+Shift+3` | `usagePageOpen` | US-01 |
| `usage.period.quarter` | Usage: Period: 90 days | Other | `Mod+Shift+4` | `usagePageOpen` | US-01 |
| `view.reopenClosed` | Reopen Closed Tab | Other | `Mod+Shift+T` | Always | TH-25 |
| `workspace.focusNext` | Focus Next Workspace Area | Other | `F6` | Always | ST-05 |
| `workspace.focusNext` | Focus Next Workspace Area | Other | `Mod+F6` | Always | ST-05 |
| `workspace.focusPrevious` | Focus Previous Workspace Area | Other | `Shift+F6` | Always | ST-05 |
| `workspace.focusPrevious` | Focus Previous Workspace Area | Other | `Mod+Shift+F6` | Always | ST-05 |

## Command ids of t3code that are left out

t3code has 92 fixed command ids. The prototype has 80. These twelve are not in the list of Cogwork. The key and the `when` are the t3code defaults, in the t3code form.

| Command id | Label in t3code | Default in t3code | when | Answer | Reason or feature ID |
| --- | --- | --- | --- | --- | --- |
| `composer.dictation` | Composer: Start or Finish Dictation | `mod+shift+d` | `!terminalFocus` | Defer | CO-17 |
| `composer.stash` | Composer: Stash | `mod+s` | `!terminalFocus` | Defer | CO-16 |
| `preview.toggle` | Preview: Toggle | `mod+shift+j` | Always | Defer | BR-01 |
| `preview.refresh` | Preview: Refresh | `mod+r` | `previewFocus` | Defer | BR-01 |
| `preview.focusUrl` | Preview: Focus URL | `mod+l` | `previewFocus` | Defer | BR-01 |
| `preview.zoomIn` | Preview: Zoom In | `mod+=` and `mod++` | `previewFocus` | Defer | BR-01 |
| `preview.zoomOut` | Preview: Zoom Out | `mod+-` | `previewFocus` | Defer | BR-01 |
| `preview.resetZoom` | Preview: Reset Zoom | `mod+0` | `previewFocus` | Defer | BR-01 |
| `preview.find` | Preview: Find on Page | `mod+f` | `previewFocus` | Defer | BR-01 |
| `composer.host` | Composer: Host | `mod+shift+h` | `!terminalFocus` | Reject | RM-04, out |
| `composer.cycleHost` | Composer: Cycle Host | none | — | Reject | RM-04, out |
| `pullRequest.copyNumber` | Pull Request: Copy Number | `mod+shift+k` | `!terminalFocus` | Reject | SH-10 (inf.); pull request review in the app is out |

When the `preview.*` commands come back, `composer.dictation` and `terminal.splitVertical` have the same key (`mod+shift+d`) with opposite conditions, and `preview.find` and `chat.find` have the same key (`mod+f`): the condition `!previewFocus` of "Chat: Find" keeps the two apart (an inference from the two rules).
