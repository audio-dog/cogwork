# Dependency updates

Three steps for every dependency update. Each ends on its completion criterion.

## 1. Read the release notes

Read the notes for every version between the installed one and the target.

- **One known version** — ask the releases API for its tag:

  ```sh
  gh api repos/Effect-TS/effect/releases/tags/effect@4.1.7 --jq .body
  ```

- **A range of versions** — page through the releases and filter by tag prefix. Change the prefix
  to the package you update:

  ```sh
  gh api 'repos/Effect-TS/tsgo/releases?per_page=100' --paginate --jq '.[] | select(.tag_name | startswith("@effect/tsgo@")) | {tag_name, body}'
  gh api 'repos/Effect-TS/effect/releases?per_page=100' --paginate --jq '.[] | select(.tag_name | startswith("effect@4.1.")) | {tag_name, body}'
  ```

  The `Effect-TS/effect` scan ends with `HTTP 422` and exit 1 after about a minute: the list API
  stops at 10,000 releases. Releases come newest first, so every match printed before the error is
  complete.

- **Published versions and dates** — `pnpm view`:

  ```sh
  pnpm view effect version
  pnpm view oxlint time --json
  ```

Done when you have read the notes of each version in the range.

## 2. Pass the pnpm release-age gate

pnpm installs only versions older than its minimum release age. A newer version fails the install
with `ERR_PNPM_MINIMUM_RELEASE_AGE_VIOLATION`. Pick the newest version that passes the gate; the
`time` list from step 1 shows each publish date.

A failed install can write a `minimumReleaseAgeExclude` block into `pnpm-workspace.yaml`. Revert it.

Done when the install passes and `pnpm-workspace.yaml` has no `minimumReleaseAgeExclude` block.

## 3. Move the lint packages in lockstep

`oxlint`, `oxlint-tsgolint` and `@effect/tsgo` move in lockstep
([ADR 0038](../adr/0038-oxlint-and-oxfmt-replace-biome-and-official-rules-win.md), decision 6):

1. Update `@effect/tsgo` (the `catalog` in `pnpm-workspace.yaml`) and install it.
2. Read the versions it supports:

   ```sh
   sed -n '/supported-components:start/,/supported-components:end/p' node_modules/@effect/tsgo/README.md
   ```

3. Move `oxlint` and `oxlint-tsgolint` (root `package.json`) to versions in that table. Move
   `@oxlint/plugins` (`configs/lint/package.json`) to the same version as `oxlint`.
4. Run the rule fixtures:

   ```sh
   pnpm --filter @cogwork/lint-config test:rules
   ```

Done when all four pins match the table and `test:rules` passes.
