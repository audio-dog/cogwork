# Settings pages catalog: Projects, the section "Actions"

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

`settings-pages-catalog-projects.md` explains the columns. The editor dialog is in `settings-pages-catalog-projects-action-editor.md`.

An **action** is a command of a Project that a person runs from the top bar or with a shortcut, or that Cogwork runs when a worktree is made or a thread settles. The actions are one list. The machine has a list, and a Project can have its own list. The list of a Project replaces the list of the machine: the two lists do not merge (PF-10). The list is one setting (PF-10; ADR 0069 amends ADR 0062): see SP-PR-61 and SP-PR-207.

`S/` = `.repos/t3code/apps/web/src/components/settings/`. Prototype files: `projects-actions` = `settings-prototype-page-projects-actions.tsx`, `projects-state` = `settings-prototype-page-projects-state.ts`.

## The parts of this file

The file is in parts, because one file has a size limit.

| Part                                                                                                                              | Holds                                                  | Rows                 |
| --------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ | -------------------- |
| [settings-pages-catalog-projects-actions-sp-pr-60-to-sp-pr-75](./settings-pages-catalog-projects-actions-sp-pr-60-to-sp-pr-75.md) | Actions; Projects                                      | SP-PR-60 to SP-PR-75 |
| [settings-pages-catalog-projects-actions-sp-pr-76-to-sp-pr-87](./settings-pages-catalog-projects-actions-sp-pr-76-to-sp-pr-87.md) | The import menu; Rows about the Project file; Projects | SP-PR-76 to SP-PR-87 |
| [settings-pages-catalog-projects-actions-sp-pr-88-to-sp-pr-89](./settings-pages-catalog-projects-actions-sp-pr-88-to-sp-pr-89.md) | Rows about the Project file                            | SP-PR-88 to SP-PR-89 |
