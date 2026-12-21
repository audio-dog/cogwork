# Settings pages: frame, About, Appearance, Archive, Chat, Diffs, General

This file is one part of the list of ticket #1771. The index is [prototype-ui-parts-list.md](./prototype-ui-parts-list.md). It gives the terms and the counts.

Scope of this file: the frame files `settings-prototype-{bar,layout,problems,project-selector,provider,row,shell,sidebar}.tsx`, `settings-prototype.css`, and the page files `settings-prototype-page-{about,appearance*,archive,chat,diffs,general}.tsx` (20 `.tsx` files, ticket #1739).

Decision SP-D5 of the Settings prototype says: "Each component comes from `@cogwork/ui`, used as the shadcn docs say". The three rows of `settings-prototype-layout.tsx` are the base of each Settings page. Decide them first.

## The parts of this file

The file is in parts, because one file has a size limit.

| Part                                                                                                                                                                            | Holds                                                                   | Rows |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- | ---- |
| [prototype-ui-parts-list-settings-frame-appearance-frame](./prototype-ui-parts-list-settings-frame-appearance-frame.md)                                                         | Frame; About; Appearance; Archive; Chat, Diffs, General; Scroll regions | —    |
| [prototype-ui-parts-list-settings-frame-appearance-looked-at-and-a-part-does-not-fit](./prototype-ui-parts-list-settings-frame-appearance-looked-at-and-a-part-does-not-fit.md) | Looked at, and a part does not fit; Files with no row                   | —    |
