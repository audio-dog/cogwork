## Recommendation

> **Amended 2026-09-03.** §8 verifies the hook mechanisms empirically on both Harnesses; §10 records the
> maintainer's rulings. Two things below are superseded: `ready-for-pr` **joins** `opened-pr` rather than
> replacing it (§10.1), and the engine's gate must **not** assert that the review passes ran (§10.2).
> Codex is also the Harness running implement Runs today and the one that opened PR #467, so it leads the
> per-Harness work, not Claude Code.

**Move pull-request creation into the engine. That single change does more than every deny control put
together, and it is the only one that works on all three Harnesses.**

Concretely:

1. Add a third outcome to `ImplementStageResult` — `ready-for-pr`, carrying `title` and `body`
   (`packages/contracts/src/triage.ts:30`). The agent still writes exactly one structured result, so the
   "exactly one `structured-output.complete`" rule at `packages/engine/src/executor.ts:972` is untouched.
   Both outcomes stay: `opened-pr` remains a distinct state (§10.1).
2. Give the source control provider one write: `openPullRequest`. The GitHub client already has a
   working authenticated `POST` path — `createIssue` at `packages/engine/src/github/client.ts:540` is the
   template, and `POST /repos/{owner}/{repo}/pulls` is one more endpoint beside it.
3. Have `completeImplement` (`packages/engine/src/executor.ts:1050`) call it, behind an engine-owned gate:
   the branch is the one the engine cut, the head is ahead of the base, and `listPulls`
   (`packages/engine/src/github/client.ts:658`) reports no open PR for that head. Only then
   `issueTracker.implemented`.
4. Reconcile `stuck` against reality. Today `applyFailure` (`packages/engine/src/executor.ts:937`) parks
   the item without ever asking whether a PR exists, and `classifyOne` checks the `ready-for-human` role
   at `packages/engine/src/classify.ts:170` *before* it looks at the PR at `:143`. That is exactly the
   failure mode the incident produced. On a `stuck` result, look for a PR on the branch first.
5. Delete the advisory footer at `packages/engine/src/playbook.ts:123-127` and the "open a pull request"
   sentence at `:24`. This is the part that makes the whole thing hold: once the agent has no legitimate
   reason to run `gh pr create`, blocking it stops being a rule that fights the brief.

Then, and only then, add per-Harness denial as a second layer:

- **Claude Code** — a `PreToolUse` hook that denies. Hooks fire inside subagents and block even under
  `bypassPermissions`; a plain `permissions.deny` rule also blocks in every mode. cogwork already passes
  an inline `--settings` JSON (`packages/claude-code/src/harness.ts:366-377`), which is where both belong.
- **Codex CLI** — a `PreToolUse` hook plus an execpolicy `forbidden` prefix rule. Codex has both, and
  0.153.0 is already installed.
- **Cursor ACP** — nothing. `policyFidelity: "none"` (`packages/cursor-acp/src/harness.ts:370`) is honest:
  cogwork projects no policy into Cursor at all. Any deny control is therefore a two-of-three control.

Do **not** reach for the credential layer or the network layer first. Both work in principle and both are
verified below, but each costs more than the engine change and neither removes the reason the agent
reaches for the tool.

---
