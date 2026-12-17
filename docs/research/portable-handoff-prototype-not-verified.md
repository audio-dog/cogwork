# Prototype: the portable handoff on each Harness. How to run the Claude Code cases, and what is not verified

A part of [the result note of the prototype](portable-handoff-prototype.md). Labels: **[R]** ran,
**[S]** read in source, **[D]** read in docs, **[I]** inference.

## How to run the Claude Code cases

When the spend limit ends, run these in `docs/research/portable-handoff-prototype/` after
`npm install`:

```sh
node smoke.mjs claude-code
node delivery.mjs 4-cursor-to-claude-code 4-claude-code-to-codex 13-claude-code 15-claude-code-handoff
node claude-native.mjs
node tokens.mjs 8-claude-code
node thread-read.mjs 16-claude-code
node summarize.mjs
```

Each script prints one line for each case and writes the result to `out/`. `results/summary.json`
on this branch has the line of each case that ran.

## Not verified

- **Each Claude Code case that needs a model call:** cases 4, 8, 9, 13, 15, 16 and 17, the last step
  of cases 5 and 10, and the question of case 12.
- **Claude Code `resumeSessionAt`** and the `forkSession` option of a turn. Only the function
  `forkSession` ran.
- **A turn that ends during `thread/inject_items`,** and what the native conversation holds then.
- **The quality of the selection in a long real thread.** Case 8 used decision records and source
  files as items. No Cogwork thread exists yet.
- **A case more than one time.** Each real case is one run on one model.
- **A different client that uses the native conversation** (the second case of PH-03 that does not
  recover).
- **Which `cleanupPeriodDays` applies to a session that the SDK starts with no setting sources.**
- **`host.fork` with a real Harness adapter.** The scripted adapter of the package ran.
