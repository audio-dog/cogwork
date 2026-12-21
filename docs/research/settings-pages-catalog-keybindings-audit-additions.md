# Settings pages catalog: Keybindings, the rows of the audit

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

The words and the short names are in `settings-pages-catalog-keybindings.md`. This file has the rows that the audit of 2026-12-18 added. The audit read each source file of the page again, ran the row functions again with a script (`tsx`, outside the repo), compared each row of the t3code survey and of the assessment, and compared each rule of ADR 0062.

## The parts of this file

The file is in parts, because one file has a size limit.

| Part                                                                                                                                                        | Holds                                                                                                                                                         | Rows                   |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| [settings-pages-catalog-keybindings-audit-additions-sp-kb-321-to-sp-kb-338](./settings-pages-catalog-keybindings-audit-additions-sp-kb-321-to-sp-kb-338.md) | Item rows that the audit added; The build must also make (not in the prototype)                                                                               | SP-KB-321 to SP-KB-338 |
| [settings-pages-catalog-keybindings-audit-additions-sp-kb-339-to-sp-kb-340](./settings-pages-catalog-keybindings-audit-additions-sp-kb-339-to-sp-kb-340.md) | The build must also make (not in the prototype); Left out (added by the audit); The rules of ADR 0062, section "App commands and keybindings", and their rows | SP-KB-339 to SP-KB-340 |
