# What the rework deletes in the desktop app: the files that are kept

The [first file](deletion-desktop.md) of the area tells what the area is. The files in this part are
kept. The row of a file that moves gives its new folder.

## The renderer

These files are the start of the window, the client of the daemon, and helpers that many features use.

<!-- decisions:rows RD-937, RD-938, RD-940, RD-941, RD-942, RD-922, RD-924, RD-925, RD-926, RD-813, RD-818, RD-836, RD-930, RD-934 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **RD-937** (decision, shared, proof: structure-check) `app.tsx` | 15 | Kept | `same` | CS-07 | Mounts the atom registry and the router. · Reason: Root files · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-desktop-features-2.md)
- **RD-938** (decision, shared, proof: structure-check) `env.d.ts` | 1 | Kept | `same` | — | The Vite client types. · Reason: Root files · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-desktop-features-2.md)
- **RD-940** (decision, shared, proof: structure-check) `routeTree.gen.ts` | 485 | Kept | `same` | CS-07 | Generated. The route generator writes it again from the routes. · Reason: Root files · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-desktop-features-2.md)
- **RD-941** (decision, shared, proof: structure-check) `router.tsx` | 21 | Kept | `same` | CS-07 | The router with a memory history. · Reason: Root files · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-desktop-features-2.md)
- **RD-942** (decision, shared, proof: structure-check) `../index.html` | 17 | Kept | `same` | — | The HTML page of the renderer. · Reason: Root files · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-desktop-features-2.md)
- **RD-922** (decision, shared, proof: structure-check) `daemon/atom-registry.ts` | 16 | Kept | `same` | CS-07 | The atom registry of the daemon client. · Reason: `daemon/` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-desktop-features-2.md)
- **RD-924** (decision, shared, proof: structure-check) `daemon/electron-bridge.ts` | 9 | Kept | `same` | SS-57 | The bridge object for the RPC frames. · Reason: `daemon/` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-desktop-features-2.md)
- **RD-925** (decision, shared, proof: structure-check) `daemon/process-health.ts` | 121 | Kept | `same` | DL-15 (inferred) | Health samples of the renderer for the performance sensor. · Reason: `daemon/` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-desktop-features-2.md)
- **RD-926** (decision, shared, proof: structure-check) `daemon/protocol.ts` | 205 | Kept | `same` | SS-57 | The RPC protocol over the Electron IPC, with reconnect. · Reason: `daemon/` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-desktop-features-2.md)
- **RD-813** (decision, shared, proof: structure-check) `features/daemon-failure.ts` | 13 | Kept | `daemon` | CS-07 | The message of an RPC that failed. · Reason: `features/` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-desktop-features-1.md)
- **RD-818** (decision, shared, proof: structure-check) `features/format.ts` | 31 | Kept | `packages/ui/src/lib` | CS-07 (inferred) | Plural, relative time, elapsed time, duration. 13 files import it. · Reason: `features/` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-desktop-features-1.md)
- **RD-836** (decision, shared, proof: structure-check) `features/use-now.ts` | 19 | Kept | `store` | CS-07 | A clock atom for relative times. · Reason: `features/` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-desktop-features-1.md)
- **RD-930** (decision, shared, proof: structure-check) `store/local-storage-runtime.ts` | 4 | Kept | `same` | SET-07 (inferred) | The `localStorage` runtime for what the app remembers from use. · Reason: `store/` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-desktop-features-2.md)
- **RD-934** (decision, shared, proof: structure-check) `testing/settle.ts` | 5 | Kept | `same` | CS-07 | Test helper: runs an interaction inside `act`. · Reason: `testing/` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-desktop-features-2.md)
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The main process

These files start the daemon, connect the window to it, and measure the process.

<!-- decisions:rows RD-1001, RD-1002, RD-1029, RD-1003, RD-1006, RD-1007, RD-1008, RD-1009, RD-1013, RD-1014, RD-1015, RD-1016, RD-1017, RD-1019, RD-1022, RD-1025, RD-1106 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **RD-1001** (decision, shared, proof: structure-check) `main/daemon-bridge.ts` | 85 | Kept | `same` | SS-57 | Connects to the daemon socket and passes each frame to the renderer. · Reason: A. `apps/desktop/src/main`, `preload`, `shared` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-desktop-main-1.md)
- **RD-1002** (decision, shared, proof: structure-check) `main/data-folder.ts` | 29 | Kept | `same` | DF-04, DF-06 | Reads `DataFolder` and sets `userData`, `sessionData`, `crashDumps` and the HTTP cache limit. Built. · Reason: A. `apps/desktop/src/main`, `preload`, `shared` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-desktop-main-1.md)
- **RD-1029** (finding, shared, proof: none, a finding of the deletion list: new code or a fact, no verdict) The Data folder | DF-01 to DF-07 | Built: `main/data-folder.ts` reads `DataFolder` with its `cache` group. The new locations (SS-11, SET-02, SET-12) belong to the daemon, and this file needs no change for them. · Reason: Not in these folders today · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-desktop-main-1.md)
- **RD-1003** (decision, shared, proof: structure-check) `main/desktop-environment.ts` | 182 | Kept | `same` | — | Reads the environment of the login shell for the daemon process. · Reason: A. `apps/desktop/src/main`, `preload`, `shared` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-desktop-main-1.md)
- **RD-1006** (decision, shared, proof: structure-check) `main/engine-supervisor-fixtures.ts` | 210 | Kept | `same` | — | Test fixtures of the supervisor. · Reason: A. `apps/desktop/src/main`, `preload`, `shared` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-desktop-main-1.md)
- **RD-1007** (decision, shared, proof: structure-check) `main/engine-supervisor-output.ts` | 56 | Kept | `same` | — | Writes the output lines of the daemon process to the log. · Reason: A. `apps/desktop/src/main`, `preload`, `shared` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-desktop-main-1.md)
- **RD-1008** (decision, shared, proof: structure-check) `main/engine-supervisor-profile.ts` | 106 | Kept | `same` | — | Sends a profile request to the daemon process and reads the answer. · Reason: A. `apps/desktop/src/main`, `preload`, `shared` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-desktop-main-1.md)
- **RD-1009** (decision, shared, proof: structure-check) `main/engine-supervisor.ts` | 413 | Kept | `same` | — | Starts, restarts and stops the CLI daemon as a child process. · Reason: A. `apps/desktop/src/main`, `preload`, `shared` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-desktop-main-1.md)
- **RD-1013** (decision, shared, proof: structure-check) `main/logger.ts` | 42 | Kept | `same` | DF-03 | Writes the main log in the `cache` group of the Data folder. · Reason: A. `apps/desktop/src/main`, `preload`, `shared` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-desktop-main-1.md)
- **RD-1014** (decision, shared, proof: structure-check) `main/process-health.ts` | 85 | Kept | `same` | DL-15 (inferred) | Samples the health of the main process for the performance sensor. · Reason: A. `apps/desktop/src/main`, `preload`, `shared` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-desktop-main-1.md)
- **RD-1015** (decision, shared, proof: structure-check) `main/quit.ts` | 27 | Kept | `same` | — | Runs the shutdown before the app quits. · Reason: A. `apps/desktop/src/main`, `preload`, `shared` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-desktop-main-1.md)
- **RD-1016** (decision, shared, proof: structure-check) `main/socket-fixtures.ts` | 11 | Kept | `same` | — | Test fixtures: a socket in a temporary folder. · Reason: A. `apps/desktop/src/main`, `preload`, `shared` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-desktop-main-1.md)
- **RD-1017** (decision, shared, proof: structure-check) `main/socket-probe.ts` | 10 | Kept | `same` | — | Tests if a daemon listens on the socket. · Reason: A. `apps/desktop/src/main`, `preload`, `shared` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-desktop-main-1.md)
- **RD-1019** (decision, shared, proof: structure-check) `main/wait-for-socket.ts` | 27 | Kept | `same` | — | Waits until the daemon listens, 10 seconds at most. · Reason: A. `apps/desktop/src/main`, `preload`, `shared` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-desktop-main-1.md)
- **RD-1022** (decision, shared, proof: structure-check) `preload/index.d.ts` | 10 | Kept | `same` | — | The types of `window.cogwork` and `window.electron`. · Reason: A. `apps/desktop/src/main`, `preload`, `shared` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-desktop-main-1.md)
- **RD-1025** (decision, shared, proof: structure-check) `shared/process-health.ts` | 6 | Kept | `same` | — | Two pure functions for the health samples. · Reason: A. `apps/desktop/src/main`, `preload`, `shared` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-desktop-main-1.md)
- **RD-1106** (decision, shared, proof: structure-check) `electron-window-state` | `main/window.ts` | Stays | The window bounds are not a setting (SET-07). · Reason: D. `apps/desktop/package.json` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-desktop-main-2.md)
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The components package

The features use these parts. A part that a feature changes or needs first is a row of that feature.

<!-- decisions:rows RD-1030, RD-1038 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **RD-1030** (decision, shared, proof: structure-check) `components/`: 45 of its 46 files | 5,023 | Kept | LP-D8 | The primitives that the shadcn CLI makes. The rework uses them. `theme-provider.tsx` is the other file. · Reason: C. `packages/ui/src` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-desktop-main-1.md)
- **RD-1038** (decision, shared, proof: structure-check) `hooks/` | 16 | Kept | — | `use-mobile.ts` and `.gitkeep`. · Reason: C. `packages/ui/src` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-desktop-main-1.md)
<!-- prettier-ignore-end -->
<!-- decisions:end -->
