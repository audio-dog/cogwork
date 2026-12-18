# Lint config

After changing an Oxlint plugin rule in `oxlint-plugin/`, its fixtures, or the `oxlint.config.ts`
that registers it, run:

```sh
pnpm --filter @cogwork/lint-config test:rules
```

The rule tests are in `tests/lint/` at the repo root, because they import `oxlint.config.ts`. The
fixtures stay in `configs/lint/tests/fixtures/`.

`oxlint/module-table.ts` is the table of engine modules (ADR 0070). Each module in the table must
import only its own folder and the modules of the layers below it. A folder in `packages/engine/src`
that is not in the table is refused. The three folders that still import files at the root of `src/`
are listed in `foldersThatImportTheRoot`: remove a folder from that list in the pull request that
moves its code.
