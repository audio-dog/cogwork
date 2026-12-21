# Settings pages catalog: Projects

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

The Projects page is in ten files:

- this file: the two states of the page, the import row, the rows of the Project record, and "New threads";
- `settings-pages-catalog-projects-icon-dialogs.md`: the two dialogs of "Project icon";
- `settings-pages-catalog-projects-actions.md`: the Actions list, the import menu, the rows about the Project file;
- `settings-pages-catalog-projects-action-editor.md`: the action editor and its delete confirmation;
- `settings-pages-catalog-projects-repositories.md`: Repositories, the ignore switch, the "Add folder" dialog;
- `settings-pages-catalog-projects-worktree-layout.md`: Worktree layout, the approval prompt, and the rejected form "Switch";
- `settings-pages-catalog-projects-files-danger.md`: Files, Danger and its confirmation;
- `settings-pages-catalog-projects-build-notes.md`: what the build must also make;
- `settings-pages-catalog-projects-notes.md`: the differences from t3code, the rows left out, the accepted answers and the open questions;
- `settings-pages-catalog-projects-audit-additions.md`: the rows of the audit (SP-PR-250 and after): more item rows, more rows for the build, and the check against the decisions PF-01 to PF-19 and PM-01 to PM-39.

How to read the tables:

- **Project file** = the file `.cogwork/settings.jsonc` in the Project folder. People who commit to the Project write it. It is the `t3.json` of t3code.
- **Project record** = the data that Cogwork keeps for one Project: its name, icon, pin, archive mark, actions and folders. A field of the record is not a setting (ADR 0062, "What is not a setting").
- **Source.** `S/` = `.repos/t3code/apps/web/src/components/settings/`. The prototype file is in parentheses: `projects`, `projects-data`, `projects-state`, `projects-icon` and the others are `settings-prototype-page-<name>` in `apps/desktop/src/renderer/src/components/`. `row` and `layout` are `settings-prototype-<name>.tsx`.
- **State.** W = works in the prototype (in memory). S = shown only.
- **The shared parts** are in `settings-pages-catalog-frame*.md`: section SP-FR-76 to SP-FR-82; row and its layout SP-FR-84 to SP-FR-93; select SP-FR-98 to SP-FR-101; reset button SP-FR-109 to SP-FR-114; read-only states SP-FR-115 to SP-FR-119; "Files" rows SP-FR-125 to SP-FR-130; problems SP-FR-131 to SP-FR-147 (the banner SP-FR-144, the text at a row SP-FR-146); tooltip timing SP-FR-15. The model picker and the effort control are SP-MP-… in `settings-pages-catalog-model-picker*.md`.
- **Prototype controls.** Four controls have the words "Prototype option" or "Prototype: …" (SP-PR-27, SP-PR-135, SP-PR-153, SP-PR-154). They are not part of the product. The build does not make them.
- Fixtures of the prototype: the Projects "cogwork" (`~/sites/cogwork`, has a Project file), "docs-site" (`~/sites/docs-site`, no Project file) and "billing-api" (`~/work/billing-api`, a Project file with problems).

## The parts of this file

The file is in parts, because one file has a size limit.

| Part                                                                                                              | Holds                                                                       | Rows                 |
| ----------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- | -------------------- |
| [settings-pages-catalog-projects-sp-pr-1-to-sp-pr-17](./settings-pages-catalog-projects-sp-pr-1-to-sp-pr-17.md)   | Projects; The page in its two states; Project (the section title is hidden) | SP-PR-1 to SP-PR-17  |
| [settings-pages-catalog-projects-sp-pr-18-to-sp-pr-27](./settings-pages-catalog-projects-sp-pr-18-to-sp-pr-27.md) | Project (the section title is hidden); New threads; After "Remove project"  | SP-PR-18 to SP-PR-27 |
