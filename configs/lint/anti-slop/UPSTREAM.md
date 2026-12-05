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

The `require-readable-spacing` rule is removed: `rules/require-readable-spacing.ts`, its
registration in `index.ts`, and `vendor/eslint-stylistic/`, which only that rule uses. The rule adds
a blank-line policy, and spacing stays with the Oxfmt defaults.

`effect/shared/tagged-values.ts` unwraps syntax-only wrappers before it looks for a `_tag` member:
parentheses, optional chains (`ChainExpression`), and the TypeScript `as`, `<T>`, `!`, and `satisfies`
forms. The list is the same as `unwrapArrayExpression` in `shared/array-method.ts`. Upstream reads
only a bare `MemberExpression`, so `x?._tag === "A"`, `"A" !== x?._tag`, and `switch (x?._tag)` pass
`no-manual-tag-comparison` and `no-manual-effect-error-tag`. `isTagMember` and `isReasonTagMember`
now take any node and return a boolean, so the rules that call them do not change. This change is a
candidate to send upstream.

The other files are byte-identical to upstream, except `effect/shared/tagged-values.ts`. Oxfmt and
Oxlint ignore this directory, so they stay that way.
