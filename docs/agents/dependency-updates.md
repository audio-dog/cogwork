# Dependency updates

Read this before you update a dependency in this repo.

## 1. Get the release notes

Get the `@effect/tsgo` release notes from the GitHub releases API:

```sh
gh api 'repos/Effect-TS/tsgo/releases?per_page=100' --paginate --jq '.[] | select(.tag_name | startswith("@effect/tsgo@")) | {tag_name, body}'
```

Do not use the raw `CHANGELOG.md` URL on `raw.githubusercontent.com`. It returns 404.

Get the `effect` release notes from the same API. Page through all releases and filter by tag, for
example `effect@4.1.`:

```sh
gh api 'repos/Effect-TS/effect/releases?per_page=100' --paginate --jq '.[] | select(.tag_name | startswith("effect@4.1.")) | {tag_name, body}'
```

The list API serves only the first 10,000 releases. The command prints every match, then exits 1
with `HTTP 422`, and the full scan takes about a minute. Releases come newest first, so the matches
before the error are complete. To get the notes of one known version, ask for its tag:

```sh
gh api repos/Effect-TS/effect/releases/tags/effect@4.1.7 --jq .body
```

`npm view <pkg> ...` can fail inside the repo with `EBADDEVENGINES` when the Node version of the
shell does not match `devEngines` in the root `package.json`. Run it from outside the repo:

```sh
(cd / && npm view effect version)
```

## 2. Obey the pnpm release-age gate

pnpm refuses a version that is newer than its minimum release age, and fails with
`ERR_PNPM_MINIMUM_RELEASE_AGE_VIOLATION`. When this occurs, choose the newest version that passes
the gate. To see when each version was published, run this from outside the repo:

```sh
(cd / && npm view oxlint time --json)
```

Do not add an exclusion. A failed install can write a `minimumReleaseAgeExclude` block into
`pnpm-workspace.yaml`. Revert that block before you commit.

## 3. Move the lint packages together

[ADR 0038, Oxlint and Oxfmt replace Biome](../adr/0038-oxlint-and-oxfmt-replace-biome-and-official-rules-win.md),
decision 6: `oxlint`, `oxlint-tsgolint` and `@effect/tsgo` move together. `oxlint` and `oxlint-tsgolint` move
only to versions that the installed `@effect/tsgo` lists. Update and install `@effect/tsgo` first,
then see that list:

```sh
sed -n '/supported-components:start/,/supported-components:end/p' node_modules/@effect/tsgo/README.md
```

`@effect/tsgo` is pinned in the `catalog` of `pnpm-workspace.yaml`. `oxlint` and `oxlint-tsgolint`
are pinned in the root `package.json`. `@oxlint/plugins` in `configs/lint/package.json` is pinned to
the same version as `oxlint`.

After the update, run the rule fixtures:

```sh
pnpm --filter @cogwork/lint-config test:rules
```
