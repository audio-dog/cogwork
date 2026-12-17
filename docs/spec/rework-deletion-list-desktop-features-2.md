# Rework deletion list: the desktop renderer, features, routes and state, part 2

Part of [Rework deletion list](./rework-deletion-list.md). The verdicts and the decision IDs are explained there.

## `routes/`

| File                                            | Lines | Verdict  | Target               | Decision                                     | Note                                                                                                 |
| ----------------------------------------------- | ----- | -------- | -------------------- | -------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `routes/__root.tsx`                             | 54    | Reworked | `same`               | SS-59 (inferred); LP-G8                      | The Activity session provider goes. One `TooltipProvider` at the root.                               |
| `routes/_app/attention.tsx`                     | 97    | Deleted  | —                    | NW-08 (inferred); LP-157, LP-161             | The Attention route. Replaced by the "Needs you" tab of the Workflows route.                         |
| `routes/_app/connections.tsx`                   | 15    | Deleted  | —                    | CS-07 (inferred)                             | The Connections route. Replaced by a Settings route that composes `features/connections`.            |
| `routes/_app/customize/$facet.tsx`              | 30    | Deleted  | —                    | DL-08                                        | One facet of the Customize page. Nothing replaces it.                                                |
| `routes/_app/customize/index.tsx`               | 9     | Deleted  | —                    | DL-08                                        | Redirect to the default facet. Nothing replaces it.                                                  |
| `routes/_app/customize/plugin.$pluginId.tsx`    | 54    | Deleted  | —                    | DL-08, DL-09 (inferred)                      | The route of one Plugin. Replaced by a Settings route that composes `features/plugins`.              |
| `routes/_app/customize/route.tsx`               | 22    | Deleted  | —                    | DL-08                                        | The layout of the Customize page. Nothing replaces it.                                               |
| `routes/_app/index.tsx`                         | 31    | Reworked | `same`               | CS-07; LP-2, LP-114                          | The home route shows the Feed. It becomes the chat home screen.                                      |
| `routes/_app/route.tsx`                         | 163   | Reworked | `features/app-shell` | CS-07, SS-59, WM-21 (inferred); LP-1 to LP-7 | The shell layout moves to the feature folder. The Activity view and working copy providers go.       |
| `routes/_app/workflows/$workflowId.tsx`         | 17    | Reworked | `same`               | WM-21 (inferred); LP-160                     | It mounts the old editor today. After the rework it composes the editor of one text document.        |
| `routes/_app/workflows/$workflowId_.review.tsx` | 28    | Reworked | `same`               | WM-05 (inferred)                             | The route of the import review.                                                                      |
| `routes/_app/workflows/index.tsx`               | 7     | Reworked | `same`               | CS-07; LP-154 to LP-160                      | It becomes the Workflows page with its three tabs.                                                   |
| `routes/_app/workflows/new.tsx`                 | 11    | Reworked | `same`               | WM-08, WM-21 (inferred)                      | The creation of a Workflow. The blank Operation document goes; the templates stay.                   |
| `routes/_app/workspaces/$workspaceId.tsx`       | 18    | Deleted  | —                    | PM-39 (inferred); LP-25                      | The settings route of one Workspace. Replaced by a Settings route that composes `features/projects`. |
| `routes/settings/$.tsx`                         | 8     | Kept     | `same`               | CS-07                                        | Redirect of an unknown section to General.                                                           |
| `routes/settings/appearance.tsx`                | 90    | Reworked | `features/settings`  | SET-23 (inferred)                            | The theme tiles. The theme comes from the daemon.                                                    |
| `routes/settings/general.tsx`                   | 123   | Reworked | `features/settings`  | SET-23 (inferred)                            | Close to hide, profiling, process captures. It reads the window preferences.                         |
| `routes/settings/index.tsx`                     | 7     | Kept     | `same`               | CS-07                                        | Redirect to General.                                                                                 |
| `routes/settings/providers.tsx`                 | 403   | Reworked | `features/harnesses` | SET-23, SET-06 (inferred)                    | The Harnesses page ("Providers" today). Its body moves to the feature folder.                        |
| `routes/settings/route.tsx`                     | 41    | Reworked | `same`               | SET-09, SET-18 (inferred)                    | The Settings layout with `focus` and `jump`. It gets the Project selector.                           |
| `routes/settings/scheduling.tsx`                | 149   | Reworked | `features/settings`  | WM-50, SS-59 (inferred)                      | The scheduler limits. It reads the Board from the Activity session.                                  |

## `daemon/`

| File                            | Lines | Verdict  | Target | Decision                                         | Note                                                                                      |
| ------------------------------- | ----- | -------- | ------ | ------------------------------------------------ | ----------------------------------------------------------------------------------------- |
| `daemon/atom-registry.ts`       | 16    | Kept     | `same` | CS-07                                            | The atom registry of the daemon client.                                                   |
| `daemon/atoms.ts`               | 186   | Reworked | `same` | SS-58, TO-06, TO-07, WM-46, SET-23, PM-39, SS-51 | The RPC client and its atoms. The atoms of each deleted RPC go; the thread calls are new. |
| `daemon/electron-bridge.ts`     | 9     | Kept     | `same` | SS-57                                            | The bridge object for the RPC frames.                                                     |
| `daemon/process-health.ts`      | 121   | Kept     | `same` | DL-15 (inferred)                                 | Health samples of the renderer for the performance sensor.                                |
| `daemon/protocol.ts`            | 205   | Kept     | `same` | SS-57                                            | The RPC protocol over the Electron IPC, with reconnect.                                   |
| `daemon/working-copy-daemon.ts` | 87    | Deleted  | —      | WM-21                                            | The calls `EditWorkflow` and `PublishWorkflow`. Nothing replaces it.                      |

## `store/`

| File                             | Lines | Verdict  | Target                 | Decision                         | Note                                                                                       |
| -------------------------------- | ----- | -------- | ---------------------- | -------------------------------- | ------------------------------------------------------------------------------------------ |
| `store/chrome.ts`                | 9     | Deleted  | —                      | PM-39 (inferred); LP-22 to LP-29 | The atom of the Workspace filter. Replaced by the Project scope of `features/thread-list`. |
| `store/harness-alerts.ts`        | 11    | Deleted  | —                      | WM-01 (inferred)                 | The dismissed Harness alerts. Nothing replaces it.                                         |
| `store/local-storage-runtime.ts` | 4     | Kept     | `same`                 | SET-07 (inferred)                | The `localStorage` runtime for what the app remembers from use.                            |
| `store/right-panel.ts`           | 213   | Reworked | `features/right-panel` | SS-59 (inferred); LP-148, LP-161 | The tabs of the right panel. The kinds attention, activity and item go.                    |

## `hooks/`

| File                            | Lines | Verdict | Target               | Decision    | Note                                                                |
| ------------------------------- | ----- | ------- | -------------------- | ----------- | ------------------------------------------------------------------- |
| `hooks/use-resizable-width.tsx` | 41    | Kept    | `features/app-shell` | CS-07; LP-5 | A stored width with limits. The sidebar and the right panel use it. |

## `testing/`

| File                             | Lines | Verdict  | Target             | Decision         | Note                                                                           |
| -------------------------------- | ----- | -------- | ------------------ | ---------------- | ------------------------------------------------------------------------------ |
| `testing/configuration.tsx`      | 418   | Reworked | `features/plugins` | DL-08 (inferred) | A static Customize picture for tests. It follows `configuration-provider.tsx`. |
| `testing/settle.ts`              | 5     | Kept     | `same`             | CS-07            | Test helper: runs an interaction inside `act`.                                 |
| `testing/working-copies.ts`      | 25    | Deleted  | —                  | WM-21 (inferred) | Test runtime of the working copies. Nothing replaces it.                       |
| `testing/working-copy-daemon.ts` | 137   | Deleted  | —                  | WM-21 (inferred) | A memory double of the working copy daemon. Nothing replaces it.               |

## Root files

| File               | Lines | Verdict  | Target | Decision          | Note                                                            |
| ------------------ | ----- | -------- | ------ | ----------------- | --------------------------------------------------------------- |
| `app.tsx`          | 15    | Kept     | `same` | CS-07             | Mounts the atom registry and the router.                        |
| `env.d.ts`         | 1     | Kept     | `same` | —                 | The Vite client types.                                          |
| `main.tsx`         | 24    | Reworked | `same` | SET-23 (inferred) | Mounts `ThemeProvider`, which reads `localStorage` today.       |
| `routeTree.gen.ts` | 485   | Kept     | `same` | CS-07             | Generated. The route generator writes it again from the routes. |
| `router.tsx`       | 21    | Kept     | `same` | CS-07             | The router with a memory history.                               |
| `../index.html`    | 17    | Kept     | `same` | —                 | The HTML page of the renderer.                                  |
