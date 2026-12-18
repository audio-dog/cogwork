### "Add keybinding"

[S] `KS:1155-1434`.

- The row shows above the groups with the title "New keybinding". The line below is "When" and the same condition button (aria-label "Edit when clause for new keybinding", or "Edit when clause for {command}"). [S] `KS:1405-1415`, `:1354-1358`.
- Controls in order: the "Command" menu, the conflict icon, the key field, the "Save" button, and an X icon button (aria-label "Cancel new keybinding", tooltip "Cancel"). [S] `KS:1416-1430`.
- The "Command" menu opens when the row shows. Its trigger shows "Command" or the selected label. It has a search field with the placeholder "Search", the empty text "No results found.", and one item for each command. [S] `KS:1263-1308`.
- An item shows the label of the command and one key cap for each binding that works now. The tooltip of a key cap is its `when` text. [S] `KS:1251-1261`, `:1287-1303`.
- The menu holds each static command and each command that has a binding (so also `script.*` commands that have one). The order is by label; the `usage.*` commands keep their fixed order. [S] `KL:476-487`.
- The search of the menu matches the command id and the label. [S] `KL:400-406`.
- The key field has the aria-label "Keybinding for new keybinding" or "Keybinding for {command}", and the placeholders "Press shortcut" and "Unassigned". It records as a row does. Escape clears the key draft and removes focus. [S] `KS:1194-1209`, `:1323-1341`.
- "Save" is disabled with no command, no key, or a `when` that does not parse. It shows "Saving" during a save. After a save that succeeds, the row closes. [S] `KS:1183`, `:1426-1428`, `:1587-1613`.
- This row is the only way in the page to give a key to a command that has no binding. [S] `KL:345-367`.

