# Settings pages catalog: Projects, the action editor

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

`settings-pages-catalog-projects.md` explains the columns. `settings-pages-catalog-projects-actions.md` has the list of actions that opens this editor. Each field is a field of one action in the list of actions (SP-PR-61): none is a setting of its own.

Source of each row, unless the row says a different one: `.repos/t3code/apps/web/src/components/projectScriptEditor.tsx:152-640`. Prototype file: `settings-prototype-page-projects-action-editor.tsx`.

## Projects

### The action editor (dialog)

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-PR-90 | The dialog | none | A dialog of the app, `lg` wide at most. Its height is the window height minus 4rem at most, and it scrolls. "Add action" opens it with empty fields, the play icon and all switches off. The edit button of a row opens it with the values of the action. Nothing is saved before the submit. | not a setting | PJ-08 | t3code | W |
| SP-PR-91 | Title | "Add Action" (new) or "Edit Action" (an action that exists) | — | not a setting | PJ-08 | t3code | W |
| SP-PR-92 | Description | "Actions are project-scoped commands you can run from the top bar or keybindings." | — | not a setting | PJ-08 | t3code | W |
| SP-PR-93 | Field label "Name" | "Name" | The label of the name input. The icon button is at the left of the input, in the same line. | not a setting | PJ-08 | t3code | W |
| SP-PR-94 | Icon button of the action | Aria label: "Choose icon" | A square outline button of size 9 that shows the current icon. A click opens the icon popover. | the icon of the action | PJ-08 | t3code | W |
| SP-PR-95 | Icon popover | none | It opens aligned to the start of the icon button. A grid of 3 columns with a gap of 2. | not a setting | PJ-08 | t3code | W |
| SP-PR-96 | One option for each icon (6) | "Play", "Test", "Lint", "Configure", "Build", "Debug" | Each option is a button with the icon above the label, very small text, a border. The current one has a border and a background in the primary colour. A click selects the icon and closes the popover. Default: "Play". | the icon of the action: `play`, `test`, `lint`, `configure`, `build`, `debug` | PJ-08 | t3code | W |
| SP-PR-97 | Text input "Name" | Placeholder: "Test" | It has the focus when the dialog opens. The spaces at the two ends are removed on save. Enter sends the form. | the name of the action | PJ-08 | t3code | W |
| SP-PR-98 | Field "Keybinding" | Label: "Keybinding". Placeholder: "Press shortcut". | A read-only text input: a person cannot type text into it. It shows the stored key text. | the shortcut of the action, or none | PJ-08 | t3code | W |
| SP-PR-99 | How "Keybinding" records keys | none | With the focus in the field, a key press becomes the shortcut: the modifiers that are down in the order "mod" (Command or Control), "alt", "shift", then the key in lower case, joined with "+" (for example "mod+shift+t"). A key with no modifier is accepted too. A press of only a modifier key does nothing. Tab moves the focus as usual. Escape with no modifier is not recorded, so it closes the dialog. Each other key press does not reach the page. | as SP-PR-98 | PJ-08, SP-D3 | t3code | W; S for the key form: see SP-PR-209. |
| SP-PR-100 | How to clear "Keybinding" | none | Backspace or Delete with no modifier clears the shortcut. | as SP-PR-98 | PJ-08 | t3code | W |
| SP-PR-101 | Help text of "Keybinding" | "Press a shortcut. Use `Backspace` to clear. Projects using the same action share its shortcut." ("Backspace" in a code font) | Very small, muted, below the field. | not a setting | PJ-08 | t3code | W |
| SP-PR-102 | Field "Command" | Label: "Command". Placeholder: "bun test". | A text area. The command can have more than one line. The spaces at the two ends are removed on save. | the command of the action | PJ-08 | t3code | W |
| SP-PR-103 | Field "Preview URL (optional)" | Label: "Preview URL (optional)". Placeholder: "http://localhost:5173". | A text input. The text is trimmed on save. An empty text is "no URL". The form of the URL is not checked. | the preview URL of the action, or none | PJ-08, A2 | t3code | W |
| SP-PR-104 | Help text of "Preview URL (optional)" | "Open this URL in your browser when this action runs." | Very small, muted, below the field. | not a setting | A2 | Cogwork words (t3code: "…in the in-app preview…") | W |
| SP-PR-105 | Switch row "Run automatically on worktree creation" | "Run automatically on worktree creation" | Each switch row is a bordered line: the text at the left, the switch at the right. A click on the text changes the switch. Off by default. It gives the badge "setup" in the list. | `runOnWorktreeCreate` of the action | PJ-08 | t3code | W |
| SP-PR-106 | Switch row "Wait for it to finish before the agent starts" | "Wait for it to finish before the agent starts" | Off by default. When SP-PR-105 is off: the switch is disabled and the row has 60% opacity. The switch keeps its position while it is disabled, but the action is saved with "off". | `waitForSetup` of the action | PJ-08 | t3code | W |
| SP-PR-107 | Switch row "Run in the thread's worktree when the thread settles" | "Run in the thread's worktree when the thread settles" | Off by default. It gives the badge "on settle" in the list. | `runOnSettle` of the action | PJ-08 | t3code | W |
| SP-PR-108 | Switch row "Stop this action when the thread settles" | "Stop this action when the thread settles" | Off by default. It does not depend on SP-PR-107. | `stopOnSettle` of the action | PJ-08 | t3code | W |
| SP-PR-109 | Validation text | "Name is required." or "Command is required." | In the destructive colour, small, below the switch rows. It shows after a submit that fails. Only the first failure shows: the name is checked first. The text stays until the next submit. The dialog stays open. | not a setting | PJ-08 | t3code | W |
| SP-PR-110 | Button "Delete" | "Delete" | A destructive button, at the left end of the footer when the window is wide. It shows only for an action that exists. It hides the editor and opens the confirmation (SP-PR-115). | not a setting | PJ-08 | t3code | W |
| SP-PR-111 | Button "Cancel" | "Cancel" | Outline. It closes the dialog and saves nothing. | not a setting | PJ-08 | t3code | W |
| SP-PR-112 | Submit button | "Save action" (new) or "Save changes" (an action that exists) | The primary button. It is never disabled. It sends the form. | not a setting | PJ-08 | t3code | W |
| SP-PR-113 | What a submit does | none | It trims the name, the command and the URL, and checks them (SP-PR-109). A new action goes to the end of the list. An edit replaces the action in its place. The dialog closes. With a Project selected, the list of the Project is written (SP-PR-62). The same name or the same command as a different action is permitted. | the list of actions | PJ-08, PF-10 | t3code | W |
| SP-PR-114 | Other ways to close the editor | none | The close button of the dialog, Escape (when no shortcut is being recorded with a modifier), and a click outside. Each one saves nothing. | not a setting | PJ-08 | t3code | W |

### The delete confirmation

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-PR-115 | The confirmation | none | An alert dialog of the app. It shows in place of the editor, not on top of it. | not a setting | PJ-08 | t3code | W |
| SP-PR-116 | Title | "Delete action "{name}"?" | The name is the saved name of the action, not the text in the name field. | not a setting | PJ-08 | t3code | W |
| SP-PR-117 | Description | "This action cannot be undone." | — | not a setting | PJ-08 | t3code | W |
| SP-PR-118 | Button "Cancel" | "Cancel" | It closes the confirmation, and the editor shows again. Escape does the same. | not a setting | PJ-08 | t3code | W |
| SP-PR-119 | Button "Delete action" | "Delete action" | Destructive. It removes the action from the list and closes the confirmation and the editor. With a Project selected, the list of the Project is written without the action (SP-PR-62). | the list of actions | PJ-08, PF-10 | t3code | W |
