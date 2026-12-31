# Dependency updates

Steps 1 to 3 apply to every dependency update. Step 4 applies only when you update a patched TanStack
AI package. Each step ends on its completion criterion.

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

## 4. Make the TanStack AI live-turn patches again

Cogwork applies one TanStack AI change that is not released: the live turn. With the live turn, a
Harness adapter takes a steer, and waits for an approval or an answer, during one CLI process. No
Cogwork code gives the live turn to an adapter at this time, so a Run does not change.
[The ticket](https://github.com/audio-dog/cogwork/issues/1519) has the proof. The change is four
`pnpm patch` files, which `patchedDependencies` in `pnpm-workspace.yaml` names:

| Patch in `patches/`                   | Files (in `src/` and in `dist/esm/`)                                                                                                        |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `@tanstack__ai@<version>`             | `activities/chat/middleware/live-turn` (new): the `LiveTurn` capability. `adapter-internals`: its exports.                                  |
| `@tanstack__ai-sandbox@<version>`     | `runner`: the `onStdin` option of `spawnNdjson`, which keeps the stdin open.                                                                |
| `@tanstack__ai-claude-code@<version>` | `adapters/live-turn` (new), `adapters/text`, `messages/prompt`, `stream/sdk-types`: `stream-json` input, and a permission tool that waits.  |
| `@tanstack__ai-harness@<version>`     | `commands`, and `base`, `harness-session`, `requests`, `turn-parts`, `turn` in `session/`: steers go to the adapter; its request is a wait. |

Each patch makes the same change to the source in `src/` and to the built `.js` and `.d.ts` files in
`dist/esm/`. The `.js.map` files stay as published. Thus a stack trace can show an incorrect line
number for a patched file.

A patch applies to one exact version. When the version of a patched package changes, the install
stops with `ERR_PNPM_UNUSED_PATCH`. Then make the four patches again:

1. In a clone of `TanStack/ai`, check out the commit that released the new versions. This command
   finds that commit for one package:

   ```sh
   git log --format=%h -S'"version": "<version>"' -- packages/<package>/package.json | tail -1
   ```

2. Apply the source part of each old patch, and correct each conflict:

   ```sh
   for spec in ai@<old> ai-sandbox@<old> ai-claude-code@<old> ai-harness@<old>; do
     package=${spec%%@*}
     git apply --3way --directory="packages/$package" --include="packages/$package/src/*" \
       "<cogwork>/patches/@tanstack__$spec.patch"
   done
   ```

3. Build the four packages and run their tests, with the Node and pnpm versions of that repository.
   These tests find a regression in the packages. They do not test the change: the patches contain
   no test files.

   ```sh
   pnpm install
   pnpm nx run-many --targets=build,test:lib \
     --projects=@tanstack/ai,@tanstack/ai-sandbox,@tanstack/ai-claude-code,@tanstack/ai-harness
   ```

4. In Cogwork, delete the old patch files and their `patchedDependencies` lines. Set the new versions
   in the `catalog`. Install. Then write each new patch from the build:

   ```sh
   for spec in ai@<new> ai-sandbox@<new> ai-claude-code@<new> ai-harness@<new>; do
     package=${spec%%@*}
     edit=$(mktemp -d)/$package
     pnpm patch "@tanstack/$spec" --edit-dir "$edit"
     rsync -rc --exclude '*.map' "<clone>/packages/$package/dist/" "$edit/dist/"
     rsync -rc "<clone>/packages/$package/src/" "$edit/src/"
     pnpm patch-commit "$edit"
   done
   ```

   For each file that the change does not touch, the build is the same as the published package.
   Thus `rsync -c` copies only the changed files. If a patch contains other files, the commit of
   step 1 is incorrect.

5. Run the proof, which tests the change:
   `pnpm --filter @cogwork/claude-code exec vitest run src/live-turn-patch.test.ts`.

When TanStack AI releases the live turn, do not make the patches again. Delete each of these:

- the four patches and the `patchedDependencies` block;
- `packages/claude-code/src/live-turn-patch.test.ts` and its fixture `fake-claude-live.mjs`;
- the `@tanstack/ai-harness` dev dependency of `packages/claude-code`, if no other file there imports
  it;
- the `patches/` line in the `exclude` list of the `file-token-limit` hook in
  `.pre-commit-config.yaml`;
- this step, and the sentence about step 4 at the top of this file;
- the words "and the TanStack AI live-turn patches" in the "Dependency updates" entry of `AGENTS.md`.

Done when the four patches name the installed versions and the proof passes, or when each item of the
list is deleted.

Proves: PT-03
