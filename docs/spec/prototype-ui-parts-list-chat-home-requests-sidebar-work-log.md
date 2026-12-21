# Chat home layout: requests, sidebar, timeline, tool cards, work log

This file is one part of the list of ticket #1771. The index is [prototype-ui-parts-list.md](./prototype-ui-parts-list.md). It gives the terms and the counts.

Scope of this file: `layout-prototype-requests*.tsx`, `layout-prototype-shell.tsx`, `layout-prototype-sidebar*.tsx`, `layout-prototype-thread-menu.tsx`, `layout-prototype-timeline.tsx`, `layout-prototype-tool-cards*.tsx`, `layout-prototype-work-log*.tsx` (21 files, ticket #1535).

No prototype file imports `trace.tsx`. The full work log is made by hand after `WorkLogLine` and `WorkLogRow` of t3code. Variants A and C of the Workflow editor use the same helpers.

## The parts of this file

The file is in parts, because one file has a size limit.

| Part                                                                                                                                          | Holds                                                                       | Rows |
| --------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- | ---- |
| [prototype-ui-parts-list-chat-home-requests-sidebar-work-log-rows](./prototype-ui-parts-list-chat-home-requests-sidebar-work-log-rows.md)     | Rows                                                                        | —    |
| [prototype-ui-parts-list-chat-home-requests-sidebar-work-log-rows-2](./prototype-ui-parts-list-chat-home-requests-sidebar-work-log-rows-2.md) | Rows; Scroll regions; Looked at, and a part does not fit; Files with no row | —    |
