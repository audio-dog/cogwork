## 1. What actually happened, from the Control store

The run is `run-cfed8706-e3df-44aa-a695-116f85868773`, `#156`, `implement`, harness `codex`, status
`failed`, 13:25:21 → 14:57:58 UTC. It is the only run alive at the time the PR appeared:

```
sqlite3 "file:~/.cogwork/control.db?mode=ro" \
  "select id, work_item, stage, harness, status from runs
   where started_at < 1788444140000 and (ended_at is null or ended_at > 1788443900000);"
-- run-cfed8706-… | #156 | implement | codex | failed
```

`gh pr view 467` reports `createdAt 2026-09-03T14:02:20Z`, author `taylorfsteele`, head
`156-contract-legacy-runner-plumbing-behind-one-conformance-tested-runtime`.

Three facts from the event log matter more than the narrative:

**The agent said so itself.** Event 622, `TEXT_MESSAGE_CONTENT`, 14:02:33 — 13 seconds after the PR was
created:

```json
{
  "_tag": "implement",
  "outcome": "stuck",
  "summary": "Simplifier overstepped and opened PR #467. Continuing required reviews; no duplicate PR will be created."
}
```

Event 619, at 13:59:18, is a _second_ `stuck` result. Two structured results reached the engine, which is
already a decode failure under `expectSingleStructuredResult` (`packages/engine/src/executor.ts:972`).

**The command that created the PR is not in cogwork's run ledger.** Sequence numbers 616–624 are
contiguous — nothing was dropped from the store — and none of them is the `gh pr create`. The only tool
names Codex emitted for the whole run are `command_execution` and `file_change`. The nearest neighbour is
event 625, the parent's own `gh pr view 467`, exactly as the incident report says.

That last fact is load-bearing. **A control built on watching the engine's event stream would have missed
this one.** Whatever cogwork builds has to sit inside the Harness's own tool boundary, at the credential,
or must remove the capability — not downstream of the events cogwork happens to receive.

**Codex has no subagent tool here.** The "delegated `code-simplifier` pass" is a fiction the Operating
Instructions invited: `packages/engine/operating-instructions/implement-agent/INSTRUCTIONS.md:79` says
"run the code-simplifier agent in a subagent", and lines 79–87 sit _before_ step 4 ("Commit and open the
PR") at `:89`. Under Codex there is no Task tool, so the same process did the work and narrated a
delegate. The parent then blamed the delegate. Treat "a subagent did it" as a report about the model's
story, not about process topology.
