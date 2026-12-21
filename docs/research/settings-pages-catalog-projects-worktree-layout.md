# Settings pages catalog: Projects, the section "Worktree layout" and the approval prompt

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

`settings-pages-catalog-projects.md` explains the columns.

A Project file can declare two **worktree layout commands**: a "create" command that runs when a worktree thread starts and when its folder is restored, and a "remove" command that runs when the worktree of a thread is removed. The commands run on the machine of the person with the permissions of the person, outside any agent sandbox. So a person must permit each command, and the permission is for the exact text of the command (GI-10, PF-11, PF-12).

**One form (SP-D17, 2026-12-18).** Each command row has a badge ("Approved" or "Needs approval") and one button ("Approve" or "Revoke"), as in t3code. The form with one switch for each command is rejected: its rows are in "Rejected variants" at the end of this file, and the code no longer has it. The records PF-11 to PF-15 and ADR 0050 say "turn on" for the same act: the words on the screen are "approve" (SP-D17).

Shared parts: a section is SP-FR-76 and SP-FR-77, a row is SP-FR-84 to SP-FR-93, and a jump from the search is SP-FR-58 to SP-FR-61.

`S/` = `.repos/t3code/apps/web/src/components/settings/`. Prototype files: `projects-worktree-layout` = `settings-prototype-page-projects-worktree-layout.tsx`, `projects-state` = `settings-prototype-page-projects-state.ts`.

## The parts of this file

The file is in parts, because one file has a size limit.

| Part                                                                                                                                                  | Holds                                                             | Rows                   |
| ----------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- | ---------------------- |
| [settings-pages-catalog-projects-worktree-layout-sp-pr-151-to-sp-pr-170](./settings-pages-catalog-projects-worktree-layout-sp-pr-151-to-sp-pr-170.md) | Worktree layout                                                   | SP-PR-151 to SP-PR-170 |
| [settings-pages-catalog-projects-worktree-layout-sp-pr-171-to-sp-pr-180](./settings-pages-catalog-projects-worktree-layout-sp-pr-171-to-sp-pr-180.md) | Worktree layout; The approval prompt; Projects; Rejected variants | SP-PR-171 to SP-PR-180 |
