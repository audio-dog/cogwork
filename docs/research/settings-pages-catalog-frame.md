# Settings pages catalog: the frame

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

The **frame** is the part that each Settings page uses: the window, the sidebar, the search, the page header, the Project picker, the section, the row, the controls, the reset, the display of a problem, and the model of the data.

The files of this part:

| File                                                         | Content                                                                                                                       | IDs                                            |
| ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| `settings-pages-catalog-frame.md` (this file)                | The window and the shell. The sidebar nav.                                                                                    | SP-FR-1 to SP-FR-38                            |
| `settings-pages-catalog-frame-search.md`                     | The search. The page header and the Project picker.                                                                           | SP-FR-39 to SP-FR-75                           |
| `settings-pages-catalog-frame-rows.md`                       | The section and the row. The control kinds of a Setting definition.                                                           | SP-FR-76 to SP-FR-108                          |
| `settings-pages-catalog-frame-reset.md`                      | The reset. The read-only state. The "Advanced" fold. The "Files" rows.                                                        | SP-FR-109 to SP-FR-130                         |
| `settings-pages-catalog-frame-problems.md`                   | The kinds of problem. The display of a problem (a banner and a row status). The prototype bar. The rejected displays B and C. | SP-FR-131 to SP-FR-146, SP-FR-157 to SP-FR-159 |
| `settings-pages-catalog-frame-words.md`                      | The words (set A). The model of the data. The rejected word sets B and C.                                                     | SP-FR-161 to SP-FR-205                         |
| `settings-pages-catalog-frame-notes.md`                      | What the build must also make. Differences from t3code. Left out. Accepted questions. Still open.                             | SP-FR-206 to SP-FR-258                         |
| `settings-pages-catalog-frame-audit-additions.md`            | The rows that the audit of 2026-12-18 added: item rows, and more rows of "The build must also make".                          | SP-FR-259 to SP-FR-275                         |
| `settings-pages-catalog-definitions.md`, `-definitions-2.md` | The table of each Setting definition, made by a script.                                                                       | no IDs                                         |

After the catalog was written, the maintainer picked the words of set A (SP-D15) and problem display A (SP-D16). Each item row gives only these. The rejected ones are in the tables "Rejected variants" of the words file and of the problems file. The IDs SP-FR-88, SP-FR-147 to SP-FR-156, SP-FR-160, SP-FR-176 and SP-FR-182 were rows of a rejected variant: they are not item rows now, and no new row has their number.

## The parts of this file

The file is in parts, because one file has a size limit.

| Part                                                                                                        | Holds                                       | Rows                 |
| ----------------------------------------------------------------------------------------------------------- | ------------------------------------------- | -------------------- |
| [settings-pages-catalog-frame-sp-fr-1-to-sp-fr-14](./settings-pages-catalog-frame-sp-fr-1-to-sp-fr-14.md)   | How to read a row; The window and the shell | SP-FR-1 to SP-FR-14  |
| [settings-pages-catalog-frame-sp-fr-15-to-sp-fr-35](./settings-pages-catalog-frame-sp-fr-15-to-sp-fr-35.md) | The window and the shell; The sidebar nav   | SP-FR-15 to SP-FR-35 |
| [settings-pages-catalog-frame-sp-fr-36-to-sp-fr-38](./settings-pages-catalog-frame-sp-fr-36-to-sp-fr-38.md) | The sidebar nav                             | SP-FR-36 to SP-FR-38 |
