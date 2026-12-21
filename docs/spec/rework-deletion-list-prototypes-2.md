# Rework deletion list: the UI prototypes, part 2

Part of [Rework deletion list](./rework-deletion-list.md). [Part 1](./rework-deletion-list-prototypes-1.md) has the rule, the routes, the fixture stores and the components.

## The prototype Scenarios

Files are in `packages/scenarios/src/`. Each file is **Deleted** with its screen. A file holds one Scenario that opens each state of one part of a prototype and saves a picture with the ID of the state as its name: 54 files, 1,019 states. `packages/scenarios/AGENTS.md` tells how to run them.

| File                                                             | Lines | States | Screen                                               |
| ---------------------------------------------------------------- | ----- | ------ | ---------------------------------------------------- |
| `prototype-states-chat-home-home-and-panel.scenario.mjs`         | 118   | 10     | The app shell and the thread list                    |
| `prototype-states-chat-home-hover.scenario.mjs`                  | 71    | 7      | The app shell and the thread list                    |
| `prototype-states-chat-home-row-controls.scenario.mjs`           | 232   | 19     | The app shell and the thread list                    |
| `prototype-states-chat-home-sidebar.scenario.mjs`                | 196   | 16     | The app shell and the thread list                    |
| `prototype-states-chat-home-thread-list.scenario.mjs`            | 267   | 18     | The app shell and the thread list                    |
| `prototype-states-chat-thread-bar-states.scenario.mjs`           | 112   | 9      | The open thread                                      |
| `prototype-states-chat-thread-composer-input.scenario.mjs`       | 125   | 10     | The open thread                                      |
| `prototype-states-chat-thread-composer.scenario.mjs`             | 281   | 21     | The open thread                                      |
| `prototype-states-chat-thread-formatting.scenario.mjs`           | 202   | 20     | The open thread                                      |
| `prototype-states-chat-thread-header.scenario.mjs`               | 124   | 11     | The open thread                                      |
| `prototype-states-chat-thread-messages.scenario.mjs`             | 311   | 23     | The open thread                                      |
| `prototype-states-chat-thread-notices.scenario.mjs`              | 190   | 20     | The open thread                                      |
| `prototype-states-chat-thread-requests.scenario.mjs`             | 179   | 16     | The open thread                                      |
| `prototype-states-chat-thread-timeline.scenario.mjs`             | 334   | 30     | The open thread                                      |
| `prototype-states-settings-about.scenario.mjs`                   | 60    | 6      | Settings: About                                      |
| `prototype-states-settings-appearance-interface.scenario.mjs`    | 160   | 13     | Settings: Appearance                                 |
| `prototype-states-settings-appearance-sidebar-rows.scenario.mjs` | 238   | 19     | Settings: Appearance                                 |
| `prototype-states-settings-appearance-themes.scenario.mjs`       | 153   | 16     | Settings: Appearance                                 |
| `prototype-states-settings-appearance-typography.scenario.mjs`   | 172   | 14     | Settings: Appearance                                 |
| `prototype-states-settings-archive.scenario.mjs`                 | 161   | 15     | Settings: Archive                                    |
| `prototype-states-settings-chat.scenario.mjs`                    | 100   | 11     | Settings: Chat                                       |
| `prototype-states-settings-diffs.scenario.mjs`                   | 60    | 6      | Settings: Diffs & pull requests                      |
| `prototype-states-settings-frame.scenario.mjs`                   | 328   | 35     | Settings: the frame                                  |
| `prototype-states-settings-general.scenario.mjs`                 | 81    | 9      | Settings: General                                    |
| `prototype-states-settings-harnesses-add-dialog.scenario.mjs`    | 194   | 16     | Settings: Harnesses                                  |
| `prototype-states-settings-harnesses-editor.scenario.mjs`        | 169   | 14     | Settings: Harnesses                                  |
| `prototype-states-settings-harnesses-list.scenario.mjs`          | 222   | 23     | Settings: Harnesses                                  |
| `prototype-states-settings-harnesses-models.scenario.mjs`        | 252   | 22     | Settings: Harnesses                                  |
| `prototype-states-settings-harnesses-setup.scenario.mjs`         | 242   | 22     | Settings: Harnesses                                  |
| `prototype-states-settings-keybindings-rows.scenario.mjs`        | 294   | 21     | Settings: Keybindings                                |
| `prototype-states-settings-keybindings-when.scenario.mjs`        | 183   | 17     | Settings: Keybindings                                |
| `prototype-states-settings-keybindings.scenario.mjs`             | 256   | 23     | Settings: Keybindings                                |
| `prototype-states-settings-model-picker.scenario.mjs`            | 300   | 27     | Settings: the model picker of a model setting        |
| `prototype-states-settings-problems.scenario.mjs`                | 207   | 25     | Settings: the frame (a Settings file with a problem) |
| `prototype-states-settings-projects-actions.scenario.mjs`        | 261   | 20     | Settings: Projects                                   |
| `prototype-states-settings-projects-icon.scenario.mjs`           | 204   | 17     | Settings: Projects                                   |
| `prototype-states-settings-projects-repositories.scenario.mjs`   | 238   | 20     | Settings: Projects                                   |
| `prototype-states-settings-projects.scenario.mjs`                | 192   | 18     | Settings: Projects                                   |
| `prototype-states-settings-source-control.scenario.mjs`          | 383   | 37     | Settings: Source control & issues                    |
| `prototype-states-settings-threads-snooze.scenario.mjs`          | 163   | 12     | Settings: Threads                                    |
| `prototype-states-settings-threads.scenario.mjs`                 | 284   | 31     | Settings: Threads                                    |
| `prototype-states-settings-tools-dialog.scenario.mjs`            | 287   | 28     | Settings: Tools                                      |
| `prototype-states-settings-tools.scenario.mjs`                   | 299   | 33     | Settings: Tools                                      |
| `prototype-states-settings-worktrees.scenario.mjs`               | 361   | 35     | Settings: Worktrees                                  |
| `prototype-states-workflow-editor-chat-and-import.scenario.mjs`  | 275   | 20     | The Workflow editor                                  |
| `prototype-states-workflow-editor-composer.scenario.mjs`         | 297   | 28     | The Workflow editor                                  |
| `prototype-states-workflow-editor-page.scenario.mjs`             | 301   | 34     | The Workflow editor                                  |
| `prototype-states-workflow-editor-text-and-agent.scenario.mjs`   | 185   | 14     | The Workflow editor                                  |
| `prototype-states-workflow-editor-triggers.scenario.mjs`         | 248   | 23     | The Workflow editor                                  |
| `prototype-states-workflows-runs-main.scenario.mjs`              | 179   | 15     | The Runs in the main layout                          |
| `prototype-states-workflows-runs-narrow.scenario.mjs`            | 135   | 10     | The Runs in the main layout                          |
| `prototype-states-workflows-runs-sidebar-lists.scenario.mjs`     | 143   | 11     | The Runs in the main layout                          |
| `prototype-states-workflows-runs-sidebar.scenario.mjs`           | 176   | 17     | The Runs in the main layout                          |
| `prototype-states-workflows-runs-variants.scenario.mjs`          | 90    | 12     | The Runs in the main layout                          |

Three more files go with the last prototype Scenario that uses them:

| File                                  | Lines |
| ------------------------------------- | ----- |
| `prototype-states-chat-thread.mjs`    | 121   |
| `prototype-states-workflows-runs.mjs` | 80    |
| `prototype-states.mjs`                | 102   |

## Other things that the prototypes added

| Thing                                                                                          | Where                                                                                                      | Verdict                                                                                                                                                            |
| ---------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| The Playwright project `prototype-states`, and the script `prototype-states`                   | `packages/scenarios/playwright.config.mjs`, `packages/scenarios/package.json`                              | Deleted with the last prototype Scenario                                                                                                                           |
| The script `scenarios:states`                                                                  | The root `package.json`                                                                                    | Deleted with the last prototype Scenario                                                                                                                           |
| The CI workflow "Prototype States"                                                             | `.github/workflows/prototype-states.yml`                                                                   | Deleted with the last prototype Scenario                                                                                                                           |
| The format option for a wide table                                                             | `oxfmt.config.ts`, the `overrides` entry                                                                   | The catalog files go out of it when [the data files](https://github.com/audio-dog/cogwork/issues/1769) take their rows; the entry goes with the list of components |
| `@shadcn/helpers`, `@tanstack/ai-client`, `@tanstack/ai-react`, `yaml`                         | Dependencies of `apps/desktop`                                                                             | Deleted with `/layout-prototype` (SS-05, SS-50, SS-53: the build does not use `useChat` or `ChatClient`)                                                           |
| `katex`, `pele`                                                                                | Dependencies of `apps/desktop`                                                                             | Kept: they serve LP-248                                                                                                                                            |
| `@tanstack/hotkeys`, `@tanstack/react-hotkeys`                                                 | Dependencies of `apps/desktop`                                                                             | Kept: SP-D3 makes TanStack Hotkeys the library for keybindings                                                                                                     |
| `kbd.tsx`, `questionnaire.tsx`, `slider.tsx`                                                   | `packages/ui/src/components/`                                                                              | Kept: they are parts (catalog part 29 of the chat home layout, LP-261, SP-D13)                                                                                     |
| `command.tsx` and its dependency `cmdk`                                                        | `packages/ui/src/components/`, `packages/ui/package.json`                                                  | Kept: a part, added with the shadcn CLI for the search of the Settings sidebar                                                                                     |
| The catalogs and their pictures                                                                | `docs/research/*-prototype-catalog*.md`, `docs/research/settings-pages-*.md`, `docs/research/*-prototype/` | They stay as they are until the data files take their rows                                                                                                         |
| [The list of the states with no picture](./prototype-states-with-no-picture.md)                | `docs/spec/prototype-states-with-no-picture*.md`                                                           | Deleted with the last prototype Scenario                                                                                                                           |
| [The list of components that do not use a part of `packages/ui`](./prototype-ui-parts-list.md) | `docs/spec/prototype-ui-parts-list*.md`                                                                    | Deleted with the last prototype component                                                                                                                          |
