# Settings pages catalog: Projects, the section "Repositories"

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

`settings-pages-catalog-projects.md` explains the columns. The section shows only when a Project is selected.

- **Repository** = a folder of the Project that Cogwork uses for source control. Cogwork finds the Repositories inside the Project folder.
- **External folder** = a folder outside the Project folder that a person adds to the Project. It is stored for the machine. It cannot be inside the Project folder (PM-19).

`S/` = `.repos/t3code/apps/web/src/components/settings/`. Prototype files: `projects-repositories` = `settings-prototype-page-projects-repositories.tsx`, `projects-data` = `settings-prototype-page-projects-data.ts`.

## The parts of this file

The file is in parts, because one file has a size limit.

| Part                                                                                                                                            | Holds                             | Rows                   |
| ----------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- | ---------------------- |
| [settings-pages-catalog-projects-repositories-sp-pr-120-to-sp-pr-135](./settings-pages-catalog-projects-repositories-sp-pr-120-to-sp-pr-135.md) | Repositories                      | SP-PR-120 to SP-PR-135 |
| [settings-pages-catalog-projects-repositories-sp-pr-136-to-sp-pr-150](./settings-pages-catalog-projects-repositories-sp-pr-136-to-sp-pr-150.md) | Repositories; Dialog "Add folder" | SP-PR-136 to SP-PR-150 |
