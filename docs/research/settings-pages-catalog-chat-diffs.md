# Settings pages catalog: Chat, Diffs & pull requests

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

Notes for the reader:

- Short forms in the Source column. `SP` = t3code `apps/web/src/components/settings/SettingsPanels.tsx`. `P:` = a prototype file in `apps/desktop/src/renderer/src/components/`, without the prefix `settings-prototype-`.
- The two pages have no Project selector. Each setting is for the machine only.
- The shared parts are in the frame catalog (`settings-pages-catalog-frame*.md`): page heading SP-FR-64, no Project picker SP-FR-69, section SP-FR-76, row SP-FR-84 to SP-FR-93, switch SP-FR-97, select SP-FR-98 to SP-FR-100, reset SP-FR-109 to SP-FR-113, read-only state SP-FR-116 and SP-FR-117, "Advanced" fold SP-FR-120 to SP-FR-123, problems SP-FR-131 to SP-FR-146 (display A: banner and row text), search jump SP-FR-58 to SP-FR-63. The build needs SP-FR-207, SP-FR-214 and SP-FR-216 apply here too.
- Settled on 2026-12-18: the words of set A (SP-D15) and problem display A (SP-D16). This file has no row for a rejected variant.
- `{mod}` is "⌘" on macOS and "Ctrl" on each other system.
- State W: the control works, and the prototype keeps the value in its model of `settings.jsonc`. No setting changes the chat or the diff view.

## Chat

The page heading is "Chat". Sections in sequence: "Composer", "Follow-ups", "Subagents and side chats", "Activity".

### Composer

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-CH-1 | Section heading | "Composer" | No description. No action. | not a setting | CO-01 | `SP:1302` (`P:page-chat-data.ts`) | W |
| SP-CH-2 | Row with a switch | Title: "Rich text composer". Description: "Show formatted Markdown as you type." | Default on. Search words: "composer rich text tiptap bold italic markdown styled wysiwyg". | `composer.richText`: boolean. Default `true`. machine | CO-01 | `SP:1303` | W |
| SP-CH-3 | Row with a select | Title: "Send shortcut". Description: "Choose when Enter sends a prompt or inserts a new line" (no full stop). Options: "Enter", "{mod} + Enter for multiline prompts", "{mod} + Enter always" | Default "Enter". The trigger is as wide as its text, and not wider than the row. A change also changes the description of "Follow-up behavior" (SP-CH-8). Search words: "enter return command ctrl multiline prompt new line composer". | `composer.sendShortcut`: `enter` \| `mod-enter-multiline` \| `mod-enter`. Default `enter`. machine | CO-22 | `SP:1329` | W |
| SP-CH-4 | "Advanced" fold of the section | "Advanced" | SP-FR-120 to SP-FR-123. It holds one row, SP-CH-5. It is the last line of the box "Composer", after "Send shortcut". A search jump to that row opens it. | not a setting | ST-11 | `SP:1375` (`P:page-chat.tsx`) | W |
| SP-CH-5 | Advanced › row with a switch | Title: "Show skills in slash menu". Description: "Also include skills in the / command menu. Skills always appear when you type $." | Default on. Search words: "command menu dollar $ slash /". | `composer.showSkillsInSlashMenu`: boolean. Default `true`. machine | MS-06 | `SP:1376` | W |

### Follow-ups

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-CH-6 | Section heading | "Follow-ups" | No description. No action. The section has one row. | not a setting | TC-04 | `SP:1404` | W |
| SP-CH-7 | Row with a select | Title: "Follow-up behavior". Options: "Queue", "Steer" | Default "Steer". The trigger is as wide as its text. The page makes this row by hand, because its description follows a different setting. Its reset button has the tooltip "Reset to default" and the aria label "Reset Follow-up behavior to default", and shows when the file holds the key. Search words: "queue steer running turn send default behavior composer". | `followUps.behavior`: `queue` \| `steer`. Default `steer`. machine | TC-04 | `SP:1405` (`P:page-chat.tsx` `FollowUpBehaviorRow`) | W |
| SP-CH-8 | Description of "Follow-up behavior": three forms | "Send shortcut" = "Enter": "Queue follow-ups while the agent runs or steer the current run. Press {mod} + Enter to do the opposite for one message." "Send shortcut" = "{mod} + Enter for multiline prompts": "Queue follow-ups while the agent runs or steer the current run. Press {mod} + Enter for single-line prompts or {mod} + Shift + Enter for multiline prompts to do the opposite for one message." "Send shortcut" = "{mod} + Enter always": "Queue follow-ups while the agent runs or steer the current run. Press {mod} + Shift + Enter to do the opposite for one message." | The text changes at once when the person changes "Send shortcut". It does not change with the value of the row. When "Send shortcut" has no form in this list, the form for "Enter" shows. | not a setting | TC-04, CO-22 | `SP:1407-1413` (`P:page-chat-data.ts` `followUpDescriptionBySendShortcut`) | W |

### Subagents and side chats

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-CH-9 | Section heading | "Subagents and side chats" | No description. No action. The section has one row. | not a setting | ST-12 | `SP:1457` | W |
| SP-CH-10 | Row with a select | Title: "Open subagents and side chats in". Options: "Side panel", "Main view" | Default "Side panel". The trigger is as wide as its text. Search words: "subagent side chat click right panel side panel main view command ctrl middle click". | `sideThreads.openTarget`: `panel` \| `main`. Default `panel`. machine | ST-12 | `SP:1458` | W |
| SP-CH-11 | Description of the row: two forms | Value "Side panel": "Where a click opens a subagent or a side chat. {mod}-click or middle-click opens it in the main view instead." Value "Main view": "Where a click opens a subagent or a side chat. {mod}-click or middle-click opens it in the side panel instead." | The text changes at once with the value of the row. | not a setting | ST-12 | `SP:1461-1463` | W |

### Activity

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-CH-12 | Section heading | "Activity" | No description. No action. The section has one row. | not a setting | SH-05 | `SP:1508` | W |
| SP-CH-13 | Row with a select | Title: "Tool calls in chat". Description: "Hide the commands, edits, and searches agents run. Hide successful keeps failures. Zen shows only final answers. Approvals, questions, and errors always show." Options: "Show all", "Hide successful", "Hide all", "Zen" | Default "Show all". Trigger width 10rem (full width on a narrow window). Search words: "hide tool calls commands edits searches work log activity quiet chat zen final answers only". | `activity.toolCallVisibility`: `showAll` \| `hideSuccessful` \| `hideAll` \| `zen`. Default `showAll`. machine | SH-05 | `SP:1536` | W |

## Diffs & pull requests

The page heading is "Diffs & pull requests". Sections in sequence: "Diffs", "Pull requests".

### Diffs

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-DI-1 | Section heading | "Diffs" | No description. No action. | not a setting | DI-03 | `SP:1736` (`P:page-diffs-data.ts`) | W |
| SP-DI-2 | Row with a select | Title: "Diff layout". Description: "Show diffs stacked or side by side. The toggle in the diff toolbar changes this too." Options: "Stacked", "Split" | Default "Stacked". Trigger width 10rem (full width on a narrow window). Search words: "stacked split side by side unified inline view". | `diffs.layout`: `stacked` \| `split`. Default `stacked`. machine | DI-03 | `SP:1737` | W |
| SP-DI-3 | Row with a switch | Title: "Hide whitespace changes". Description: "Set whether the diff panel ignores whitespace-only edits by default." Aria label of the switch: "Hide whitespace changes by default" | Default on. Search words: "diff ignore spaces edits default". | `diffs.ignoreWhitespace`: boolean. Default `true`. machine | DI-03 | `SP:1771` | W |
| SP-DI-4 | Row with a select | Title: "Default diff file state". Description: "Start with files expanded or collapsed when opening diffs." Options: "Expanded", "Collapsed" | Default "Collapsed". Trigger width 10rem. Search words: "collapsed expanded collapse expand files". | `diffs.fileState`: `expanded` \| `collapsed`. Default `collapsed`. machine | DI-03 | `SP:1796` | W |
| SP-DI-5 | Row "Diff colors" | Title: "Diff colors". Description: "Choose colors for additions and deletions, including change counts." | A row with the select SP-DI-6. Search words: "red green blue orange additions deletions changes counts palette colorblind". | `diffs.colorScheme`: `red-green` \| `blue-orange`. Default `red-green`. machine | DI-03 | `SP:1674` (`P:page-diffs.tsx` `DiffColorsControl`) | W |
| SP-DI-6 | Select of "Diff colors", closed | Two color dots, then "Red & green" or "Blue & orange" (without "(default)"). Aria label: "Diff colors" | Trigger width 10rem (full width on a narrow window). The list is as SP-FR-99: it aligns with the end of the trigger and is as wide as the trigger or wider. The dots in the trigger have the same sequence as in the list item of the value. With a value that is not one of the two, no dots show. The row obeys the read-only rule SP-FR-116. The dots are 8px circles with a gap of 4px, hidden from screen readers. | see SP-DI-5 | DI-03 | `SP:1674` | W |
| SP-DI-7 | List item 1 of "Diff colors" | Two dots, then "Red & green (default)" | Dots from left to right: red (the deletion color), green (the addition color). The prototype uses fixed colors: Tailwind `red-500` and `green-500`. | value `red-green` | DI-03 | `SP:1697-1707` | W |
| SP-DI-8 | List item 2 of "Diff colors" | Two dots, then "Blue & orange" | Dots from left to right: blue (the addition color), orange (the deletion color). The sequence is the opposite of item 1, so that it agrees with the words. Fixed colors: `blue-500` and `orange-500`. | value `blue-orange` | DI-03 | `SP:1697-1707` | W |

### Pull requests

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-DI-9 | Section heading | "Pull requests" | No description. No action. The section has one row. | not a setting | DI-03 | `SP:1843` | W |
| SP-DI-10 | Row with a switch | Title: "Open subagents, pull requests, and changes panels proactively". Description: "Open active subagents and linked pull requests first. Otherwise, open Changes for edits to at least 3 files or 50 lines." | Default off. The title is long: it wraps in the text column of the row. Search words: "proactive automatically open subagents agents diff pull request pr right panel agent completion". | `panels.proactive`: boolean. Default `false`. machine | DI-03 | `SP:1844` | W |

## The build must also make (not in the prototype)

| ID | What | Why it is not in the prototype | Source |
| --- | --- | --- | --- |
| SP-CH-14 | The real effect of each Chat setting. `composer.richText`: the composer shows formatted Markdown, or plain text. `composer.sendShortcut`: which key sends a prompt and which key makes a new line. `composer.showSkillsInSlashMenu`: Skills in the "/" menu (they always show for "$"). `followUps.behavior`: a message that the person sends while the agent runs goes to the queue, or steers the run; the key of SP-CH-8 does the opposite for one message. `sideThreads.openTarget`: where a click opens a subagent or a side chat; {mod}-click and middle-click open it in the other place. `activity.toolCallVisibility`: which tool calls the timeline shows; approvals, questions and errors always show. | The prototype changes only its file model. | `SP:1285-1660` |
| SP-CH-15 | "Send shortcut" changes three keybindings (send, new line, the opposite follow-up). The Keybindings page must show the result, and the two pages must not disagree. | The two pages do not talk to each other in the prototype. | `settings-pages-prototype-survey-harnesses-tools-keybindings-keybindings-the-send-shortcut-changes-three-bindings.md` |
| SP-CH-16 | The read-only rule (SP-FR-116, SP-FR-117) and the warning text of a problem (SP-FR-146) for "Follow-up behavior". In the prototype this row stays active when `settings.jsonc` does not parse, its reset button still shows then, and it shows no warning text for a bad value (the banner shows the problem). | The builder made the row by hand, for the description that changes. | Cogwork (`P:page-chat.tsx`) |
| SP-CH-17 | A selected mark in the list of "Send shortcut". t3code shows a check icon in the item. The Select of `@cogwork/ui` has its own mark: confirm that it shows. | Not a difference in the code of the page. | `SP:1289-1296` |
| SP-DI-11 | The real effect of each Diffs setting. `diffs.layout`: stacked or split in each diff view, and the toggle in the diff toolbar writes the same key, so the row changes while the page is open. `diffs.ignoreWhitespace` and `diffs.fileState`: the start state of the diff panel. `diffs.colorScheme`: the colors of additions and deletions in diffs and in change counts, in each place of the app. `panels.proactive`: when a turn ends, open the panel of active subagents or of the linked pull request first; if there is none, open Changes when the edits are 3 files or more, or 50 lines or more. | The prototype changes only its file model. | `SP:1727-1870` |
| SP-CH-21 | The key names in the description of "Follow-up behavior" (SP-CH-8) and in the options of "Send shortcut" are fixed text. The build must show them with the key formatter of the Keybindings page (TanStack Hotkeys `formatForDisplay`, SP-D3), and must say what the description shows after a person changed these keybindings by hand on the Keybindings page. | Fixed text in the prototype. | `SP:1288`, `/tmp/1739-r1.md` |
| SP-CH-22 | The platform test for `{mod}`. The prototype reads `navigator.platform` ("Mac" at the start gives "⌘"). The build uses the platform fact of the app. | Throwaway code. | `P:page-chat-data.ts` |
| SP-DI-15 | The feature row DI-03 names "open panels when a turn ends". The setting SP-DI-10 also opens the Subagents panel. No feature decision names that part: the spec must name it. | A gap of the feature list, from the survey ("Could not confirm"). | `settings-pages-prototype-survey-core-could-not-confirm.md` |
| SP-DI-16 | The option "Red & green" has " (default)" in the list only. The build takes the mark from the default of the definition, as the selects of Appearance do (SP-AP-32), not from fixed text. | Fixed text in `P:page-diffs.tsx`. | `SP:1674` |
| SP-DI-12 | Color tokens for the addition color and the deletion color of the two schemes. The dots of "Diff colors" must use these tokens, so that they show the colors that the diff view uses. | Cogwork has no such tokens. The prototype uses fixed Tailwind colors. | `SP:1697-1707` |

## Different from t3code, on purpose

| ID | What | Reason |
| --- | --- | --- |
| SP-CH-18 | "Open subagents and side chats in" does not have the words "or a thread on a linked environment". | Linked environments are RM-06, Out. |
| SP-CH-19 | The Chat page has no section "Screen reader". | Its two rows are Later. See "Left out". |
| SP-DI-13 | "Default diff file state" does not have the words "or a pull request's Code tab". | The pull request review is SC-04, Out. |
| SP-DI-14 | The section "Pull requests" has one row. | "Open pull requests in T3 Code" is rejected. See "Left out". |
| SP-CH-20 | On the two pages: the reset button of a row shows when the file holds the key; no source mark; no line "Applying settings for"; the page starts with its title as a heading. | SP-GE-51 to SP-GE-54. |

## Left out

| Row of t3code | Answer (Defer / Reject) | Reason or feature ID |
| --- | --- | --- |
| Chat › Screen reader › Screen reader announcements (select "Status only", "Status and messages", "Everything") | Defer | ST-20, Later |
| Chat › Screen reader › Screen reader window title (switch) | Defer | ST-20, Later |
| Diffs & pull requests › Pull requests › Open pull requests in T3 Code (switch) | Reject | SC-14, Out |

## Accepted with the prototype

| ID | Question | Answer (what the prototype does) |
| --- | --- | --- |
| SP-Q103 | Does the section "Pull requests" keep its title? It has one row, and that row is also about subagents and changes. | Yes. The title is "Pull requests". |
| SP-Q10, SP-Q11 | Questions about the source mark. | Gone: SP-D1. |
| SP-D15 (SP-Q1) | Which words does Settings use? | Set A. On these pages: tooltip "Reset to default", aria label "Reset {row title} to default". |
| SP-D16 (SP-Q2) | How does Settings show a problem of a Settings file? | Display A: the banner SP-FR-144 and the row text SP-FR-146. |
| SP-Q4 | Do these pages hide the Project picker? | Yes (SP-FR-69). |
