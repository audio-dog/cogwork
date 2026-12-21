## Page 3: Chat

Route: `apps/web/src/routes/_chat.settings.chat.tsx`. Panel: `ChatSettingsPanel` (`SP:1285`). `{mod}` in a template is "⌘" on macOS and "Ctrl" on other systems (`SP:1288`).

### Section 3.1: Composer

| Row title (exact t3code words) | Description (exact words)                                                          | Control (kind; options with their labels; default)                                                                                                                         | t3code setting key        | Project can override (yes/no) | Feature ID | Answer (In/Later/Never/Out) | Proposal (Add/Defer/Reject) | Source (file:line) |
| ------------------------------ | ---------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- | ----------------------------- | ---------- | --------------------------- | --------------------------- | ------------------ |
| Rich text composer             | "Show formatted Markdown as you type."                                             | Switch. Default: on (`con:555`).                                                                                                                                           | `composerRichTextEnabled` | no                            | CO-01      | In                          | Add                         | `SP:1303`          |
| Send shortcut                  | "Choose when Enter sends a prompt or inserts a new line"                           | Select. "Enter", "`{mod}` + Enter for multiline prompts", "`{mod}` + Enter always" (`SP:1289-1296`). The selected item shows a check icon. Default: Enter (`con:556-558`). | `sendShortcut`            | no                            | CO-22      | In                          | Add                         | `SP:1329`          |
| Show skills in slash menu      | "Also include skills in the / command menu. Skills always appear when you type $." | Switch. Default: on (`con:566`).                                                                                                                                           | `showSkillsInSlashMenu`   | no                            | MS-06      | In                          | Add                         | `SP:1376`          |

- Section title: "Composer" (`SP:1302`). No section description. No header action.
- "Show skills in slash menu" is in the "Advanced" fold (`SP:1375`).

### Section 3.2: Follow-ups

| Row title (exact t3code words) | Description (exact words)                             | Control (kind; options with their labels; default)        | t3code setting key | Project can override (yes/no) | Feature ID | Answer (In/Later/Never/Out) | Proposal (Add/Defer/Reject) | Source (file:line) |
| ------------------------------ | ----------------------------------------------------- | --------------------------------------------------------- | ------------------ | ----------------------------- | ---------- | --------------------------- | --------------------------- | ------------------ |
| Follow-up behavior             | One of three templates. See the list below the table. | Select. "Queue", "Steer". Default: Steer (`con:559-561`). | `followUpBehavior` | no                            | TC-04      | In                          | Add                         | `SP:1405`          |

- Section title: "Follow-ups" (`SP:1404`). No section description. No header action.
- The description changes with the value of "Send shortcut" (`SP:1407-1413`):
  - Enter: "Queue follow-ups while the agent runs or steer the current run. Press `{mod}` + Enter to do the opposite for one message."
  - `{mod}` + Enter for multiline prompts: "Queue follow-ups while the agent runs or steer the current run. Press `{mod}` + Enter for single-line prompts or `{mod}` + Shift + Enter for multiline prompts to do the opposite for one message."
  - `{mod}` + Enter always: "Queue follow-ups while the agent runs or steer the current run. Press `{mod}` + Shift + Enter to do the opposite for one message."

### Section 3.3: Subagents and side chats

| Row title (exact t3code words)   | Description (exact words)                           | Control (kind; options with their labels; default)                  | t3code setting key     | Project can override (yes/no) | Feature ID | Answer (In/Later/Never/Out) | Proposal (Add/Defer/Reject) | Source (file:line) |
| -------------------------------- | --------------------------------------------------- | ------------------------------------------------------------------- | ---------------------- | ----------------------------- | ---------- | --------------------------- | --------------------------- | ------------------ |
| Open subagents and side chats in | One of two templates. See the list below the table. | Select. "Side panel", "Main view". Default: Side panel (`con:341`). | `sideThreadOpenTarget` | no                            | ST-12      | In                          | Add                         | `SP:1458`          |

- Section title: "Subagents and side chats" (`SP:1457`). No section description. No header action.
- The description changes with the value (`SP:1461-1463`):
  - Side panel: "Where a click opens a subagent, a side chat, or a thread on a linked environment. `{mod}`-click or middle-click opens it in the main view instead."
  - Main view: "Where a click opens a subagent, a side chat, or a thread on a linked environment. `{mod}`-click or middle-click opens it in the side panel instead."
- The words "or a thread on a linked environment" serve RM-06, Out (map). The Cogwork text must not have them.

### Section 3.4: Activity

| Row title (exact t3code words) | Description (exact words)                                                                                                                                        | Control (kind; options with their labels; default)                                                            | t3code setting key   | Project can override (yes/no) | Feature ID | Answer (In/Later/Never/Out) | Proposal (Add/Defer/Reject) | Source (file:line) |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | -------------------- | ----------------------------- | ---------- | --------------------------- | --------------------------- | ------------------ |
| Tool calls in chat             | "Hide the commands, edits, and searches agents run. Hide successful keeps failures. Zen shows only final answers. Approvals, questions, and errors always show." | Select. "Show all", "Hide successful", "Hide all", "Zen" (`SP:1520-1525`). Default: Show all (`con:574-576`). | `toolCallVisibility` | no                            | SH-05      | In                          | Add                         | `SP:1536`          |

- Section title: "Activity" (`SP:1508`). No section description. No header action.

### Section 3.5: Screen reader

| Row title (exact t3code words) | Description (exact words)                                                                                                                                                                             | Control (kind; options with their labels; default)                                                                 | t3code setting key          | Project can override (yes/no) | Feature ID | Answer (In/Later/Never/Out) | Proposal (Add/Defer/Reject) | Source (file:line) |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | --------------------------- | ----------------------------- | ---------- | --------------------------- | --------------------------- | ------------------ |
| Screen reader announcements    | "What a screen reader hears from the open thread: a turn starting, needing you, and ending. Status and messages adds what the agent writes before its last message. Everything adds each step."       | Select. "Status only", "Status and messages", "Everything" (`SP:1574-1578`). Default: Status only (`con:577-579`). | `screenReaderAnnouncements` | no                            | ST-20      | Later                       | Defer                       | `SP:1589`          |
| Screen reader window title     | "Start the window title with the thread's status, like Needs approval, and its name, so screen readers read them first when you switch apps. Taskbars, shared screens, and time trackers see it too." | Switch. Default: off (`con:580`).                                                                                  | `screenReaderWindowTitle`   | no                            | ST-20      | Later                       | Defer                       | `SP:1642`          |

- Section title: "Screen reader" (`SP:1512`). No section description. No header action.
- With the two rows deferred, the section has no rows. The prototype does not show the section.
