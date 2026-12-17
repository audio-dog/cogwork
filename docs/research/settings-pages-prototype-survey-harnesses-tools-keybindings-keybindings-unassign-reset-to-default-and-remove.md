### "Unassign", "Reset to default" and "Remove"

- "Unassign" shows only on a default binding. It saves the same key with `when: "false"`. [S] `KS:1663-1671`.
- The row then shows "Unassigned", the badge "Custom", and the line "No keyboard shortcut assigned. Click Unassigned to set one." Its menu has only "Reset to default". [S] `KL:357-360`, `KS:1013-1016`, `:1127-1128`.
- A click on "Unassigned" starts Recording. A new key brings back the default condition. [S] `KS:788-796`.
- "Reset to default" saves the default key and the default `when` in place of the row. [S] `KS:1673-1685`.
- The default of a changed row is found in this order: the default with the same command, key and `when`; for an unassigned row, the default with the same command and key; a default of the command with the same `when` that no row holds now; a default of the command that no row holds now; any default of the command. [S] `KL:183-222`.
- "Remove" deletes a rule that is not a default. [S] `KS:1629-1661`. The comment in source: "Reset to default is the way back; removing would drop the default for good." [S] `KS:1015`.
- In the client, a rule of the person for a command replaces each default of that command. [S] `sh/kb:557-575`. This works in t3code because the file holds the defaults too. Cogwork change: SET-12 needs a different merge, in which a rule removes one default.
- Cogwork change: SET-12, ADR 0062. "Unassign" writes a rule that removes a default. "Reset to default" removes the rule of the person from the file; it does not write the default.

