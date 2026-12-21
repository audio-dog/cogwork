# Rework deletion list: the UI prototypes, part 1

Part of [Rework deletion list](./rework-deletion-list.md). [Part 2](./rework-deletion-list-prototypes-2.md) has the prototype Scenarios and the other things that the prototypes added.

A UI prototype is a throwaway route of the desktop renderer with scripted data. The maintainer accepted four of them by sight: the chat home layout ([#1535](https://github.com/audio-dog/cogwork/issues/1535)), the Workflow editor ([#1536](https://github.com/audio-dog/cogwork/issues/1536)), the Settings pages ([#1739](https://github.com/audio-dog/cogwork/issues/1739)), and the Workflows and the Runs in the main layout ([#1755](https://github.com/audio-dog/cogwork/issues/1755)). They are on `main` since [#1771](https://github.com/audio-dog/cogwork/issues/1771), because a build ticket for a screen starts from the component of the prototype ([DC-16](https://github.com/audio-dog/cogwork/issues/1714#issuecomment-7851319138)). Each file in this part is **Deleted**: no prototype file stays after the rework.

Paths are relative to `apps/desktop/src/renderer/src/`. The numbers are those of 2026-12-18.

## The rule

- **The build ticket that makes a screen deletes the route of that screen.** With the route go the components, the fixture stores and the prototype Scenarios of that screen, in the same change. A fixture store is a file in `store/` that holds the scripted data and the state of a prototype in atoms. A prototype Scenario is a Scenario that opens each state of a prototype and saves a picture of it (part 2).
- **A route holds more than one screen.** `/layout-prototype` holds four screens and `/settings-prototype` holds 13 pages. The build ticket of a screen deletes the files of its screen: the tables give the screen of each file. The build ticket that makes the last screen of a route deletes the route file and what all its screens share.
- **The screen of a file comes from its name.** A file of one screen can import a file of a different screen. `pnpm knip` fails when a change leaves a file or an export with no user, so it shows what a build ticket must delete also, and a file that a different screen still uses stays until that screen is built.
- **A build ticket takes the component, not the data.** It moves the component of the prototype to its feature folder and connects it to real data (DC-16). What it does not move, it deletes.
- **The picture compare needs the prototype picture** ([DC-15](https://github.com/audio-dog/cogwork/issues/1714#issuecomment-7851319138)). A pull request that deletes a prototype screen compares its pictures with the pictures of the prototype Scenarios on its base commit.

## The routes

| File                            | Lines | Address               | Screens                                                                                              | Search params                                                                                             |
| ------------------------------- | ----- | --------------------- | ---------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `routes/layout-prototype.tsx`   | 72    | `/layout-prototype`   | The app shell and the thread list; the open thread; the runs in the main layout; the workflow editor | `surface`, `layout`, `editor`, `workflow`, `state`, `thread`, `notices`, `toolCalls`, `needsYou`, `cause` |
| `routes/settings-prototype.tsx` | 29    | `/settings-prototype` | The 13 Settings pages and their frame                                                                | `page`, `project`, `jump`, `problems`                                                                     |

The nav of the product has one link to a prototype: "Chat home (prototype)" in `components/nav-sidebar.tsx`. That file is Deleted (CS-07), and the link goes with it or with the route, whichever is first. `router.tsx` has two calls for the prototypes (`initialEntriesWithPrototype`, `keepPrototypePlaceInHash`); they go with the last route.

## The fixture stores

| File                                           | Lines | Screen                                                                           |
| ---------------------------------------------- | ----- | -------------------------------------------------------------------------------- |
| `store/layout-prototype-chat.ts`               | 116   | The open thread                                                                  |
| `store/layout-prototype-chrome.ts`             | 26    | The open thread                                                                  |
| `store/layout-prototype-composer.ts`           | 36    | The open thread                                                                  |
| `store/layout-prototype-markdown.ts`           | 28    | The open thread                                                                  |
| `store/layout-prototype-messages.ts`           | 21    | The open thread                                                                  |
| `store/layout-prototype-notices.ts`            | 52    | The open thread                                                                  |
| `store/layout-prototype-requests.ts`           | 73    | The open thread                                                                  |
| `store/layout-prototype-runs.ts`               | 23    | The Runs in the main layout                                                      |
| `store/layout-prototype-needs-you.ts`          | 21    | The Runs in the main layout                                                      |
| `store/layout-prototype-tool-cards.ts`         | 22    | The open thread                                                                  |
| `store/layout-prototype-work-log.ts`           | 28    | The open thread                                                                  |
| `store/layout-prototype.ts`                    | 45    | The app shell and the thread list                                                |
| `store/settings-prototype.ts`                  | 18    | Settings: the frame (the Settings files of the prototype)                        |
| `store/workflow-editor-prototype-import.ts`    | 21    | The Workflow editor                                                              |
| `store/workflow-editor-prototype-location.ts`  | 44    | Each prototype: the place in the hash of the window. It goes with the last route |
| `store/workflow-editor-prototype-variant-a.ts` | 61    | The Workflow editor, variant A (rejected)                                        |
| `store/workflow-editor-prototype-variant-b.ts` | 53    | The Workflow editor, variant B (rejected)                                        |
| `store/workflow-editor-prototype-variant-c.ts` | 73    | The Workflow editor, variant C (rejected)                                        |
| `store/workflow-editor-prototype-variant-d.ts` | 12    | The Workflow editor, variant D (accepted)                                        |
| `store/workflow-editor-prototype.ts`           | 68    | The Workflow editor                                                              |

## The components

297 files with 54,860 lines in `components/`. One row is one group of files.

| Files                                                                                                                                                                                     | Count | Lines  | Screen                                                           |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- | ------ | ---------------------------------------------------------------- |
| `layout-prototype.css`, `layout-prototype-{bar,context,data,frame,motion,parts,provider,shell}.*`, `layout-prototype-project-*`, `layout-prototype-sidebar*`, `layout-prototype-thread-*` | 19    | 3,494  | The app shell and the thread list                                |
| `layout-prototype-{chat,chrome,composer,markdown,messages,notices,requests,timeline,tool-cards,work-log}*`, `layout-prototype-pending.ts`                                                 | 72    | 14,905 | The open thread                                                  |
| `layout-prototype-runs-*`                                                                                                                                                                 | 9     | 1,183  | The Runs in the main layout                                      |
| `layout-prototype-needs-you*`                                                                                                                                                             | 8     | 1,113  | The Runs in the main layout                                      |
| `workflow-editor-prototype.tsx`, `workflow-editor-prototype-{bar,catalog,context,data,list,provider}.*`, `workflow-editor-prototype-{chat,document,import}*`                              | 29    | 4,582  | The Workflow editor                                              |
| `workflow-editor-prototype-variant-d*`                                                                                                                                                    | 2     | 171    | The Workflow editor, variant D (accepted)                        |
| `workflow-editor-prototype-variant-a*`                                                                                                                                                    | 24    | 3,682  | The Workflow editor, variant A (rejected)                        |
| `workflow-editor-prototype-variant-b*`                                                                                                                                                    | 24    | 4,230  | The Workflow editor, variant B (rejected)                        |
| `workflow-editor-prototype-variant-c*`                                                                                                                                                    | 28    | 4,515  | The Workflow editor, variant C (rejected)                        |
| `settings-prototype.css`, `settings-prototype-*` that is not a page file, `settings-prototype-page-registry.tsx`, `settings-prototype-page-settings*`                                     | 17    | 2,234  | Settings: the frame                                              |
| `settings-prototype-page-about*`                                                                                                                                                          | 2     | 125    | Settings: About                                                  |
| `settings-prototype-page-appearance*`                                                                                                                                                     | 10    | 2,445  | Settings: Appearance                                             |
| `settings-prototype-page-archive*`                                                                                                                                                        | 2     | 339    | Settings: Archive                                                |
| `settings-prototype-page-chat*`                                                                                                                                                           | 2     | 188    | Settings: Chat                                                   |
| `settings-prototype-page-diffs*`                                                                                                                                                          | 2     | 170    | Settings: Diffs & pull requests                                  |
| `settings-prototype-page-general*`                                                                                                                                                        | 2     | 189    | Settings: General                                                |
| `settings-prototype-page-harnesses*`                                                                                                                                                      | 12    | 2,985  | Settings: Harnesses                                              |
| `settings-prototype-page-keybindings*`                                                                                                                                                    | 8     | 2,265  | Settings: Keybindings                                            |
| `settings-prototype-page-model-picker*`                                                                                                                                                   | 2     | 168    | Settings: the model picker of a model setting                    |
| `settings-prototype-page-projects*`                                                                                                                                                       | 8     | 2,418  | Settings: Projects                                               |
| `settings-prototype-page-source-control*`                                                                                                                                                 | 5     | 866    | Settings: Source control & issues                                |
| `settings-prototype-page-threads*`                                                                                                                                                        | 5     | 1,133  | Settings: Threads                                                |
| `settings-prototype-page-tools*`                                                                                                                                                          | 9     | 1,977  | Settings: Tools                                                  |
| `settings-prototype-page-worktrees*`                                                                                                                                                      | 3     | 483    | Settings: Worktrees                                              |
| `prototype-switcher.tsx`                                                                                                                                                                  | 1     | 113    | The prototype bar of each prototype. It goes with the last route |

- The Workflow editor is variant D. Variant D uses files of the variants A, B and C, and of the group with no variant. The first build ticket of the Workflow editor deletes what variant D does not use.
- The Workflows and the Runs in the main layout are layout D of `/layout-prototype`. The layouts A, B and C are in `layout-prototype-runs-variant-{a,b,c}.tsx`; the first build ticket of the app shell deletes them.
- `layout-prototype-needs-you*`, `store/layout-prototype-needs-you.ts` and `prototype-states-needs-you.scenario.mjs` are the prototype of a Park and a shared problem in "Needs you" (WR-Q13 of [#1767](https://github.com/audio-dog/cogwork/issues/1767)), added on 2026-12-21. It has three variants behind the search param `needsYou`, and the maintainer did not choose one yet. With no `needsYou` param, layout D is as the maintainer accepted it. The numbers of its rows are those of 2026-12-21.
- `settings-prototype-page-keybindings-hotkeys.test.tsx` is the one test file. It proves how the prototype uses TanStack Hotkeys (SP-D3). The build ticket of the Keybindings page moves it with the code that it tests.
- [The list of components that do not use a part of `packages/ui`](./prototype-ui-parts-list.md) names, for each of these components, what the build ticket changes to a part.
