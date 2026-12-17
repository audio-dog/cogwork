### The approval prompt

Component: `WorktreeLayoutApprovalDialogHost`, `C/WorktreeLayoutApprovalDialogHost.tsx:27-85`. It is an alert dialog, mounted at the root (`apps/web/src/routes/__root.tsx`). It is not on the Settings page.

- When: a person starts a worktree thread that needs a command that is not approved. The code comment says: "Asks before a project's own worktree commands run for the first time, or after they change."
- Width: `max-w-2xl`.
- Title: "Let this project run its worktree commands?"
- Description: "${projectTitle} sets up worktree threads with its own commands from `t3.json`. They run on this environment's machine with your permissions, outside any agent sandbox. You are asked again whenever their text changes." `t3.json` is in a code font.
- Body: one block for each command of the request. Each block has a small muted label, then the exact command in a `pre` block (code font, wraps, 12rem high at most, scrolls).
  - Label for `create`: "Runs when a worktree thread starts, and when its folder is restored".
  - Label for `remove`: "Runs when a thread's worktree is removed".
- Footer: an outline button "Cancel", then the primary button "Approve and continue".
- A close of the dialog (Escape, "Cancel") answers "no" for the request.
- The footer gets a new key for each request: "a press begun on one request cannot answer the next" (code comment, `:68`).
- Cogwork change: PF-14. Cogwork copies this prompt, with the title "Let this project run its worktree commands?". `t3.json` becomes the Project file.
- Cogwork change: PF-11. Only `create` stops the worktree folder. The prompt of t3code can show the two commands in one request.

