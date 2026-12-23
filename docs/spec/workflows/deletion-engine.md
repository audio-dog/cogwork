# The deletion rows of the engine

This area has no feature. Its sources are the seven engine parts of the
[rework deletion list](../rework-deletion-list.md): the files, the tables and the dependencies of
`packages/engine`, each with a verdict. A row of the list belongs to the feature whose build takes the
job of the old code, or removes its last user, so most rows are with a feature and not in this file.
This file holds the rows of the engine that no one feature owns, and two open questions about the performance
sensor.

## The files that are gone

The change that built the structure checks removed these seven files. Four of them had no production
importer. The other three were the inner `index.ts` files of `github`, `linear` and `tools`. Production
code imported those three, and its imports now name the file that has the symbol.

<!-- decisions:rows RD-1240, RD-1241, RD-1616, RD-1617, RD-1701, RD-1726, RD-1803 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **RD-1240** (decision, shared, proof: structure-check) `resume-policy.ts` | 55 | Deleted | — | DL-16, CM-22 | Nothing replaces it. It has no production importer. · Reason: `runs` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-engine-afk-1.md)
- **RD-1241** (decision, shared, proof: structure-check) `session-choice.ts` | 83 | Deleted | — | DL-16, CM-22 | Nothing replaces it. It has no production importer. · Reason: `runs` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-engine-afk-1.md)
- **RD-1616** (decision, shared, proof: structure-check) `model-catalog.ts` | 136 | Deleted | — | DL-01, DL-16 | Nothing replaces it. No package uses it. · Reason: The provider runner · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-engine-harness.md)
- **RD-1617** (decision, shared, proof: structure-check) `tools/index.ts` | 36 | Deleted | — | DL-01, DL-16 | Nothing replaces it. · Reason: The owned tools (`tools/`) · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-engine-harness.md)
- **RD-1701** (decision, shared, proof: structure-check) `github/index.ts` | 11 | Deleted | — | DL-16 | Each importer names the file that has the symbol. · Reason: `github` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-engine-top-1.md)
- **RD-1726** (decision, shared, proof: structure-check) `linear/index.ts` | 6 | Deleted | — | DL-16 | Each importer names the file that has the symbol. · Reason: `linear` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-engine-top-1.md)
- **RD-1803** (decision, shared, proof: structure-check) `cooldown.ts` | 96 | Deleted | — | DL-16 | Nothing replaces it. It has no production importer. · Reason: Shared utilities · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-engine-top-2.md)
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The performance sensor

The sensor watches the health of the daemon and of the renderer, and the app also samples the health of
its main process for it. The rows of those samples are RD-925 and RD-1014, in the
[deletion rows of the desktop app](../chat/deletion-desktop-2.md). No feature of the two specs shows the
sensor. Its filer writes to GitHub and has a marker of its own, and the two assumptions are about that.

<!-- decisions:rows RD-1717, RD-1748, RD-1749, RD-1750, RD-1751, AS-7502, AS-7503 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **RD-1717** (decision, shared, proof: structure-check) `github/performance-issue-filer.ts` | 341 | Kept | `github` | DL-15 | The GitHub side of the performance issue filer. · Reason: `github` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-engine-top-1.md)
- **RD-1748** (decision, shared, proof: structure-check) `performance-health-source.ts` | 25 | Kept | `performance` | DL-15 | The health source port. · Reason: `performance` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-engine-top-1.md)
- **RD-1749** (decision, shared, proof: structure-check) `performance-issue-filer.ts` | 259 | Kept | `performance` | DL-15 | The filer contract. · Reason: `performance` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-engine-top-1.md)
- **RD-1750** (decision, shared, proof: structure-check) `performance-metrics.ts` | 165 | Kept | `performance` | DL-15 | The process health metrics. · Reason: `performance` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-engine-top-1.md)
- **RD-1751** (decision, shared, proof: structure-check) `performance-regression-sensor.ts` | 355 | Kept | `performance` | DL-15 | The regression sensor. · Reason: `performance` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-engine-top-1.md)
- **AS-7502** (assumption, open, AFK, proof: module-test) TO-32 and RD-1716 keep one marker in `github/markers.ts`, the agent mark. DL-15, RD-1717 and RD-1749 keep the performance sensor, and its filer finds the issue that it filed by a second hidden marker, `&lt;!-- cogwork:selfperf fingerprint=<the signal> -->`, which it writes and reads through that file. The spec assumes that the marker of the sensor stays, with the code of `github/markers.ts` that writes and reads it, and that TO-32 is about the comments of an agent. The other choice: the marker goes, and the filer finds its issue by the label `origin:selfperf` and the title. · Reason: DL-15 keeps the sensor and names no change to it. Without the marker, the filer does not find the open issue of a signal, and it files a second one. · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/packages/engine/src/github/performance-issue-filer.ts) [2](https://github.com/audio-dog/cogwork/blob/main/packages/engine/src/performance-issue-filer.ts)
- **AS-7503** (assumption, open, AFK, proof: module-test) RD-1442 says that no engine code writes to a tracker after the rework. DL-15, RD-1717 and RD-1749 keep the performance sensor, and its filer creates an issue, adds labels and posts a comment on GitHub from the engine. The spec assumes that these writes of the sensor stay, with the calls `createIssue`, `addLabel` and `createPerformanceComment` of the GitHub client, and that RD-1442 is about the code of Workflows. The other choice: the sensor writes only its evidence on the disk, and files no issue. · Reason: RD-1703 has the same sentence for the Workflow code of the engine only, and RD-1708 does not name these three calls in its list of the calls that go. · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/packages/engine/src/github/performance-issue-filer.ts) [2](https://github.com/audio-dog/cogwork/blob/main/packages/engine/src/github/client-issues.ts)
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The test support

These files serve the tests of many modules, and no feature is their only user.

<!-- decisions:rows RD-1807, RD-1808, RD-1809, RD-1811 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **RD-1807** (decision, shared, proof: structure-check) `testing/log-probe.ts` | 36 | Kept | `testing` | CS-11 | A log probe. · Reason: `testing` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-engine-top-2.md)
- **RD-1808** (decision, shared, proof: structure-check) `testing/provider-request-counting.ts` | 18 | Kept | `testing` | CS-11 | A fetch double that counts requests. · Reason: `testing` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-engine-top-2.md)
- **RD-1809** (decision, shared, proof: structure-check) `testing/request-caller.ts` | 5 | Kept | `testing` | CS-11 | The `run-critical` caller for a test. · Reason: `testing` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-engine-top-2.md)
- **RD-1811** (decision, shared, proof: structure-check) `testing/temporary-control-store.ts` | 18 | Kept | `testing` | CS-11 | A Control store in a temporary folder. · Reason: `testing` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-engine-top-2.md)
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The package entry and the dependencies that stay

The entry of the package is what a host imports. Each row of a dependency names the files that use it, or
their count.

<!-- decisions:rows RD-1814, RD-1829, RD-1830, RD-1831, RD-1832, RD-1833, RD-1834, RD-1835 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **RD-1814** (decision, shared, proof: structure-check) `index.ts` | 58 | Reworked | package entry | CS-24 | It stays at `src/index.ts` and exports only what a host needs. · Reason: The package entry · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-engine-top-2.md)
- **RD-1829** (decision, shared, proof: structure-check) `@cogwork/contracts` | 343 files | Stays | CS-05 · Reason: The `dependencies` of `packages/engine/package.json` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-engine-top-2.md)
- **RD-1830** (decision, shared, proof: structure-check) `effect` | 454 files | Stays | CS-24 (inferred) · Reason: The `dependencies` of `packages/engine/package.json` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-engine-top-2.md)
- **RD-1831** (decision, shared, proof: structure-check) `@effect/sql-sqlite-node` | `control-store.ts`, `daemon-engine.ts` | Stays | SS-11, SS-12 · Reason: The `dependencies` of `packages/engine/package.json` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-engine-top-2.md)
- **RD-1832** (decision, shared, proof: structure-check) `drizzle-kit` | `sqlite-schema.ts`, 1 fixtures file, 1 test, and `drizzle.config.ts` | Stays | SS-12 · Reason: The `dependencies` of `packages/engine/package.json` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-engine-top-2.md)
- **RD-1833** (decision, shared, proof: structure-check) `drizzle-orm` | `control-store-schema.ts` | Stays | SS-12 · Reason: The `dependencies` of `packages/engine/package.json` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-engine-top-2.md)
- **RD-1834** (decision, shared, proof: structure-check) `proper-lockfile` | `control-store-boot.ts`, 1 test | Stays | DF-01 (inferred) · Reason: The `dependencies` of `packages/engine/package.json` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-engine-top-2.md)
- **RD-1835** (decision, shared, proof: structure-check) `@linear/sdk` | 5 files of `linear/` | Stays | CS-11 · Reason: The `dependencies` of `packages/engine/package.json` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-engine-top-2.md)
<!-- prettier-ignore-end -->
<!-- decisions:end -->
