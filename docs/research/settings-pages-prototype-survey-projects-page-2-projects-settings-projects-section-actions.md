### Section "Actions"

Component: `ProjectActionsSettings`, `S/ProjectActionsSettings.tsx:40-219`. It shows with and without a Project.

| Row title                                                                                              | Description                                                                                                                                   | Control                                                                                                                  | t3code setting key         | Project can override | Feature ID | Answer    | Proposal | Source                                                       |
| ------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ | -------------------------- | -------------------- | ---------- | --------- | -------- | ------------------------------------------------------------ |
| Actions                                                                                                | Commands that run in this project's checkout or its worktree, with optional shortcuts.                                                        | Menu button "Import scripts" (conditional), then button "Add action". Default: empty list.                               | `defaultProjectScripts`    | yes                  | PJ-08      | In        | Add      | `S/ProjectActionsSettings.tsx:120-183`, `K/settings.ts:1514` |
| (one row for each action) `${script.name}`, with badges "setup", "on settle", "preview · desktop only" | The command, in a code font.                                                                                                                  | The shortcut label when the action has one. An icon button, aria label "Edit ${{ name }}", that shows on hover or focus. | `defaultProjectScripts[n]` | yes                  | PJ-08      | In        | Add      | `S/ProjectActionsList.tsx:28-76`                             |
| Different actions across checkouts                                                                     | Narrow the selection above to one checkout to edit its list. Adding an action here adds it to every selected checkout.                        | none                                                                                                                     | none                       | no                   | PJ-15      | Out (map) | Reject   | `S/ProjectActionsSettings.tsx:184-188`                       |
| t3.json is invalid                                                                                     | A t3.json exists in this checkout but fails to parse, so every action and icon it declares is ignored. Check the JSON syntax and icon values. | none. The row has the warning colour.                                                                                    | none                       | no                   | PJ-09      | In        | Add      | `S/ProjectActionsSettings.tsx:197-203`                       |

- Empty state of the list: "No actions configured." (`S/ProjectActionsList.tsx:22-27`).
- Badge conditions: "setup" when `runOnWorktreeCreate`. "on settle" when `runOnSettle`. "preview · desktop only" when the action has a preview URL (`S/ProjectActionsList.tsx:38-52`).
- **The import menu,** read in `S/ProjectActionsSettings.tsx:79-171`:
  - Trigger: a ghost button with the text "Import scripts" and a chevron down icon. Its id is `import-scripts`.
  - Condition: the button shows only when the file has one action or more that the person does not have. An action of the file is "not had" when no action of the person has the same command, and none has the same name (the name compare ignores case).
  - The button is off while a save runs and when the person cannot write settings.
  - Menu, aligned to the end. Group label: "Import from t3.json". Text below the label: "Add actions declared by this checkout without editing them first." Then a separator.
  - One item for each action: its icon (default "play"), its name in medium weight, and its command in a code font, in muted colour. Each line is cut with an ellipsis.
  - A click copies the action at once, with no editor: name, command, icon, `runOnWorktreeCreate`, `waitForSetup` (true only when `runOnWorktreeCreate` is true and `async` is false), `runOnSettle`, `stopOnSettle`, `previewUrl`, `autoOpenPreview`. The keybinding is empty.
  - When the save fails, the editor dialog opens with the values and the error. Fallback error text: "Failed to import action."
- **The action editor dialog,** read in `C/projectScriptEditor.tsx:152-640`:
  - Title "Add Action" or "Edit Action". Description: "Actions are project-scoped commands you can run from the top bar or keybindings."
  - Field "Name": an icon button (aria label "Choose icon") with six icons ("Play", "Test", "Lint", "Configure", "Build", "Debug"), then a text input with the placeholder "Test".
  - Field "Keybinding": a read-only input with the placeholder "Press shortcut". Help: "Press a shortcut. Use `Backspace` to clear. Shortcuts are environment-wide. Projects using the same action share its shortcut."
  - Field "Command": a text area with the placeholder `bun test`.
  - Field "Preview URL (optional)": an input with the placeholder `http://localhost:5173`. Help: "Open this URL in the in-app preview when this action runs."
  - Switch "Run automatically on worktree creation".
  - Switch "Wait for it to finish before the agent starts". It is dimmed when the first switch is off.
  - Switch "Run in the thread's worktree when the thread settles".
  - Switch "Stop this action when the thread settles".
  - Switch "Open preview automatically when this action runs".
  - Footer: "Delete" (only when editing), "Cancel", and "Save action" or "Save changes" ("Saving…" while it saves).
  - Validation: "Name is required.", "Command is required.", "Script not found.", "Failed to save action.", "This connection cannot change project actions.", "This connection cannot change keyboard shortcuts."
  - Delete confirmation: title `Delete action "${name}"?`, text "This action cannot be undone.", buttons "Cancel", "Delete action".
- Cogwork change: PF-09, PF-14. Cogwork copies this import menu. The import is a copy, with no link to the file.
- Cogwork change: PF-10. Project actions are one setting, a list, for the machine and for one Project. The list of the Project replaces the list of the machine. t3code agrees (`defaultProjectScripts`).
- Cogwork change: PF-16. The "t3.json is invalid" row becomes the row for a problem of the Project file. It must also show a key that the file cannot hold. t3code has no row for that case.
- Cogwork change: A2. The built-in browser is Later. The preview URL opens the system browser. The help text "in-app preview", the badge "preview · desktop only" and the switch "Open preview automatically when this action runs" change or go.
- Cogwork change: PF-13. An agent in Full access can add an action with the `settings` Tool.
