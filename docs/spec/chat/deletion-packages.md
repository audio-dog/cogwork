# The deletion list of the CLI, the contracts and the Harness packages

This area has no feature. It places the rows of the [rework deletion list](../rework-deletion-list.md) for
`apps/cli`, `packages/contracts`, the three old Harness packages, the patches, the dependencies and the
scripts of the repository. A row about a system that goes or changes is with the feature whose build
takes the job of the system, or removes its last user: the ticket of that feature prints it. These two
files hold the other rows, and the assumptions of this area. Most of the rows are about a file, a
call or a dependency that no feature changes. The assumptions are about the files that a ticket also changes.

| File                             | Subject                                                                  |
| -------------------------------- | ------------------------------------------------------------------------ |
| This file                        | The daemon host, the telemetry, the RPC contract, a Run, and the Plugins |
| [File 2](deletion-packages-2.md) | The dependencies of the CLI, the Scenarios, the sensor and the scripts   |

## The daemon host and the `cogwork` command

The entry of the process, the edge modules of Node, and the helpers that each command uses.

<!-- decisions:rows RD-103, RD-108, RD-120, RD-122, RD-146, RD-211, RD-216, RD-218, RD-219, RD-220, RD-236 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **RD-103** (decision, shared, proof: structure-check) `commands.ts` | 58 | Kept | same | CS-06 | The shared helpers. `GetControlStore` and `readControlStore` stay. · Reason: Files of `apps/cli/src` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-cli-1.md)
- **RD-108** (decision, shared, proof: structure-check) `data-folder.ts` | 5 | Kept | same | CS-06 | It reads the home folder with `node:os`. · Reason: Files of `apps/cli/src` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-cli-1.md)
- **RD-120** (decision, shared, proof: structure-check) `main.ts` | 22 | Kept | same | CS-06 | The process entry. · Reason: Files of `apps/cli/src` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-cli-1.md)
- **RD-122** (decision, shared, proof: structure-check) `node-fs.ts` | 31 | Kept | same | CS-06 | A Node edge module: the file descriptors of the process profile. · Reason: Files of `apps/cli/src` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-cli-1.md)
- **RD-146** (decision, shared, proof: structure-check) `terminal-text.ts` | 11 | Kept | same | CS-06 | It removes control characters from terminal text. · Reason: Files of `apps/cli/src` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-cli-1.md)
- **RD-211** (decision, shared, proof: structure-check) `login.ts` | no | no | `./node-http`; it reads `process.platform` | Stays. · Reason: The imports that decide CS-06 · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-cli-2.md)
- **RD-216** (decision, shared, proof: structure-check) `node-fs.ts` | `node:fs` | `NodeSink`, `NodeStream` | — | Stays. · Reason: The imports that decide CS-06 · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-cli-2.md)
- **RD-218** (decision, shared, proof: structure-check) `rpc.ts` | `node:os` | `NodeSocket`, `NodeSocketServer` | — | Stays. · Reason: The imports that decide CS-06 · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-cli-2.md)
- **RD-219** (decision, shared, proof: structure-check) `main.ts` | no | `NodeCrypto`, `NodeRuntime`, `NodeServices` | — | Stays. · Reason: The imports that decide CS-06 · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-cli-2.md)
- **RD-220** (decision, shared, proof: structure-check) `data-folder.ts` | `node:os` | no | — | Stays. · Reason: The imports that decide CS-06 · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-cli-2.md)
- **RD-236** (decision, shared, proof: structure-check) `clientLayer`, the deadline layer, `DaemonClient` | The RPC client of each command | Kept | CS-06 · Reason: The host adapters that `rpc.ts` builds · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-cli-2.md)
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The telemetry and the process profile

The performance sensor and the diagnostics of the daemon and of the desktop app.

<!-- decisions:rows RD-126, RD-133, RD-145, RD-208, RD-210, RD-502, RD-533, RD-2001, RD-2002, RD-2003, RD-2004 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **RD-126** (decision, shared, proof: structure-check) `performance-health.ts` | 92 | Kept | same | DL-15 | It reads the telemetry store with `node:sqlite`. · Reason: Files of `apps/cli/src` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-cli-1.md)
- **RD-133** (decision, shared, proof: structure-check) `process-profile-ipc.ts` | 144 | Kept | same | DL-15 (inferred) | The process profile requests of the desktop app. · Reason: Files of `apps/cli/src` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-cli-1.md)
- **RD-145** (decision, shared, proof: structure-check) `telemetry.ts` | 78 | Kept | same | DL-15 (inferred) | The OpenTelemetry layers of the daemon. · Reason: Files of `apps/cli/src` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-cli-1.md)
- **RD-208** (decision, shared, proof: structure-check) `telemetry.ts` | no | no | `@effect/opentelemetry/NodeSdk`, six `@opentelemetry/*` packages | Stays. · Reason: The imports that decide CS-06 · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-cli-2.md)
- **RD-210** (decision, shared, proof: structure-check) `performance-health.ts` | `node:sqlite` | no | — | Stays. · Reason: The imports that decide CS-06 · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-cli-2.md)
- **RD-502** (decision, shared, proof: structure-check) `GetMetrics` | Q | Kept | DL-15 (inferred) | The text of the live daemon metrics. · Reason: The 56 RPCs of `packages/contracts/src/rpc.ts` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-contracts-rpc.md)
- **RD-533** (decision, shared, proof: structure-check) `ReportProcessHealth` | C | Kept | DL-15 (inferred) | The desktop app sends its health samples. · Reason: The 56 RPCs of `packages/contracts/src/rpc.ts` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-contracts-rpc.md)
- **RD-2001** (decision, shared, proof: structure-check) `index.ts` | 2 | Kept | same | DL-15 (inferred) | The package entry. · Reason: `packages/process-diagnostics/src` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-harness-packages-2.md)
- **RD-2002** (decision, shared, proof: structure-check) `process-profile-protocol.ts` | 33 | Kept | same | DL-15 (inferred) | The request and response schemas of a process profile. · Reason: `packages/process-diagnostics/src` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-harness-packages-2.md)
- **RD-2003** (decision, shared, proof: structure-check) `process-profiler.ts` | 230 | Kept | same | DL-15 (inferred) | The CPU and heap profile capture. The CLI and the desktop app use it. · Reason: `packages/process-diagnostics/src` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-harness-packages-2.md)
- **RD-2004** (decision, shared, proof: structure-check) `synchronous-file-writer.ts` | 10 | Kept | same | DL-15 (inferred) · Reason: `packages/process-diagnostics/src` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-harness-packages-2.md)
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The contracts that no feature changes

Small schema files that more than one module reads.

<!-- decisions:rows RD-312, RD-315, RD-316, RD-317, RD-323, RD-333 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **RD-312** (decision, shared, proof: structure-check) `issue-tracker.ts` | 21 | Kept | same | CS-05 (inferred) | `IssueTrackerError` serves the issue tracker port, which stays. · Reason: Files of `packages/contracts/src` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-contracts-1.md)
- **RD-315** (decision, shared, proof: structure-check) `principal.ts` | 25 | Kept | same | CS-05 (inferred) | The RPC middleware and the local owner. · Reason: Files of `packages/contracts/src` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-contracts-1.md)
- **RD-316** (decision, shared, proof: structure-check) `provenance.ts` | 22 | Kept | same | DL-09 (inferred) | The Plugin manifest uses `ProvenanceStamp`. Its use in the Run plan goes (WM-52). · Reason: Files of `packages/contracts/src` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-contracts-1.md)
- **RD-317** (decision, shared, proof: structure-check) `resource-reference.ts` | 15 | Kept | same | CS-05 (inferred) | `ResourceSystem` serves the field `reads` of a Plugin MCP server. DL-08 leaves engine `resource-references.ts` open. · Reason: Files of `packages/contracts/src` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-contracts-1.md)
- **RD-323** (decision, shared, proof: structure-check) `work-item.ts` | 26 | Kept | same | CS-05 (inferred) | `WorkItem`, `Priority`, `workItemCandidates`. · Reason: Files of `packages/contracts/src` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-contracts-1.md)
- **RD-333** (decision, shared, proof: structure-check) `schema-rejection-fixtures.ts` | 12 | Kept | same | CS-05 (inferred) | A test helper with no source file. · Reason: Files of `packages/contracts/src` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-contracts-1.md)
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## A Run while the Harness layer changes

The old Harness packages go with the builds of the new adapters. The Runs of `main` use the old packages.

<!-- decisions:rows AS-7601 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **AS-7601** (assumption, open, shared, proof: module-test) CS-02, MA-304 and MV-09 delete the old package of a Harness (`claude-code`, `codex-cli`, `cursor-acp`) in the build ticket of its new adapter, and the Runs of `main` are the only user of the old packages today. No row says how a Run starts that Harness after that ticket and before the build of the Runs on the new Harness layer (AU-05). The same ticket makes the Runs of `main` start that Harness through the new adapter, so a Run on each Harness works after each merge. The package `claude-code` also has the second runner, `claude-ramp-router`. The ticket of the Claude adapter makes it start through the new adapter too, with the environment variables and the key of today. The build ticket of PS-06 deletes this runner (DL-17, RD-229), because a Harness account with environment variables then takes its place. The other choice: the old package, its patches and its fake stay until the build of AU-05 removes their last user, one Harness has two packages until then, and `claude-ramp-router` stays in the old package until PS-06. · Reason: CS-32: the build ticket that replaces a system deletes all that goes with it in the same change. CS-02: the old package goes when its Harness moves, and a Harness moved when no code starts it through the old package. DL-17: Claude Code through Ramp Router stays possible. LJ-04 and TS-26: until 2027-01-01, a live run of Claude Code uses `claude-ramp-router`, because it is a Harness of the app. Read in source: only `apps/cli/src/rpc.ts` imports the three packages, for the list `harnessRunners` of the Runs, and that list has the two Claude Code runners.
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The Plugins of Cogwork

A Plugin of Cogwork is not a plugin of a Harness. The rows about the tool lists of a Plugin are with the
feature that shows the MCP servers.

<!-- decisions:rows RD-132, RD-541, RD-542 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **RD-132** (decision, shared, proof: structure-check) `plugin-commands.ts` | 44 | Kept | same | DL-09 | `InstallPlugin` and `UninstallPlugin` stay. · Reason: Files of `apps/cli/src` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-cli-1.md)
- **RD-541** (decision, shared, proof: structure-check) `InstallPlugin` | C | Kept | DL-09 · Reason: The 56 RPCs of `packages/contracts/src/rpc.ts` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-contracts-rpc.md)
- **RD-542** (decision, shared, proof: structure-check) `UninstallPlugin` | C | Kept | DL-09 · Reason: The 56 RPCs of `packages/contracts/src/rpc.ts` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-contracts-rpc.md)
<!-- prettier-ignore-end -->
<!-- decisions:end -->
