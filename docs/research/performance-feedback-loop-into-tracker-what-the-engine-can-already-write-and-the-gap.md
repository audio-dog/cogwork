## 2. What the engine can already write, and the gap

**The `IssueTracker` port has no create operation.** Its full surface is observe, claim,
release, note, triaged, implemented, followedUp, attemptFailed, handOff, handBack, stalled,
reclassify (`packages/engine/src/issue-tracker.ts:123-150`). The GitHub client's writes are
`addLabel`, `removeLabel`, `createComment`, `editComment`
(`packages/engine/src/github/client.ts:641-658`), driven through the coordination host's
`addRole`/`addClaim`/comment operations (`packages/engine/src/github/host.ts:139-150`). Nothing
in the engine, the plugins, or the apps creates a GitHub issue today (repo-wide grep for
`createIssue`/`issues.create`/`gh issue create` finds only Linear's _label_ creation,
`packages/engine/src/linear/client.ts:612`).

**The auth path is already there.** Every GitHub call goes through one `send`: when the
workspace binds a connection, the token comes from the `CredentialStore` (OAuth tokens with
refresh, stored per connection — `packages/engine/src/credential-store.ts:40-55`); otherwise it
falls back to the `GITHUB_TOKEN` env var
(`packages/engine/src/github/client.ts:429-458`, tokenEnv set at
`packages/engine/src/github/provider.ts:38`). Rate-limit handling (`retry-after`,
`x-ratelimit-reset`) is built into the client (`packages/engine/src/github/client.ts:300-307`),
and tracker errors feed an exponential cooldown capped at 15 minutes
(`packages/engine/src/cooldown.ts:18-20`).

So filing a ticket from the engine is: one new `createIssue(repo, title, body, labels)` on the
GitHub client, surfaced through a port. The alternative path — an agent session running `gh issue
create` per `docs/agents/issue-tracker.md:7` — is the convention for _skills_ ("When a skill says
'publish to the issue tracker': create a GitHub issue,"
`docs/agents/issue-tracker.md:28-30`), not for the daemon; a deterministic detector should not
spend a model run to make one HTTP POST ("Models are for intelligence; the engine is for
everything else," `docs/agents/technical-disposition.md:181-187`).
