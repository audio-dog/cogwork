### Cogwork changes that apply to the full page

- Cogwork change: HA-01. The word is "account". "Provider", "provider instance" and "instance" are not Cogwork words. "Add provider" becomes "Add account".
- Cogwork change: SET-07. The record of an account (label, colour, folder, binary path, launch arguments, environment variables) is not a setting. It is in the Control store (HA-04). So these rows have no setting key in Cogwork and no Project override.
- Cogwork change: SET-06. Only the on and off switch of an account is a setting, for the machine and for a Project.
- Cogwork change: HA-02. The first account of each Harness always exists. A person can turn it off and cannot delete it. t3code agrees: the delete button shows only for a row that is not the default. [S] `PSP:1482-1486`.
- Cogwork change: HA-14. From 7 days before a sign-in expires, the account shows the date with "Sign in again". t3code has no such state. [S] no match in `PIC`, `PAS`, `PST`.
- Cogwork change: HA-13. The check interval has no setting. t3code has the row "Health check interval".
- Cogwork change: HA-09. A Cursor account is one API key, from a browser sign-in or a paste. A pasted key has priority.
- Cogwork change: HA-07. For a second account of Claude Code or Codex, Cogwork makes the folder. A person can point an account at a folder of their own.

---

