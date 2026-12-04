### The cutover ([#127](https://github.com/taylorfsteele/cogwork/issues/127), ADR 0018)

Amended by [#332](https://github.com/taylorfsteele/cogwork/issues/332): the Workspace input is only an
Authoring tree. It has no settings file. `worktrees.setup`, `worktrees.linkPaths`, and `mcpSkills`
move through `register` into the workspace record in the Control store.

By hand: **no importer** (two files load, on one machine), **no compatibility window** (the loader
dies in the same change that lands `register` — a window only creates the drift this work exists to
end), **no rollback** (fix forward). Exactly one ordered pair: the personal rules must be in
`~/.agents/rules/` and reaching Runs **before** the hard-coded path is struck from the engine's
implement skill. Everything else lands in any order.

| Source                            | Disposition                                                                                                                                                                                                                                                         |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `*.workspace.ts` and their loader | **Retired.** `issueTracker`, `sourceControl`, `linearHistory`, `mcpSkills`, and all of `worktrees` become columns on the workspace record, off the Scope axis. Credentials become Connection references — an env-var token is already a valid establishment source. |
| Engine Operating Instructions     | **Kept as is** — engine Authority, ships with the binary, in no tree.                                                                                                                                                                                               |
| `~/.agents/skills`                | **Becomes the Settings profile tree.** Referenced where it lies, never copied.                                                                                                                                                                                      |
| Repository `.agents` inputs       | **Becomes the Workspace input tree.**                                                                                                                                                                                                                               |
| Cursor Plugin caches              | **Dropped from cogwork's view** — ambient to the harness only.                                                                                                                                                                                                      |
| Hard-coded personal rules         | **Retired**; the files become `local:user` Rules.                                                                                                                                                                                                                   |
| Provisioned `~/.cogwork` copies   | **Kept, narrowed** to fetched bundles, identity-keyed.                                                                                                                                                                                                              |
| External `sync` tool              | **Out of scope** — it serves interactive sessions. `sync` stays the only writer to `~/.agents/`; cogwork reads and never writes.                                                                                                                                    |

The Run Plan becomes sole authority over **required** needs, never over what a harness can see:
external CLI Harnesses keep reading their own stores, and nothing ambient can satisfy a required
need. Repo `AGENTS.md` is always layered, and the double read where a Harness rediscovers it is
tolerated.
