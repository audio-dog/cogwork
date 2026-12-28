# Lint config

After changing an Oxlint plugin rule in `oxlint-plugin/`, its fixtures, or the config that
registers it, run:

```sh
pnpm --filter @cogwork/lint-config test:rules
```

The Oxlint config is `oxlint/root.ts`. The root `oxlint.config.ts` only re-exports it: Oxlint reads
its root config from the repo root, and treats any other file named `oxlint.config.ts` as a nested
config. Globs in the config are relative to the repo root.

`oxlint/module-table.ts` is the table of engine modules (ADR 0070). Each module in the table must
import only its own folder and the modules of the layers below it. A folder in `packages/engine/src`
that is not in the table is refused. The folders that still import files at the root of `src/` are
listed in `foldersThatImportTheRoot`, and the import rule leaves them out. Add a folder to that list in
the pull request that moves files into it, when a moved file still imports the root. Remove the folder in
the pull request that removes its last import of the root.

## Structure checks

A structure check is a `node:test` test that reads the repository and fails when a rule of its
structure is broken. Put it directly in `tests/`, in a new file `tests/<name>.test.mjs` or in a file
that is there. When it proves a row of `docs/decisions/rows`, put the ID of the row in brackets in the
title of the test: `test("[CS-20] ...")`. `pnpm decisions report` reads the titles only there.

The script `test` finds each file `tests/*.test.mjs` by its pattern, so a new check changes no script
and no workflow. `pnpm test` and the CI job `test` run it. The two files that start Oxlint on the
fixtures or guard its suppressions, `rules.test.mjs` and `node-builtin-edges.test.mjs`, run only in
`test:rules`.

`tests/renderer-flat-components.txt` and `tests/renderer-flat-features.txt` hold the names of the flat
files of the renderer that were there when the check `[CS-07]` came. Do not add a name: a new file goes
into `renderer/src/features/<feature>/`. A pull request that deletes a flat file does not change the
lists.
