# The deletion rows of the engine

This area has no feature. Its sources are the seven engine parts of the
[rework deletion list](../rework-deletion-list.md): the files, the tables and the dependencies of
`packages/engine`, each with a verdict. A row of the list belongs to the feature whose build takes the
job of the old code, or removes its last user, so most rows are with a feature and not in this file.
This file holds the rows that no feature needs, and one open question about a file that stays.

## The files that are gone

Nothing on `main` imported these seven files. The change that built the structure checks removed them.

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

The sensor watches the health of the daemon, and no feature of the two specs shows it.

<!-- decisions:rows RD-1717, RD-1748, RD-1749, RD-1750, RD-1751 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **RD-1717** (decision, shared, proof: structure-check) `github/performance-issue-filer.ts` | 341 | Kept | `github` | DL-15 | The GitHub side of the performance issue filer. · Reason: `github` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-engine-top-1.md)
- **RD-1748** (decision, shared, proof: structure-check) `performance-health-source.ts` | 25 | Kept | `performance` | DL-15 | The health source port. · Reason: `performance` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-engine-top-1.md)
- **RD-1749** (decision, shared, proof: structure-check) `performance-issue-filer.ts` | 259 | Kept | `performance` | DL-15 | The filer contract. · Reason: `performance` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-engine-top-1.md)
- **RD-1750** (decision, shared, proof: structure-check) `performance-metrics.ts` | 165 | Kept | `performance` | DL-15 | The process health metrics. · Reason: `performance` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-engine-top-1.md)
- **RD-1751** (decision, shared, proof: structure-check) `performance-regression-sensor.ts` | 355 | Kept | `performance` | DL-15 | The regression sensor. · Reason: `performance` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-engine-top-1.md)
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

The entry of the package and these dependencies serve each module of the engine.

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

## The links in the text of a Work item

The row of `resource-references.ts` is with AU-05. It leaves the rule behind the file to this spec.

<!-- decisions:rows AS-7501 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **AS-7501** (assumption, open, AFK, proof: scenario) RD-1441 keeps `resource-references.ts` and leaves the rule of ADR 0032 to the Workflows spec: a link to Notion or to Magic Patterns in the text of a Work item makes the MCP server that reads that system a required server of the Run. WM-25 has only the servers that the Workflow author lists in `requires`. The spec assumes that the rule stays: Cogwork adds the server of each such link to the required servers of that one Run, and NW-06 applies to it. When the server is not ready, no Run starts, and the Work item waits with that cause. The other choice: a link requires nothing, only `requires` holds a Run back, and the agent reports a link that it cannot read. · Reason: RD-1441 gives the file the verdict Kept, and ADR 0032 is accepted. Without the rule, an author must list the server in `requires`, and then each Work item waits for it, also an item with no link. · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/adr/0032-resource-references-make-their-reader-a-required-need.md)
<!-- prettier-ignore-end -->
<!-- decisions:end -->
