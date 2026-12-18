# Prototype: the portable handoff on each Harness. How to run the Claude Code cases, and what is not verified

A part of [the result note of the prototype](portable-handoff-prototype.md). Labels: **[R]** ran,
**[S]** read in source, **[D]** read in docs, **[I]** inference.

## How to run the Claude Code cases

They ran on 2026-12-18. Run these in `docs/research/portable-handoff-prototype/` after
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
on this branch has the line of each case that ran. `summarize.mjs` writes the file from `out/`
only, so a run of a part of the cases replaces the lines of the other cases.

Two conditions of the run on 2026-12-18:

- **A clean environment.** Each command started as
  `env -i PATH="$PATH" HOME="$HOME" TMPDIR="$TMPDIR" USER="$USER" PROTOTYPE_CLAUDE_GATEWAY=1 node …`.
  A script that starts Claude Code from inside a Claude Code session gets "Not logged in" when the
  `CLAUDE_*` and `ANTHROPIC_*` variables of that session stay [R].
- **`PROTOTYPE_CLAUDE_GATEWAY=1`.** The driver then reads five variables of the `env` block of
  `~/.claude/settings.json` and gives them to Claude Code: the address of the API gateway, its
  token, its headers, and two switches of the gateway. The setting sources stay empty, so no other
  setting, no `CLAUDE.md` and no MCP server of the person applies. Without the variable, the driver
  uses the sign-in, and the sign-in of this machine is at its spend limit until
  2027-01-01 00:00 UTC [R]. `PROTOTYPE_CLAUDE_MODEL` selects a different model for case 8.

## Not verified

- **Claude Code on its sign-in, with no API gateway.** Each Claude Code case ran through the
  gateway. The token counts and the context window of case 8 can be different on the sign-in.
- **`thread-read` on Claude Code in a permission mode that is not `bypassPermissions`.**
- **Claude Code `resumeSessionAt`** and the `forkSession` option of a turn. Only the function
  `forkSession` ran.
- **A turn that ends during `thread/inject_items`,** and what the native conversation holds then.
- **The quality of the selection in a long real thread.** Case 8 used decision records and source
  files as items. No Cogwork thread exists yet.
- **A case more than one time.** Each real case is one run on one model. The exception is case 8
  on Claude Code: one run on each of three models, and a second run on `claude-sonnet-5-5`.
- **A different client that uses the native conversation** (the second case of PH-03 that does not
  recover).
- **Which `cleanupPeriodDays` applies to a session that the SDK starts with no setting sources.**
- **`host.fork` with a real Harness adapter.** The scripted adapter of the package ran.
