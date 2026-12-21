# Settings pages catalog: definitions: part 1 of 2

Part of [Settings pages catalog: definitions](./settings-pages-catalog-definitions.md).

## General (11)

| Key                                   | Page › Section                | Title                        | Control (kind; options; unit; range)                                                                                                  | Default        | Scope   |
| ------------------------------------- | ----------------------------- | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | -------------- | ------- |
| `notifications.threads`               | General › Notifications       | Thread notifications         | select; `off` "Off", `notifications` "Notifications only", `sound` "Sound only", `notifications-and-sound` "Notifications with sound" | `"off"`        | machine |
| `notifications.inApp`                 | General › Notifications       | In-app notifications         | switch                                                                                                                                | `false`        | machine |
| `sidebar.projectOrder`                | General › Sidebar             | Project order                | select; `updated_at` "Last user message", `created_at` "Created at", `manual` "Manual"                                                | `"updated_at"` | machine |
| `sidebar.workingSection`              | General › Sidebar             | Working section              | switch                                                                                                                                | `true`         | machine |
| `confirmations.threadUnpin`           | General › Confirmations       | Unpin confirmation           | switch                                                                                                                                | `false`        | machine |
| `confirmations.threadArchive`         | General › Confirmations       | Archive confirmation         | switch                                                                                                                                | `false`        | machine |
| `confirmations.threadDelete`          | General › Confirmations       | Delete confirmation          | switch                                                                                                                                | `true`         | machine |
| `confirmations.terminalClose`         | General › Confirmations       | Terminal close confirmation  | switch                                                                                                                                | `true`         | machine |
| `display.usageLimitsShowUsed`         | General › Display             | Show usage consumed          | switch                                                                                                                                | `false`        | machine |
| `display.timestampFormat`             | General › Display             | Time format                  | select; `locale` "System default", `12-hour` "12-hour", `24-hour` "24-hour"                                                           | `"locale"`     | machine |
| `background.keepAwakeWhileAgentsWork` | General › Background activity | Keep awake while agents work | switch                                                                                                                                | `true`         | machine |

## Appearance (19)

| Key                                  | Page › Section          | Title               | Control (kind; options; unit; range)                                                                                                                                                     | Default         | Scope   |
| ------------------------------------ | ----------------------- | ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- | ------- |
| `interface.contrast`                 | Appearance › Interface  | Contrast            | number + on/off switch; unit "%"; 50 to 200; 100 when turned on; `null` = off                                                                                                            | `100`           | machine |
| `interface.glassOpacity`             | Appearance › Interface  | Glass opacity       | number + on/off switch; unit "%"; 40 to 100; 80 when turned on; `null` = off                                                                                                             | `80`            | machine |
| `interface.chatWidth`                | Appearance › Interface  | Chat width          | select; `comfortable` "Comfortable", `wide` "Wide", `full` "Full"                                                                                                                        | `"comfortable"` | machine |
| `interface.htmlPreviewWidth`         | Appearance › Interface  | HTML preview width  | select; `chat` "Match chat", `wide` "Wide", `full` "Full"                                                                                                                                | `"chat"`        | machine |
| `interface.effortDisplay`            | Appearance › Interface  | Effort display      | select; `label` "Word", `bars` "Bars"                                                                                                                                                    | `"label"`       | machine |
| `interface.mathRendering`            | Appearance › Interface  | Render math         | switch                                                                                                                                                                                   | `false`         | machine |
| `interface.panelAnimationDurationMs` | Appearance › Interface  | Panel animations    | number + on/off switch; unit "ms"; 0 to 400; 0 when turned on; `null` = off                                                                                                              | `0`             | machine |
| `interface.persistComposerContext`   | Appearance › Interface  | Composer context    | switch                                                                                                                                                                                   | `false`         | machine |
| `typography.interfaceFamily`         | Appearance › Typography | Interface font      | text; placeholder "SF Pro"                                                                                                                                                               | `""`            | machine |
| `typography.interfaceSize`           | Appearance › Typography | Interface font size | select; `12` "12 px", `13` "13 px", `14` "14 px", `15` "15 px", `16` "16 px", `17` "17 px", `18` "18 px", `19` "19 px", `20` "20 px"                                                     | `"16"`          | machine |
| `typography.promptFamily`            | Appearance › Typography | Prompt font         | text; placeholder "SF Pro"                                                                                                                                                               | `""`            | machine |
| `typography.promptSize`              | Appearance › Typography | Prompt font size    | select; `12` "12 px", `13` "13 px", `14` "14 px", `15` "15 px", `16` "16 px", `17` "17 px", `18` "18 px", `19` "19 px", `20` "20 px"                                                     | `"14"`          | machine |
| `typography.codeFamily`              | Appearance › Typography | Code font           | text; placeholder "SF Mono"                                                                                                                                                              | `""`            | machine |
| `typography.codeSize`                | Appearance › Typography | Code font size      | select; `10` "10 px", `11` "11 px", `12` "12 px", `13` "13 px", `14` "14 px", `15` "15 px", `16` "16 px", `17` "17 px", `18` "18 px"                                                     | `"13"`          | machine |
| `typography.terminalFamily`          | Appearance › Typography | Terminal font       | text; placeholder "SF Mono"                                                                                                                                                              | `""`            | machine |
| `typography.terminalSize`            | Appearance › Typography | Terminal font size  | select; `8` "8 px", `9` "9 px", `10` "10 px", `11` "11 px", `12` "12 px", `13` "13 px", `14` "14 px", `15` "15 px", `16` "16 px", `17` "17 px", `18` "18 px", `19` "19 px", `20` "20 px" | `"12"`          | machine |
| `typography.wordWrap`                | Appearance › Typography | Word wrap           | switch                                                                                                                                                                                   | `true`          | machine |
| `typography.separateFonts`           | Appearance › Typography | Separate fonts      | switch                                                                                                                                                                                   | `false`         | machine |
| `typography.fontSmoothing`           | Appearance › Typography | Font smoothing      | switch                                                                                                                                                                                   | `true`          | machine |

## Chat (6)

| Key                              | Page › Section                  | Title                            | Control (kind; options; unit; range)                                                                             | Default     | Scope   |
| -------------------------------- | ------------------------------- | -------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ----------- | ------- |
| `composer.richText`              | Chat › Composer                 | Rich text composer               | switch                                                                                                           | `true`      | machine |
| `composer.sendShortcut`          | Chat › Composer                 | Send shortcut                    | select; `enter` "Enter", `mod-enter-multiline` "⌘ + Enter for multiline prompts", `mod-enter` "⌘ + Enter always" | `"enter"`   | machine |
| `composer.showSkillsInSlashMenu` | Chat › Composer                 | Show skills in slash menu        | switch                                                                                                           | `true`      | machine |
| `followUps.behavior`             | Chat › Follow-ups               | Follow-up behavior               | select; `queue` "Queue", `steer` "Steer"                                                                         | `"steer"`   | machine |
| `sideThreads.openTarget`         | Chat › Subagents and side chats | Open subagents and side chats in | select; `panel` "Side panel", `main` "Main view"                                                                 | `"panel"`   | machine |
| `activity.toolCallVisibility`    | Chat › Activity                 | Tool calls in chat               | select; `showAll` "Show all", `hideSuccessful` "Hide successful", `hideAll` "Hide all", `zen` "Zen"              | `"showAll"` | machine |

## Diffs & pull requests (5)

| Key                      | Page › Section                        | Title                                                         | Control (kind; options; unit; range)                             | Default       | Scope   |
| ------------------------ | ------------------------------------- | ------------------------------------------------------------- | ---------------------------------------------------------------- | ------------- | ------- |
| `diffs.layout`           | Diffs & pull requests › Diffs         | Diff layout                                                   | select; `stacked` "Stacked", `split` "Split"                     | `"stacked"`   | machine |
| `diffs.ignoreWhitespace` | Diffs & pull requests › Diffs         | Hide whitespace changes                                       | switch                                                           | `true`        | machine |
| `diffs.fileState`        | Diffs & pull requests › Diffs         | Default diff file state                                       | select; `expanded` "Expanded", `collapsed` "Collapsed"           | `"collapsed"` | machine |
| `diffs.colorScheme`      | Diffs & pull requests › Diffs         | Diff colors                                                   | select; `red-green` "Red & green", `blue-orange` "Blue & orange" | `"red-green"` | machine |
| `panels.proactive`       | Diffs & pull requests › Pull requests | Open subagents, pull requests, and changes panels proactively | switch                                                           | `false`       | machine |

## Harnesses (6)

| Key                                      | Page › Section       | Title                 | Control (kind; options; unit; range)                   | Default       | Scope           |
| ---------------------------------------- | -------------------- | --------------------- | ------------------------------------------------------ | ------------- | --------------- |
| `harnesses.accounts.codex.enabled`       | Harnesses › Accounts | Codex                 | switch                                                 | `true`        | machine+Project |
| `harnesses.accounts.claude.enabled`      | Harnesses › Accounts | Claude                | switch                                                 | `true`        | machine+Project |
| `harnesses.accounts.claude-work.enabled` | Harnesses › Accounts | Claude · Work         | switch                                                 | `true`        | machine+Project |
| `harnesses.accounts.cursor.enabled`      | Harnesses › Accounts | Cursor                | switch                                                 | `true`        | machine+Project |
| `harnesses.idleCompaction`               | Harnesses › Advanced | Compact idle threads  | select; `on-return` "When you return", `never` "Never" | `"on-return"` | machine         |
| `harnesses.updateChecks`                 | Harnesses › Advanced | Harness update checks | switch                                                 | `true`        | machine         |

## Threads (19)

| Key                               | Page › Section         | Title                   | Control (kind; options; unit; range) | Default | Scope   |
| --------------------------------- | ---------------------- | ----------------------- | ------------------------------------ | ------- | ------- |
| `threads.addProjectBaseDirectory` | Threads › New projects | Add project starts in   | text; placeholder "~/"               | `""`    | machine |
| `threads.ghqCloneLayout`          | Threads › New projects | Clone into host folders | switch                               | `false` | machine |
