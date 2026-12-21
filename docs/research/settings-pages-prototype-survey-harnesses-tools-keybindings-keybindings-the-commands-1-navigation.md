# The commands: part 1 of 2

Part of [The commands](./settings-pages-prototype-survey-harnesses-tools-keybindings-keybindings-the-commands.md).

#### 1. Navigation

| Command id                   | Label (exact)                   | Group      | Default key(s) | when                               | Feature ID   | Answer | Proposal |
| ---------------------------- | ------------------------------- | ---------- | -------------- | ---------------------------------- | ------------ | ------ | -------- |
| `commandPalette.toggle`      | "Command Palette: Toggle"       | Navigation | `mod+k`        | `!terminalFocus`                   | ST-04        | In     | Add      |
| `editor.openFavorite`        | "Editor: Open Favorite"         | Navigation | `mod+o`        | (none)                             | GI-15        | In     | Add      |
| `filePicker.toggle`          | "File Picker: Toggle"           | Navigation | `mod+p`        | `!terminalFocus`                   | DI-06        | In     | Add      |
| `navigation.back`            | "Navigation: Back"              | Navigation | `mod+[`        | `!terminalFocus`                   | TH-29        | In     | Add      |
| `navigation.forward`         | "Navigation: Forward"           | Navigation | `mod+]`        | `!terminalFocus`                   | TH-29        | In     | Add      |
| `projectSearch.toggle`       | "Project Search: Toggle"        | Navigation | `mod+shift+f`  | `!terminalFocus`                   | SH-03        | In     | Add      |
| `rightPanel.close`           | "Right Panel: Close"            | Navigation | `mod+w`        | `!terminalFocus`                   | TH-25        | In     | Add      |
| `rightPanel.new`             | "Right Panel: New"              | Navigation | `mod+t`        | `rightPanelOpen && !terminalFocus` | TH-25        | In     | Add      |
| `rightPanel.toggle`          | "Right Panel: Toggle"           | Navigation | `mod+alt+b`    | (none)                             | TH-25        | In     | Add      |
| `rightPanel.toggleMaximized` | "Right Panel: Toggle Maximized" | Navigation | `mod+alt+e`    | (none)                             | TH-25 (inf.) | In     | Add      |
| `sidebar.toggle`             | "Sidebar: Toggle"               | Navigation | `mod+b`        | (none)                             | TH-09        | In     | Add      |

#### 2. Threads

| Command id                                 | Label (exact)                       | Group   | Default key(s)                             | when                                                                                                                        | Feature ID          | Answer    | Proposal |
| ------------------------------------------ | ----------------------------------- | ------- | ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------- | ------------------- | --------- | -------- |
| `chat.find`                                | "Chat: Find"                        | Threads | `mod+f`                                    | `!terminalFocus && !previewFocus`                                                                                           | SH-02               | In        | Add      |
| `chat.new`                                 | "Chat: New"                         | Threads | `mod+n`; `mod+shift+o` (two rows)          | `!terminalFocus` (each)                                                                                                     | TH-01               | In        | Add      |
| `chat.newLocal`                            | "Chat: New Local"                   | Threads | `mod+shift+n`                              | `!terminalFocus`                                                                                                            | TH-01, GI-01 (inf.) | In        | Add      |
| `chat.newWithoutProject`                   | "Chat: New Without Project"         | Threads | `mod+alt+n`                                | `!terminalFocus`                                                                                                            | TH-02               | In        | Add      |
| `pullRequest.copyNumber`                   | "Pull Request: Copy Number"         | Threads | `mod+shift+k`                              | `!terminalFocus`                                                                                                            | SH-10 (inf.)        | Out (map) | Reject   |
| `thread.copyReference`                     | "Pull Request: Copy Link or Thread" | Threads | `mod+shift+c`                              | `!terminalFocus`                                                                                                            | SH-10               | In        | Add      |
| `thread.editQueuedMessage`                 | "Queue: Edit Last Queued Message"   | Threads | `alt+arrowup`                              | `composerFocus`                                                                                                             | TC-05               | In        | Add      |
| `thread.jump.1` to `thread.jump.9` (9 ids) | "Thread: Jump: {n}"                 | Threads | `mod+1` to `mod+9`                         | `!modelPickerOpen && isDesktop`                                                                                             | TH-29               | In        | Add      |
| `thread.next`                              | "Thread: Next"                      | Threads | `mod+shift+]`                              | (none)                                                                                                                      | TH-29               | In        | Add      |
| `thread.pin`                               | "Thread: Pin"                       | Threads | `mod+shift+p`                              | `!terminalFocus`                                                                                                            | TH-10               | In        | Add      |
| `thread.previous`                          | "Thread: Previous"                  | Threads | `mod+shift+[`                              | (none)                                                                                                                      | TH-29               | In        | Add      |
| `thread.regenerateTitle`                   | "Thread: Regenerate Title"          | Threads | none (no row)                              | —                                                                                                                           | TH-12               | In        | Add      |
| `thread.settle`                            | "Thread: Settle"                    | Threads | `mod+shift+s`                              | `!terminalFocus`                                                                                                            | TH-15               | In        | Add      |
| `thread.steerQueuedMessage`                | "Queue: Send First Queued Message"  | Threads | `mod+shift+enter`; `ctrl+enter` (two rows) | `!terminalFocus`; `!terminalFocus && (!editableFocus \|\| composerFocus) && (isMac \|\| !composerFocus \|\| composerEmpty)` | TC-05               | In        | Add      |
| `thread.stop`                              | "Thread: Stop"                      | Threads | none (no row)                              | —                                                                                                                           | TC-06               | In        | Add      |
| `thread.undo`                              | "Thread: Undo"                      | Threads | `mod+z`                                    | `!terminalFocus && !editableFocus`                                                                                          | TH-11               | In        | Add      |

- `pullRequest.copyNumber` works in the pull request detail panel of t3code. [S] `apps/web/src/components/pullRequest/PullRequestDetailPanel.tsx:704`. Pull request review in the app is out of scope.
- `thread.copyReference` copies the URL of the open pull request, or a thread link when no pull request is open. [D] `doc:31`. The label needs new words in Cogwork, because the pull request part is out of scope.

#### 3. Composer

| Command id                                           | Label (exact)                              | Group    | Default key(s)                          | when                                                 | Feature ID   | Answer    | Proposal |
| ---------------------------------------------------- | ------------------------------------------ | -------- | --------------------------------------- | ---------------------------------------------------- | ------------ | --------- | -------- |
| `composer.branch`                                    | "Composer: Branch"                         | Composer | `mod+shift+g`                           | `!terminalFocus`                                     | GI-02        | In        | Add      |
| `composer.cycleHost`                                 | "Composer: Cycle Host"                     | Composer | none (no row)                           | —                                                    | RM-04        | Out (map) | Reject   |
| `composer.decreaseEffort`                            | "Composer: Decrease Effort"                | Composer | none (no row)                           | —                                                    | MO-03        | In        | Add      |
| `composer.dictation`                                 | "Composer: Start or Finish Dictation"      | Composer | `mod+shift+d`                           | `!terminalFocus`                                     | CO-17        | Later     | Defer    |
| `composer.effort`                                    | "Composer: Effort"                         | Composer | `mod+shift+e`                           | `!terminalFocus`                                     | MO-03        | In        | Add      |
| `composer.host`                                      | "Composer: Host"                           | Composer | `mod+shift+h`                           | `!terminalFocus`                                     | RM-04        | Out (map) | Reject   |
| `composer.increaseEffort`                            | "Composer: Increase Effort"                | Composer | none (no row)                           | —                                                    | MO-03        | In        | Add      |
| `composer.mode`                                      | "Composer: Mode"                           | Composer | `mod+shift+a`                           | `!terminalFocus`                                     | MO-05        | In        | Add      |
| `composer.previousWorktree`                          | "Composer: Previous Worktree"              | Composer | `mod+shift+l`                           | `!terminalFocus`                                     | GI-03        | In        | Add      |
| `composer.sendAlternate`                             | "Composer: Opposite Queue or Steer Action" | Composer | `mod+enter`                             | `composerFocus && turnRunning`                       | TC-04        | In        | Add      |
| `composer.sendAndNewThread`                          | "Composer: Send and Start New Thread"      | Composer | `mod+alt+enter`                         | `composerFocus && !draftThreadRoute`                 | CO-27 (inf.) | In        | Add      |
| `composer.sendAndNextThread`                         | "Composer: Send and Go to Next Thread"     | Composer | `mod+enter`                             | `composerFocus && !draftThreadRoute && !turnRunning` | TH-36        | In        | Add      |
| `composer.sendBackground`                            | "Composer: Start in Background"            | Composer | `mod+enter`; `mod+alt+enter` (two rows) | `composerFocus && draftThreadRoute` (each)           | TH-04        | In        | Add      |
| `composer.stash`                                     | "Composer: Stash"                          | Composer | `mod+s`                                 | `!terminalFocus`                                     | CO-16        | Later     | Defer    |
| `composer.workspace`                                 | "Composer: Workspace"                      | Composer | `mod+shift+x`                           | `!terminalFocus`                                     | GI-01        | In        | Add      |
| `modelPicker.jump.1` to `modelPicker.jump.9` (9 ids) | "Model Picker: Jump: {n}"                  | Composer | `mod+1` to `mod+9`                      | `modelPickerOpen && isDesktop`                       | MO-01        | In        | Add      |
| `modelPicker.nextProvider`                           | "Model Picker: Next Provider"              | Composer | `mod+shift+arrowdown`                   | `modelPickerOpen`                                    | MO-01        | In        | Add      |
| `modelPicker.previousProvider`                       | "Model Picker: Previous Provider"          | Composer | `mod+shift+arrowup`                     | `modelPickerOpen`                                    | MO-01        | In        | Add      |
| `modelPicker.toggle`                                 | "Model Picker: Toggle"                     | Composer | `mod+shift+m`                           | `!terminalFocus`                                     | MO-01        | In        | Add      |

- Cogwork change: HA-01. The labels "Model Picker: Next Provider" and "Model Picker: Previous Provider" use the word "Provider". The Cogwork word is not decided for this label.
- `composer.dictation` and `terminal.splitVertical` have the same default key, with opposite conditions (`!terminalFocus` and `terminalFocus`). The page shows no conflict for them, because the two texts differ and no one is empty. [S] `KL:228-233`.

#### 4. Terminal

| Command id               | Label (exact)              | Group    | Default key(s)                         | when                                                | Feature ID | Answer | Proposal |
| ------------------------ | -------------------------- | -------- | -------------------------------------- | --------------------------------------------------- | ---------- | ------ | -------- |
| `terminal.close`         | "Terminal: Close"          | Terminal | `mod+w`                                | `terminalFocus`                                     | TE-01      | In     | Add      |
| `terminal.new`           | "Terminal: New"            | Terminal | `mod+n`                                | `terminalFocus`                                     | TE-01      | In     | Add      |
| `terminal.next`          | "Terminal: Next"           | Terminal | `cmd+shift+]`; `ctrl+alt+]` (two rows) | `terminalFocus && isMac`; `terminalFocus && !isMac` | TE-01      | In     | Add      |
| `terminal.previous`      | "Terminal: Previous"       | Terminal | `cmd+shift+[`; `ctrl+alt+[` (two rows) | `terminalFocus && isMac`; `terminalFocus && !isMac` | TE-01      | In     | Add      |
| `terminal.split`         | "Terminal: Split"          | Terminal | `mod+d`                                | `terminalFocus`                                     | TE-01      | In     | Add      |
| `terminal.splitVertical` | "Terminal: Split Vertical" | Terminal | `mod+shift+d`                          | `terminalFocus`                                     | TE-01      | In     | Add      |
| `terminal.toggle`        | "Terminal: Toggle"         | Terminal | `mod+j`                                | (none)                                              | TE-01      | In     | Add      |

- The two rows of `terminal.next` and of `terminal.previous` both show on each system. The condition `isMac` selects the one that works. [S] `sh/kb:80-81`, `:147-148`.

#### 5. Preview & diff

| Command id          | Label (exact)           | Group          | Default key(s) | when             | Feature ID | Answer | Proposal |
| ------------------- | ----------------------- | -------------- | -------------- | ---------------- | ---------- | ------ | -------- |
| `diff.toggle`       | "Diff: Toggle"          | Preview & diff | `mod+d`        | `!terminalFocus` | DI-01      | In     | Add      |
| `preview.find`      | "Preview: Find on Page" | Preview & diff | `mod+f`        | `previewFocus`   | BR-01      | Later  | Defer    |
| `preview.focusUrl`  | "Preview: Focus URL"    | Preview & diff | `mod+l`        | `previewFocus`   | BR-01      | Later  | Defer    |
| `preview.refresh`   | "Preview: Refresh"      | Preview & diff | `mod+r`        | `previewFocus`   | BR-01      | Later  | Defer    |
| `preview.resetZoom` | "Preview: Reset Zoom"   | Preview & diff | `mod+0`        | `previewFocus`   | BR-01      | Later  | Defer    |
| `preview.toggle`    | "Preview: Toggle"       | Preview & diff | `mod+shift+j`  | (none)           | BR-01      | Later  | Defer    |
