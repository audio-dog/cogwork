# Vendored anti-slop

Source: [dmmulroy/anti-slop](https://github.com/dmmulroy/anti-slop), commit
`63dbb09f73438e550a6991dc6d778f979ffbf183`.

Copied with the upstream install script, `skills/install-anti-slop/scripts/install.mjs
configs/lint/anti-slop`. It copies `skills/install-anti-slop/assets/anti-slop/`, which is identical
to `src/` without the tests.

Installed plugin paths:

- `configs/lint/anti-slop/index.ts` — the generic rules, registered as `anti-slop`.
- `configs/lint/anti-slop/effect/index.ts` — the Effect rules, registered as `anti-slop-effect`.

`configs/lint/oxlint/anti-slop.ts` registers both and sets the rules.

## Local deviations

None in the copied files. Oxfmt and Biome ignore this directory, so the copy stays byte-identical to
upstream.
