# Workflow editor: variant B

This file is one part of the list of ticket #1771. The index is [prototype-ui-parts-list.md](./prototype-ui-parts-list.md). It gives the terms and the counts.

Scope of this file: `workflow-editor-prototype-variant-b*.tsx` (14 files, ticket #1536) and `workflow-editor-prototype-variant-b-text.css`. Variant B is a text editor of a Workflow file with an inspector at the side.

Many rows of the inspector spread `{...lineMark}` on the element. These are hover and focus handlers that mark a line of the text. They must move to the part at the swap.

## The parts of this file

The file is in parts, because one file has a size limit.

| Part                                                                                                                                                            | Holds                                                 | Rows |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- | ---- |
| [prototype-ui-parts-list-workflow-editor-b-rows](./prototype-ui-parts-list-workflow-editor-b-rows.md)                                                           | Rows; Scroll regions                                  | —    |
| [prototype-ui-parts-list-workflow-editor-b-looked-at-and-a-part-does-not-fit](./prototype-ui-parts-list-workflow-editor-b-looked-at-and-a-part-does-not-fit.md) | Looked at, and a part does not fit; Files with no row | —    |
