### Search

- The search matches a row on: the command id, the label, the stored key (`mod+k`), the label of the key on this system ("Ctrl+K" or `⌘K`), the `when` text, and the source word ("Default", "Custom", "Project"). [S] `KL:408-428`.
- The match ignores case and accents. [S] `KL:395-398`.
- A group with no match does not show. With no match at all: "No keybindings match your search." [S] `KL:313-316`, `KS:1768-1772`.
- Escape in the field clears the text. Escape in an empty field removes focus. [S] `KS:143-151`.
- The Settings search has one entry for the page, "Keybindings", with the search terms "keyboard shortcuts hotkeys commands bindings json". [S] `SS:1131-1136`.
- The Settings search also has one entry for each static command. The title is the label. The search terms are the command id and the default keys. [S] `SS:217-231`.
- Such an entry goes to the first row of the command (anchor `keybinding-{command}`). The page then clears its own search text. An entry of a command with no default goes to the top of the page. [S] `KS:1495-1504`, `:1550-1553`, `SS:229`.

