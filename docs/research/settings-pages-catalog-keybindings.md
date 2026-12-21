# Settings pages catalog: Keybindings

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

This catalog has nine files:

| File                                                    | Content                                                                                                                                                         |
| ------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `settings-pages-catalog-keybindings.md` (this file)     | Words, the page header, the toolbar, the page states, the groups                                                                                                |
| `settings-pages-catalog-keybindings-rows.md`            | A row, the key at rest, recording a key, the draft, the row menu, the "Unassigned" row, the conflict warning                                                    |
| `settings-pages-catalog-keybindings-when.md`            | The "When" line and the "When" editor                                                                                                                           |
| `settings-pages-catalog-keybindings-new-row.md`         | The "New keybinding" row, the "Command" menu, the commands with no default, the Project action rows, the sidebar search targets, the fold "Prototype: the file" |
| `settings-pages-catalog-keybindings-file-rules.md`      | The rules that an action writes to `keybindings.jsonc`                                                                                                          |
| `settings-pages-catalog-keybindings-build.md`           | Section 2: the build must also make                                                                                                                             |
| `settings-pages-catalog-keybindings-decisions.md`       | Sections 3, 4 and 5, and "Still open"                                                                                                                           |
| `settings-pages-catalog-keybindings-commands.md`        | The table of each App command, and the command ids of t3code that are left out                                                                                  |
| `settings-pages-catalog-keybindings-audit-additions.md` | The rows that the audit of 2026-12-18 added (SP-KB-321 and higher), and the check against ADR 0062                                                              |

`SP-FR-n` is a row of the frame catalog (`settings-pages-catalog-frame*.md`). The words of the frame are set A (SP-D15), and a file problem shows as a banner on the page and as warning text at the row (SP-D16). This part has no row for a rejected variant.

## The parts of this file

The file is in parts, because one file has a size limit.

| Part                                                                                                                    | Holds                                                        | Rows                 |
| ----------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ | -------------------- |
| [settings-pages-catalog-keybindings-sp-kb-1-to-sp-kb-12](./settings-pages-catalog-keybindings-sp-kb-1-to-sp-kb-12.md)   | Words used in these files; Page header; Toolbar; Keybindings | SP-KB-1 to SP-KB-12  |
| [settings-pages-catalog-keybindings-sp-kb-13-to-sp-kb-30](./settings-pages-catalog-keybindings-sp-kb-13-to-sp-kb-30.md) | Toolbar; Page states; Groups and their order; Keybindings    | SP-KB-13 to SP-KB-30 |
