# Dependency updates

Read this before you update a dependency in this repo. It records three facts that an earlier
upgrade had to find by trial.

## 1. Get the release notes

Get the `@effect/tsgo` release notes from the GitHub releases API:

```sh
gh api repos/Effect-TS/tsgo/releases --jq '.[] | select(.tag_name | startswith("@effect/tsgo@")) | {tag_name, body}'
```

Do not use the raw `CHANGELOG.md` URL on `raw.githubusercontent.com`. It returns 404.

Get the `effect` release notes from the same API. Page through all releases and filter by tag, for
example `effect@4.1.`:

```sh
gh api repos/Effect-TS/effect/releases --paginate --jq '.[] | select(.tag_name | startswith("effect@4.1.")) | {tag_name, body}'
```

`npm view <pkg> ...` can fail inside the repo with `EBADDEVENGINES` when the Node version of the
shell does not match `devEngines` in the root `package.json`. Run it from outside the repo:

```sh
cd "$TMPDIR" && npm view effect version
```

## 2. Obey the pnpm release-age gate

pnpm refuses a version that is newer than its minimum release age, and fails with
`ERR_PNPM_MINIMUM_RELEASE_AGE_VIOLATION`. When this occurs, choose the newest version that passes
the gate. To see when each version was published, run this from outside the repo:

```sh
cd "$TMPDIR" && npm view <pkg> time --json
```

Do not add an exclusion. A failed install can write a `minimumReleaseAgeExclude` block into
`pnpm-workspace.yaml`. Revert that block before you commit.

## 3. Move the lint packages together

[ADR 0038](../adr/0038-oxlint-and-oxfmt-replace-biome-and-official-rules-win.md) decision 6:
`oxlint`, `oxlint-tsgolint` and `@effect/tsgo` move together. `oxlint` and `oxlint-tsgolint` move
only to versions that the installed `@effect/tsgo` lists. To see that list, run:

```sh
sed -n '/supported-components:start/,/supported-components:end/p' node_modules/@effect/tsgo/README.md
```

`@effect/tsgo` is pinned in the `catalog` of `pnpm-workspace.yaml`. `oxlint` and `oxlint-tsgolint`
are pinned in the root `package.json`.

After the update, run the rule fixtures:

```sh
pnpm --filter @cogwork/lint-config test:rules
```
