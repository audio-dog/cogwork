### Section "Worktree layout" (the two custom worktree commands)

Component: `ProjectWorktreeLayoutSettings`, `S/ProjectWorktreeLayoutSettings.tsx:30-194`. One section for each checkout that is not scratch.

| Row title | Description | Control | t3code setting key | Project can override | Feature ID | Answer | Proposal | Source |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Create command, with a badge | Runs when a worktree thread starts, and when its folder is restored | Button "Approve" (outline) or "Revoke" (ghost). Below the row: the exact command text in a `pre` block (code font, wraps, 12rem high at most, scrolls). Default: not approved. | none. The text is `worktreeLayout.create` of `t3.json`. The approval is a row of the table `layout_command_approvals`. | only the file holds it | GI-10 | In | Add | `S/ProjectWorktreeLayoutSettings.tsx:24-27`, `:133-181`, `C/WorktreeLayoutApprovalDialogHost.tsx:21-24` |
| Remove command, with a badge | Runs when a thread's worktree is removed | The same as the row above. | none. `worktreeLayout.remove` of `t3.json`. | only the file holds it | GI-10 | In | Add | the same lines |
| Could not load the worktree layout commands | The error text. | Button "Retry". | none | no | GI-10 | In | Add | `S/ProjectWorktreeLayoutSettings.tsx:77-91` |

- **t3code has no switch here.** Each command has a badge and one button. The ticket input says "a switch for each one": the prototype must decide between the button and a switch.
- Condition: the section shows only when the file declares one command or more. "Most projects declare none, and then there is nothing to show." (code comment, `:92-93`).
- Section text, above the rows: "This project's `t3.json` sets up worktree threads with its own commands. They run on this environment's machine with your permissions, and only as approved here: a command whose text changes needs approval again." (`:121-125`). `t3.json` is in a code font.
- When a managed policy turns the commands off, the policy text replaces the section text, and each badge is "Off".
- When the Project has more than one checkout, a second line shows: `${environmentLabel} · ${workspaceRoot}`.
- Badges: "Approved" (success colour), "Needs approval" (warning colour), "Off" (outline, managed policy only).
- Button aria labels: "Approve the ${{ kind }} command", "Revoke approval of the ${{ kind }} command". `kind` is `create` or `remove`.
- The approve call sends the text that is on the screen, "so a file that changed since is not approved unseen" (code comment, `:95`).
- The button is off when: the person cannot use the terminal, the environment is not connected, a save runs, the list loads, or a policy denies the approval.
- Text when the person cannot approve: "This connection cannot approve commands. Use a client that can use the terminal." Multi-user: Out.
- Toasts: "Could not approve the command", "Could not revoke the approval".
- Cogwork change: PF-11, PF-14. Cogwork copies this section. The word is "turn on", not "approve" (the terms of the PF resolution). The "on" state is for the exact text.
- Cogwork change: PF-11, PF-15. When `create` is off, Cogwork makes no worktree folder, and a Work item waits. When `remove` is off, Cogwork removes the worktrees itself. The description of each row can say this.
- Cogwork change: PF-12, PF-13. Only the app window writes the "on" state. No Tool and no CLI command does.
- Cogwork change: ST-13 is Out. The managed policy state ("Off") goes.
