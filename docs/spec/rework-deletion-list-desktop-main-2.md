# Rework deletion list: the desktop app, main process, part 2

Part of [Rework deletion list](./rework-deletion-list.md). The verdicts and the decision IDs are explained there.

## D. `apps/desktop/package.json`

No decision removes a dependency of `apps/desktop`. The dependencies of DL-01 and DL-02 are in the engine and the Harness packages, and `rg "@tanstack/ai" apps/desktop/src` finds nothing. The rows below are the dependencies that this list touches (ran: `rg -l` for each name in `apps/desktop/src`).

| Dependency                                                     | Importers today                                                     | After the rework                           | Note                                                                                                                 |
| -------------------------------------------------------------- | ------------------------------------------------------------------- | ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| `@dnd-kit/core`, `@dnd-kit/modifiers`, `@dnd-kit/utilities`    | `components/right-panel.tsx`                                        | Not needed, unless a new file imports them | The file is Deleted (CS-07). The tabs of the new right panel and TH-10 (reorder threads) can need them. No decision. |
| `@dnd-kit/sortable`                                            | `components/right-panel.tsx`, `store/right-panel.ts`                | The same                                   | The store uses `arrayMove`.                                                                                          |
| `@tanstack/highlight`                                          | `components/markdown.tsx`                                           | Not needed here                            | The file is Deleted. The prototype imports `@cogwork/ui/lib/highlighter`, and `packages/ui` has its own dependency.  |
| `@tanstack/markdown`                                           | `components/markdown.tsx`                                           | Stays                                      | The Markdown of the prototype uses its parser.                                                                       |
| `@tanstack/react-form`, `@tanstack/react-form-devtools`        | `components/connection-establishment-form.tsx`, `routes/__root.tsx` | Stay                                       | The Connection form is Kept.                                                                                         |
| `electron-window-state`                                        | `main/window.ts`                                                    | Stays                                      | The window bounds are not a setting (SET-07).                                                                        |
| `@shadcn/helpers`, `@tanstack/ai-react`, `@tanstack/ai-client` | The prototype branch only                                           | Do not add                                 | SS-05, SS-50, SS-53: the build does not use `useChat` or `ChatClient`. Catalog part 30: they go with the prototype.  |
| `katex`, `pele`                                                | The prototype branch only                                           | Add                                        | They serve LP-248, which the build keeps.                                                                            |
