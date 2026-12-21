### Page frame

- Route: `/settings/keybindings`. The route renders `KeybindingsSettingsPanel` only. [S] `apps/web/src/routes/_chat.settings.keybindings.tsx:5-7`.
- Page title in the navigation: "Keybindings". [S] `SS:110`.
- The page has no description line. [S] `KS:1699-1735`.
- The first section has no title. It holds one toolbar line. [S] `KS:1700-1735`.
- Below it, one section shows for each group that has a row. [S] `KS:1442-1458`.
- The page has no "reset all" action. [S] No such control is in `KS`. A person resets one row at a time.
- The page saves nothing automatically. Each change needs the "Save" button of its row. [S] `KS:896-904`.

Toolbar and page UI, in order:

| UI            | Exact words                                                                                                        | Behaviour                                                                                         | Answer                   | Proposal | Source                       |
| ------------- | ------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------- | ------------------------ | -------- | ---------------------------- |
| Search field  | Placeholder and aria-label "Search keybindings"                                                                    | See "Search" below                                                                                | In (ST-03)               | Add      | `KS:120-158`                 |
| Button        | "Add keybinding" (plus icon)                                                                                       | Shows the row "New keybinding" above the groups. Disabled while that row is open                  | In (ST-03)               | Add      | `KS:1706-1714`               |
| Icon button   | Tooltip and aria-label "Open keybindings.json" (file icon)                                                         | Opens the file in the preferred editor of the person. Disabled when the server gives no file path | In (ST-32)               | Add      | `KS:1715-1733`, `:1563-1585` |
| Header action | Tooltip "The browser may claim some shortcuts first. The desktop app receives them all." (warning icon)            | Shows only when the app is not the desktop app                                                    | Out (web client)         | Reject   | `KS:1475-1493`, `:1702`      |
| Note          | "Connect an environment to change keybindings." or "This connection can view keybindings but cannot change them."  | Shows when the session cannot write settings. The list is then inert                              | Out (remote, multi-user) | Reject   | `KS:1737-1744`               |
| Loading state | Two skeleton blocks (no words)                                                                                     | Shows until the first list is ready. The list renders as a deferred value                         | In (ST-03)               | Add      | `KS:1460-1473`, `:1558-1560` |
| Empty state   | "No keybindings match your search."                                                                                | The search gives no row                                                                           | In (ST-03)               | Add      | `KS:1768-1772`               |
| Error toast   | Title "Unable to open keybindings file". Description: the error message, or "The keybindings file was not opened." | The editor did not open the file                                                                  | In (ST-32)               | Add      | `KS:1576-1582`               |
| Error toast   | Title "Unable to save keybinding". Description: the error message, or "The keybinding was not saved."              | A save failed                                                                                     | In (ST-03)               | Add      | `KS:1617-1624`               |
| Error toast   | Title "Unable to remove keybinding". Description: the error message, or "The keybinding was not removed."          | A remove failed                                                                                   | In (ST-03)               | Add      | `KS:1651-1658`               |
