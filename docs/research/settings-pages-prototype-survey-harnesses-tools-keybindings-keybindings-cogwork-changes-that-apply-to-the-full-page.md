### Cogwork changes that apply to the full page

- Cogwork change: SET-11. An **App command** is an action of the app window that has an id. One list of ids is in `packages/contracts`, with the t3code ids for the features that are In. The Keybindings page, the command palette and the desktop menu read this list.
- Cogwork change: SET-12. The file holds only the rules of the person. The defaults stay in the code. t3code writes each default into the file at startup. [S] `srv/kb:481-489`, [D] `doc:59`.
- Cogwork change: SET-12. "Unassign" writes a rule that removes a default. t3code writes the same key and command with `when: "false"`. [S] `KS:1663-1671`. The form of the Cogwork rule is not in ADR 0062.
- Cogwork change: SET-12. The keybindings are for the machine only. No Project value exists.
- Cogwork change: the comment of 2026-12-16 on #1709 changes the file name to `keybindings.jsonc`. ADR 0062 says `keybindings.json`. The t3code label is "Open keybindings.json".
- Cogwork change: SET-12. A later rule has priority. This agrees with t3code: "The last matching rule in `keybindings.json` wins, even across different commands." [D] `doc:81`.
- Cogwork change: SET-21. The `settings` Tool reads and changes the Keybinding rules of the person.
- Cogwork change: one machine, desktop only. The notices for a browser and for a connection (below) have no use. The context key `isWeb` has no use.

