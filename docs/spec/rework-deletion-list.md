# Rework deletion list

What the rework to the chat and to agent-driven Workflows deletes, reworks and keeps, for each source
file. [#1532](https://github.com/audio-dog/cogwork/issues/1532) decided it, and ADRs
[0070](../adr/0070-the-harness-layer-is-a-package-and-one-table-of-imports-holds-the-modules-of-the-engine.md)
and [0071](../adr/0071-cogwork-gives-a-harness-four-things-and-reads-no-agent-file-of-the-person.md)
record the target structure.

This list describes the code on `main` at `533cd4dee`. The UI prototypes came to `main` after that
commit ([#1771](https://github.com/audio-dog/cogwork/issues/1771)): their two parts describe them on
2026-12-18, and the totals below do not count them. The chat spec and the Workflows spec take
their deletion list from it. The build ticket that replaces a system deletes all that goes with it
in the same change. After that, the root of `packages/engine/src` is the list of what is left.

## How to read a row

- **Deleted:** the file goes. The note names the module that takes its job, or it says that nothing
  replaces it.
- **Reworked:** the job stays, and the code changes for the decision in the row.
- **Kept:** the file moves to its target with no change of behaviour.
- **Target:** a module folder of the engine (`packages/engine/src/<module>/`), a feature folder of
  the renderer, a package, or `same` when the file stays in its package.
- **Decision:** the ID of the decision that gives the verdict. `(inferred)` means that no decision
  names the file, and the verdict follows from a decision on its system or on its only users. `—`
  means that no decision touches the file.
- A test file and a fixtures file follow their source file. A fixtures file has a row only when its
  verdict is different.

## The decision IDs

| ID       | Decided in                                                                                               |
| -------- | -------------------------------------------------------------------------------------------------------- |
| CS, DL   | [#1532](https://github.com/audio-dog/cogwork/issues/1532), the structure and the deletion decisions      |
| SP       | [#1689](https://github.com/audio-dog/cogwork/issues/1689#issuecomment-7599474574), the Permission modes  |
| AM       | [#1524](https://github.com/audio-dog/cogwork/issues/1524#issuecomment-7602635332), what an agent may do  |
| CM       | [#1525](https://github.com/audio-dog/cogwork/issues/1525#issuecomment-7607521082), the conversation      |
| HI       | [#1526](https://github.com/audio-dog/cogwork/issues/1526#issuecomment-7599714008), Harness interaction   |
| TO       | [#1527](https://github.com/audio-dog/cogwork/issues/1527#issuecomment-7717873928), the Tools             |
| WM       | [#1528](https://github.com/audio-dog/cogwork/issues/1528#issuecomment-7746790474), the Workflow model    |
| SS       | [#1529](https://github.com/audio-dog/cogwork/issues/1529#issuecomment-7717615793), storage and streaming |
| GC       | [#1530](https://github.com/audio-dog/cogwork/issues/1530#issuecomment-7747664764), Git in the chat       |
| NW       | [#1681](https://github.com/audio-dog/cogwork/issues/1681#issuecomment-7744302926), no item waits         |
| PO       | [#1698](https://github.com/audio-dog/cogwork/issues/1698#issuecomment-7745561907), the Harness process   |
| PM       | [#1708](https://github.com/audio-dog/cogwork/issues/1708#issuecomment-7745498396), the Project model     |
| SET      | [#1709](https://github.com/audio-dog/cogwork/issues/1709#issuecomment-7745832086), the settings system   |
| HA       | [#1711](https://github.com/audio-dog/cogwork/issues/1711#issuecomment-7785113381), Harness accounts      |
| DF       | [#1533](https://github.com/audio-dog/cogwork/issues/1533#issuecomment-7602644620), the Data folder       |
| LP       | The layout catalog of [#1535](https://github.com/audio-dog/cogwork/issues/1535)                          |
| MS, more | A feature of [the feature decisions](https://github.com/audio-dog/cogwork/issues/1523)                   |

## The parts

- The engine, base modules: [part 1](./rework-deletion-list-engine-base-1.md),
  [part 2](./rework-deletion-list-engine-base-2.md) (with the Control store tables)
- The engine, AFK modules: [part 1](./rework-deletion-list-engine-afk-1.md),
  [part 2](./rework-deletion-list-engine-afk-2.md)
- [The engine, Harness code and owned tools](./rework-deletion-list-engine-harness.md)
- The engine, vendors, the daemon and the rest: [part 1](./rework-deletion-list-engine-top-1.md),
  [part 2](./rework-deletion-list-engine-top-2.md) (with the Plugin bundles, the operating
  instructions and the dependencies)
- The contracts package: [part 1](./rework-deletion-list-contracts-1.md),
  [part 2](./rework-deletion-list-contracts-2.md) (the schemas of each file)
- [The RPC contract](./rework-deletion-list-contracts-rpc.md)
- The CLI and the daemon host: [part 1](./rework-deletion-list-cli-1.md),
  [part 2](./rework-deletion-list-cli-2.md)
- The Harness packages, the patches and the dependencies:
  [part 1](./rework-deletion-list-harness-packages-1.md),
  [part 2](./rework-deletion-list-harness-packages-2.md) (the other packages and the scripts)
- The desktop app, main process: [part 1](./rework-deletion-list-desktop-main-1.md) (with
  `packages/ui`), [part 2](./rework-deletion-list-desktop-main-2.md) (the dependencies)
- The desktop renderer, components: [part 1](./rework-deletion-list-desktop-components-1.md),
  [part 2](./rework-deletion-list-desktop-components-2.md)
- The desktop renderer, features, routes and state:
  [part 1](./rework-deletion-list-desktop-features-1.md),
  [part 2](./rework-deletion-list-desktop-features-2.md)
- The UI prototypes: [part 1](./rework-deletion-list-prototypes-1.md) (the rule, the routes, the
  fixture stores and the components), [part 2](./rework-deletion-list-prototypes-2.md) (the state
  Scenarios and the other things that the prototypes added)

## The totals

Source files that are not tests, with their lines.

| Area                              | Deleted      | Reworked     | Kept         |
| --------------------------------- | ------------ | ------------ | ------------ |
| The engine                        | 81 / 13,530  | 105 / 22,975 | 53 / 7,533   |
| The contracts package             | 5 / 1,276    | 23 / 4,154   | 6 / 121      |
| The CLI and the daemon host       | 8 / 1,665    | 19 / 3,455   | 24 / 1,940   |
| The Harness packages and the rest | 9 / 1,643    | 15 / 3,338   | 21 / 1,623   |
| The desktop app                   | 93 / 15,155  | 67 / 9,193   | 51 / 3,727   |
| **All**                           | 196 / 33,269 | 229 / 43,115 | 155 / 14,944 |

Of the 56 RPCs, 14 go, 26 change and 16 stay. Of the 23 Control store tables, 11 go, 6 change and 6
stay. Of the four patches, two go.

## The systems of the engine

| System today                                    | Verdict        | Decision            | After the rework                                  |
| ----------------------------------------------- | -------------- | ------------------- | ------------------------------------------------- |
| The daemon host, the RPC handlers, the commands | Reworked       | CS-11               | `daemon`                                          |
| Crash recovery                                  | Reworked       | CM-04, PO-43        | The sweep of Claims stays, in `runs`              |
| Start over                                      | Reworked       | DL-06               | `start-over`                                      |
| The daemon event bus                            | Reworked       | SS-58               | `events`                                          |
| The read model and the event publisher          | Reworked       | NW-21, PM-39        | `daemon`                                          |
| The Control store and the schema convergence    | Reworked       | SS-12, CS-17        | `control-store`, `sqlite`                         |
| Coordination                                    | Reworked       | CM-43, NW-21, WM-41 | `coordination`, Claims only                       |
| The Trigger sources                             | Reworked       | WM-08               | `triggers`                                        |
| Trigger observation                             | Reworked       | NW-21               | `triggers`, `work-item-state`                     |
| The Scheduler                                   | Reworked       | NW-42, PO-42        | `scheduler`                                       |
| The Workflow definition and the templates       | Reworked       | WM-05, WM-08        | `workflows`                                       |
| The attention board and the park notice         | Deleted        | NW-21, WM-46        | `work-item-state` calculates a Park               |
| The execution of a Workflow Run                 | Reworked       | CM-04, WM-41        | `runs`                                            |
| The Run plan                                    | Deleted        | WM-52               | The readiness of an MCP server moves to `mcp`     |
| Output actions and the Action plan              | Deleted        | TO-02               | The agent writes during the Run                   |
| The Run ledger and the Run recorder             | Deleted        | SS-58               | `thread-store`, and the Run record in `runs`      |
| The Harness service and the Harness readiness   | Reworked       | HI-12, HA-13        | `packages/harness`, `harness-accounts`            |
| The external Harness runtime                    | Deleted        | DL-02, PO-20        | `packages/harness` and the three adapter packages |
| The provider runner                             | Deleted        | DL-01               | It comes back with the owned runtime              |
| Subagents                                       | Deleted        | TO-04, DL-05, DL-08 | The `thread-start` Tool                           |
| The owned tools and the File-diff feed          | Deleted        | DL-01, GC-45        | The checkpoints of `git`                          |
| The engine tools                                | Reworked       | TO-04, DL-11, DL-12 | `stacks`, `cogwork-tools`; three tools go         |
| The source control port                         | Reworked       | GC-74               | `source-control`                                  |
| The issue tracker port                          | Reworked       | TO-02               | `issue-tracker`, reads only                       |
| The GitHub adapter and the Linear adapter       | Kept, reworked | GC-70, WM-38        | `github`, `linear`                                |
| Worktrees and Git                               | Reworked       | GC-04, GC-15, GC-60 | `git`                                             |
| The registry of Workspaces                      | Reworked       | PM-39               | `projects`                                        |
| Connections and the Credential store            | Kept, reworked | DL-01, CS-06        | `connections`                                     |
| Plugins                                         | Reworked       | AM-01, DL-08, DL-09 | `plugins`                                         |
| The Tool gate                                   | Deleted        | DL-04               | The check of an MCP server stays, in `mcp`        |
| The Context assembler and the scan              | Deleted        | DL-08               | Each Harness loads the files of the person        |
| Slack                                           | Kept, reworked | DL-07               | `slack`; the write actions go                     |
| Granola                                         | Kept           | DL-15               | `granola`                                         |
| The performance sensor                          | Kept           | DL-15               | `performance`                                     |
| The Replay runner                               | Deleted        | DL-14               | Nothing replaces it                               |
| The test support                                | Kept           | CS-23               | `testing`                                         |

## What a build ticket must know

- **The Activity session of the renderer goes, and 12 files that stay import it.** The build writes
  the Board atom in `daemon` of the renderer first.
- **The proof of the patches moves.** One test proves the four patches through the patched Claude
  Code adapter of TanStack AI, which goes. The two patches that stay get a new proof in
  `packages/harness-claude`.
- **The Credential store file gets its token refresh functions through a port.** It moves to
  `connections`, and the four functions are in sign-in files of the CLI.
- **The secret scrub is written again in `packages/harness`.** Its two files go with the external
  Harness runtime, and its job stays (SP, row 23).
- **`mcp` takes two helpers from `tool-gate-http.ts`** before that file goes: the check of an MCP
  server imports them.
- **The three fake Harness CLIs move to the new adapter packages.** A Scenario starts them, and
  each one must speak the transport of its new adapter.
- **`scripts/refuse-pull-request-creation.mjs` goes** with the build that removes the Output action
  that opens a pull request. After that, the agent opens it.
- **No file builds a desktop menu today.** The menu of SET-11 is new code.

## Not decided here

- **The rule of ADR 0032:** a Run does not start when its Work item links a page and no MCP server
  that reads it is ready. No grill named it. The list keeps `resource-references.ts`, and the
  Workflows spec confirms it.
- **Which daemon limits stay,** and the pause of the Scheduler in the app: the Workflows spec.
- **The Plugin pages and the Settings pages of the renderer:** the Settings prototype
  ([#1739](https://github.com/audio-dog/cogwork/issues/1739)) decides which of the carried files
  stay.
- **The folders of `contracts`:** the build names them in the table of modules
  ([#1751](https://github.com/audio-dog/cogwork/issues/1751)).
