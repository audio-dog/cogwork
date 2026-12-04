# Lint config

After changing an Oxlint plugin rule in `oxlint-plugin/`, its fixtures, or the `oxlint.config.ts`
that registers it, run:

```sh
pnpm --filter @cogwork/lint-config test:rules
```
