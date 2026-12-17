# Catalog of the Settings pages prototype: Keybindings, the App commands

First pass. The maintainer did not review these rows. Prototype: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

This file is the second part of `settings-pages-prototype-catalog-keybindings.md`.

## The App commands

An App command is an action of the app window that has an id. This table lists each App command of the prototype: 82 commands (80 fixed ids and 2 fixture Project actions) and 83 default bindings.

- One line is one default binding. A command with two defaults has two lines.
- `mod` is Command on macOS and Control on other systems.
- "none (no row)" means that the command has no default. It shows only in the "Command" menu of "Add keybinding".
- "none (fixture rule)" means that the prototype starts with one rule of the person for the command: `mod+shift+r` for `script.dev.run` and `mod+alt+t` for `script.test.run`.
- "(inf.)" marks a feature ID that the survey selected because the audit names no row.
- Each command is Sys C (chat only): it is an action of the app window.
- Source of the ids, labels and defaults: t3code `packages/contracts/src/keybindings.ts`, `settings/KeybindingsSettings.logic.ts:489-596`, `packages/shared/src/keybindings.ts:61-170`.

| Command id | Label | Group | Default key | when | Feature ID |
|---|---|---|---|---|---|
| `commandPalette.toggle` | Command Palette: Toggle | Navigation | `mod+k` | `!terminalFocus` | ST-04 |
| `editor.openFavorite` | Editor: Open Favorite | Navigation | `mod+o` | Always | GI-15 |
| `filePicker.toggle` | File Picker: Toggle | Navigation | `mod+p` | `!terminalFocus` | DI-06 |
| `navigation.back` | Navigation: Back | Navigation | `mod+[` | `!terminalFocus` | TH-29 |
| `navigation.forward` | Navigation: Forward | Navigation | `mod+]` | `!terminalFocus` | TH-29 |
| `projectSearch.toggle` | Project Search: Toggle | Navigation | `mod+shift+f` | `!terminalFocus` | SH-03 |
| `rightPanel.close` | Right Panel: Close | Navigation | `mod+w` | `!terminalFocus` | TH-25 |
| `rightPanel.new` | Right Panel: New | Navigation | `mod+t` | `rightPanelOpen && !terminalFocus` | TH-25 |
| `rightPanel.toggle` | Right Panel: Toggle | Navigation | `mod+alt+b` | Always | TH-25 |
| `rightPanel.toggleMaximized` | Right Panel: Toggle Maximized | Navigation | `mod+alt+e` | Always | TH-25 (inf.) |
| `sidebar.toggle` | Sidebar: Toggle | Navigation | `mod+b` | Always | TH-09 |
| `chat.find` | Chat: Find | Threads | `mod+f` | `!terminalFocus && !previewFocus` | SH-02 |
| `chat.new` | Chat: New | Threads | `mod+n` | `!terminalFocus` | TH-01 |
| `chat.new` | Chat: New | Threads | `mod+shift+o` | `!terminalFocus` | TH-01 |
| `chat.newLocal` | Chat: New Local | Threads | `mod+shift+n` | `!terminalFocus` | TH-01, GI-01 (inf.) |
| `chat.newWithoutProject` | Chat: New Without Project | Threads | `mod+alt+n` | `!terminalFocus` | TH-02 |
| `thread.copyReference` | Pull Request: Copy Link or Thread | Threads | `mod+shift+c` | `!terminalFocus` | SH-10 |
| `thread.editQueuedMessage` | Queue: Edit Last Queued Message | Threads | `alt+arrowup` | `composerFocus` | TC-05 |
| `thread.jump.1` | Thread: Jump: 1 | Threads | `mod+1` | `!modelPickerOpen && isDesktop` | TH-29 |
| `thread.jump.2` | Thread: Jump: 2 | Threads | `mod+2` | `!modelPickerOpen && isDesktop` | TH-29 |
| `thread.jump.3` | Thread: Jump: 3 | Threads | `mod+3` | `!modelPickerOpen && isDesktop` | TH-29 |
| `thread.jump.4` | Thread: Jump: 4 | Threads | `mod+4` | `!modelPickerOpen && isDesktop` | TH-29 |
| `thread.jump.5` | Thread: Jump: 5 | Threads | `mod+5` | `!modelPickerOpen && isDesktop` | TH-29 |
| `thread.jump.6` | Thread: Jump: 6 | Threads | `mod+6` | `!modelPickerOpen && isDesktop` | TH-29 |
| `thread.jump.7` | Thread: Jump: 7 | Threads | `mod+7` | `!modelPickerOpen && isDesktop` | TH-29 |
| `thread.jump.8` | Thread: Jump: 8 | Threads | `mod+8` | `!modelPickerOpen && isDesktop` | TH-29 |
| `thread.jump.9` | Thread: Jump: 9 | Threads | `mod+9` | `!modelPickerOpen && isDesktop` | TH-29 |
| `thread.next` | Thread: Next | Threads | `mod+shift+]` | Always | TH-29 |
| `thread.pin` | Thread: Pin | Threads | `mod+shift+p` | `!terminalFocus` | TH-10 |
| `thread.previous` | Thread: Previous | Threads | `mod+shift+[` | Always | TH-29 |
| `thread.regenerateTitle` | Thread: Regenerate Title | Threads | none (no row) | — | TH-12 |
| `thread.settle` | Thread: Settle | Threads | `mod+shift+s` | `!terminalFocus` | TH-15 |
| `thread.steerQueuedMessage` | Queue: Send First Queued Message | Threads | `mod+shift+enter` | `!terminalFocus` | TC-05 |
| `thread.steerQueuedMessage` | Queue: Send First Queued Message | Threads | `ctrl+enter` | `!terminalFocus && (!editableFocus \|\| composerFocus) && (isMac \|\| !composerFocus \|\| composerEmpty)` | TC-05 |
| `thread.stop` | Thread: Stop | Threads | none (no row) | — | TC-06 |
| `thread.undo` | Thread: Undo | Threads | `mod+z` | `!terminalFocus && !editableFocus` | TH-11 |
| `composer.branch` | Composer: Branch | Composer | `mod+shift+g` | `!terminalFocus` | GI-02 |
| `composer.decreaseEffort` | Composer: Decrease Effort | Composer | none (no row) | — | MO-03 |
| `composer.effort` | Composer: Effort | Composer | `mod+shift+e` | `!terminalFocus` | MO-03 |
| `composer.increaseEffort` | Composer: Increase Effort | Composer | none (no row) | — | MO-03 |
| `composer.mode` | Composer: Mode | Composer | `mod+shift+a` | `!terminalFocus` | MO-05 |
| `composer.previousWorktree` | Composer: Previous Worktree | Composer | `mod+shift+l` | `!terminalFocus` | GI-03 |
| `composer.sendAlternate` | Composer: Opposite Queue or Steer Action | Composer | `mod+enter` | `composerFocus && turnRunning` | TC-04 |
| `composer.sendAndNewThread` | Composer: Send and Start New Thread | Composer | `mod+alt+enter` | `composerFocus && !draftThreadRoute` | CO-27 (inf.) |
| `composer.sendAndNextThread` | Composer: Send and Go to Next Thread | Composer | `mod+enter` | `composerFocus && !draftThreadRoute && !turnRunning` | TH-36 |
| `composer.sendBackground` | Composer: Start in Background | Composer | `mod+enter` | `composerFocus && draftThreadRoute` | TH-04 |
| `composer.sendBackground` | Composer: Start in Background | Composer | `mod+alt+enter` | `composerFocus && draftThreadRoute` | TH-04 |
| `composer.workspace` | Composer: Workspace | Composer | `mod+shift+x` | `!terminalFocus` | GI-01 |
| `modelPicker.jump.1` | Model Picker: Jump: 1 | Composer | `mod+1` | `modelPickerOpen && isDesktop` | MO-01 |
| `modelPicker.jump.2` | Model Picker: Jump: 2 | Composer | `mod+2` | `modelPickerOpen && isDesktop` | MO-01 |
| `modelPicker.jump.3` | Model Picker: Jump: 3 | Composer | `mod+3` | `modelPickerOpen && isDesktop` | MO-01 |
| `modelPicker.jump.4` | Model Picker: Jump: 4 | Composer | `mod+4` | `modelPickerOpen && isDesktop` | MO-01 |
| `modelPicker.jump.5` | Model Picker: Jump: 5 | Composer | `mod+5` | `modelPickerOpen && isDesktop` | MO-01 |
| `modelPicker.jump.6` | Model Picker: Jump: 6 | Composer | `mod+6` | `modelPickerOpen && isDesktop` | MO-01 |
| `modelPicker.jump.7` | Model Picker: Jump: 7 | Composer | `mod+7` | `modelPickerOpen && isDesktop` | MO-01 |
| `modelPicker.jump.8` | Model Picker: Jump: 8 | Composer | `mod+8` | `modelPickerOpen && isDesktop` | MO-01 |
| `modelPicker.jump.9` | Model Picker: Jump: 9 | Composer | `mod+9` | `modelPickerOpen && isDesktop` | MO-01 |
| `modelPicker.nextProvider` | Model Picker: Next Provider | Composer | `mod+shift+arrowdown` | `modelPickerOpen` | MO-01 |
| `modelPicker.previousProvider` | Model Picker: Previous Provider | Composer | `mod+shift+arrowup` | `modelPickerOpen` | MO-01 |
| `modelPicker.toggle` | Model Picker: Toggle | Composer | `mod+shift+m` | `!terminalFocus` | MO-01 |
| `terminal.close` | Terminal: Close | Terminal | `mod+w` | `terminalFocus` | TE-01 |
| `terminal.new` | Terminal: New | Terminal | `mod+n` | `terminalFocus` | TE-01 |
| `terminal.next` | Terminal: Next | Terminal | `ctrl+alt+]` | `terminalFocus && !isMac` | TE-01 |
| `terminal.next` | Terminal: Next | Terminal | `cmd+shift+]` | `terminalFocus && isMac` | TE-01 |
| `terminal.previous` | Terminal: Previous | Terminal | `ctrl+alt+[` | `terminalFocus && !isMac` | TE-01 |
| `terminal.previous` | Terminal: Previous | Terminal | `cmd+shift+[` | `terminalFocus && isMac` | TE-01 |
| `terminal.split` | Terminal: Split | Terminal | `mod+d` | `terminalFocus` | TE-01 |
| `terminal.splitVertical` | Terminal: Split Vertical | Terminal | `mod+shift+d` | `terminalFocus` | TE-01 |
| `terminal.toggle` | Terminal: Toggle | Terminal | `mod+j` | Always | TE-01 |
| `diff.toggle` | Diff: Toggle | Preview & diff | `mod+d` | `!terminalFocus` | DI-01 |
| `appearance.cycle` | Appearance: Cycle | Appearance | `mod+alt+shift+a` | `!terminalFocus` | ST-06 |
| `theme.select` | Theme: Select | Appearance | `mod+alt+a` | `!terminalFocus` | ST-06 |
| `themeEditor.toggle` | Theme Editor: Toggle | Appearance | `mod+alt+shift+t` | Always | ST-07 |
| `script.dev.run` | Run Script: Dev | Project scripts | none (fixture rule) | — | PJ-08 |
| `script.test.run` | Run Script: Test | Project scripts | none (fixture rule) | — | PJ-08 |
| `threadPanel.toggle` | Thread Panel: Toggle | Other | `mod+shift+b` | `!terminalFocus` | TH-24 |
| `usage.open` | Usage: Toggle | Other | `mod+u` | `!terminalFocus` | US-01 |
| `usage.cost` | Usage: Cost | Other | `c` | `usagePageOpen` | US-01 |
| `usage.tokens` | Usage: Tokens | Other | `t` | `usagePageOpen` | US-01 |
| `usage.limits` | Usage: Limits | Other | `l` | `usagePageOpen` | US-01 |
| `usage.period.day` | Usage: Period: Past 24h | Other | `mod+shift+1` | `usagePageOpen` | US-01 |
| `usage.period.week` | Usage: Period: 7 days | Other | `mod+shift+2` | `usagePageOpen` | US-01 |
| `usage.period.month` | Usage: Period: 30 days | Other | `mod+shift+3` | `usagePageOpen` | US-01 |
| `usage.period.quarter` | Usage: Period: 90 days | Other | `mod+shift+4` | `usagePageOpen` | US-01 |
| `view.reopenClosed` | Reopen Closed Tab | Other | `mod+shift+t` | Always | TH-25 |
| `workspace.focusNext` | Focus Next Workspace Area | Other | `f6` | Always | ST-05 |
| `workspace.focusNext` | Focus Next Workspace Area | Other | `mod+f6` | Always | ST-05 |
| `workspace.focusPrevious` | Focus Previous Workspace Area | Other | `shift+f6` | Always | ST-05 |
| `workspace.focusPrevious` | Focus Previous Workspace Area | Other | `mod+shift+f6` | Always | ST-05 |
