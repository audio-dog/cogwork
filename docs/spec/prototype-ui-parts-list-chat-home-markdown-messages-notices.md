# Chat home layout: Markdown, messages, notices, shared parts

This file is one part of the list of ticket #1771. The index is [prototype-ui-parts-list.md](./prototype-ui-parts-list.md). It gives the terms and the counts.

Scope of this file: `layout-prototype-markdown*.tsx`, `layout-prototype-messages*.tsx`, `layout-prototype-notices*.tsx`, `layout-prototype-parts.tsx`, `layout-prototype-project-monogram.tsx`, `layout-prototype-project-scope.tsx`, `layout-prototype-provider.tsx` (24 files, ticket #1535), and the three CSS files of the chat home layout.

The Markdown renderer changes each Markdown node into an element. A row with "Markdown renderer" in the note is such an element.

## The parts of this file

The file is in parts, because one file has a size limit.

| Part                                                                                                                                          | Holds                                                                       | Rows |
| --------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- | ---- |
| [prototype-ui-parts-list-chat-home-markdown-messages-notices-rows](./prototype-ui-parts-list-chat-home-markdown-messages-notices-rows.md)     | Rows                                                                        | —    |
| [prototype-ui-parts-list-chat-home-markdown-messages-notices-rows-2](./prototype-ui-parts-list-chat-home-markdown-messages-notices-rows-2.md) | Rows; Scroll regions; Looked at, and a part does not fit; Files with no row | —    |
