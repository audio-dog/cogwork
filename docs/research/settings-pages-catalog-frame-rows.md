# Settings pages catalog: the frame, section, row and controls

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

This file continues `settings-pages-catalog-frame.md`, which explains the terms and the columns. `S/` is `.repos/t3code/apps/web/src/components/settings/`. A name in parentheses is a prototype file without the prefix `settings-prototype-`.

A **Setting definition** is the one description of a setting (ADR 0062). A **definition row** is a row that the frame makes from one Setting definition. Each component is from `@cogwork/ui`, used as the shadcn docs say (SP-D5).

## The parts of this file

The file is in parts, because one file has a size limit.

| Part                                                                                                                      | Holds                                                           | Rows                   |
| ------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- | ---------------------- |
| [settings-pages-catalog-frame-rows-sp-fr-76-to-sp-fr-101](./settings-pages-catalog-frame-rows-sp-fr-76-to-sp-fr-101.md)   | The section; The row; The control kinds of a Setting definition | SP-FR-76 to SP-FR-101  |
| [settings-pages-catalog-frame-rows-sp-fr-102-to-sp-fr-108](./settings-pages-catalog-frame-rows-sp-fr-102-to-sp-fr-108.md) | The control kinds of a Setting definition                       | SP-FR-102 to SP-FR-108 |
