## 10. Decisions taken, 2026-09-03

Settled by the maintainer in the session that produced §8. These are rulings, not options.

1. **`ready-for-pr` joins `opened-pr`; it does not replace it.** They are distinct states. This overrides
   the "replace, with one release of overlap" recommendation in §Recommendation item 1 — keep both
   outcomes in `ImplementStageResult`.
2. **The engine's gate must never assert that the review passes ran.** It checks only facts the engine can
   see for itself: the branch is the one it cut, the head is ahead of the base, no open PR exists for that
   head. Rationale, in the maintainer's words: hard review gates work on a repo like cogwork where the
   tests are written correctly, but not on a repo like Colony where tests flake regularly and the agent
   needs judgement to decide whether an error is ignorable. A gate that demands review evidence would
   therefore be wrong on at least one target repo. This closes open question 1 as **ordering, not
   diligence**.
3. **ADR 0004 is amended, not superseded.** The change reverses one word — *open* — and leaves *push* and
   *rebase* with the agent in the worktree.
4. **Codex hook trust: cogwork manages the `trusted_hash`.** cogwork computes the hash, writes the
   `hooks.state` entry during setup, and checks the entry before each Run, failing loudly when it is
   absent. `--dangerously-bypass-hook-trust` is rejected: it would trade away a working review mechanism
   for the sake of switching on a new control, and it disables trust for every hook in the invocation,
   including the developer's own.
5. **The Codex hook denies delegates only, not the parent.** It refuses PR creation when `agent_type` is
   present in the payload (§8.4). This keeps the control and the Operating Instructions in agreement.
   Widen it to the parent on the day the engine opens the PR and the instruction is deleted.
6. **The GitHub App is on the roadmap but deferred.** Section 4 and §8.6 stand as the design record for
   when it is picked up. Nothing in the near-term work may assume it exists, and the enforcement story is
   therefore per-workspace, not global — see open question 3 below.
