### How a conflict shows and resolves

[S] `KL:228-257`, `KS:277-292`.

- A row has a conflict with each other row that has the same chord on this system, when both conditions can be true together. The page takes two conditions as able to be true together when one of them is empty or `true`, or when the two texts are equal. A row with `when: "false"` never has a conflict. [S] `KL:228-233`.
- `mod+k` and `ctrl+k` are the same chord on a system where `mod` is Control. [S] `KL:244-245`.
- The conflict shows as a warning triangle left of the row menu. The check uses the draft, so the icon shows before the save. [S] `KS:777-786`, `:1135`.
- Tooltip and aria-label: "Conflicts with {command}." for one command. "Conflicts with {commands}." for two or three (labels in alphabetical order, joined with ", "). "Conflicts with {commands}, and more." for more than three (the first three show). The tooltip adds: "The most recent matching binding wins when both conditions can apply." [S] `KS:280-289`.
- The page has no action that resolves a conflict. A conflict does not stop a save. The person changes or unassigns one of the two rows. [S] `KS:899` has no conflict check.
- At startup, t3code does not add a default whose key and condition a rule of the person already uses. It writes a warning to the log. [S] `srv/kb:521-556`. Cogwork change: SET-12 makes this step not necessary, because the file holds no default.

