## 6. Carry-over from the auto-filing research

Everything in `docs/research/performance-feedback-loop-into-tracker.md` (2026-09-01) about the filing
loop applies to test-performance signals **unchanged**: fingerprint the regression's identity rather
than its measurements; make the detector a state machine that fires on the transition, not per
sample; derive dedup state from the tracker itself rather than a parallel store; cap filings per day;
and re-file with a cross-link instead of reopening. A "the engine test suite got slower" signal is
the same shape as a "the daemon got slower" signal, and needs no new guardrail vocabulary.

Two corrections to that document, both verified at this worktree's HEAD:

- **Its claim that "the engine cannot create issues today" is stale.** `createIssue` landed in commit
  `82129aff` ("Add issue creation contract", 2026-09-01). It is on the port
  (`packages/engine/src/issue-tracker.ts:132`), routed per workspace
  (`packages/engine/src/issue-tracker-router.ts:17-19`), and implemented on the GitHub client
  (`packages/engine/src/github/client.ts:540,707`).
- **Its "one unpaginated page of 100 open issues" constraint is also stale**, and this changes the
  conclusion drawn from it. Open-issue observation now paginates fully: `listIssues` calls
  `collectIssuePages`, which recurses `/issues?state=open&per_page=100&page=N` until a short page
  (`packages/engine/src/github/client.ts:638-656`, `pageSize = 100` at `:333`), all under a 5-minute
  deadline (`paginationDeadline`, `:332,341-347`). Pagination landed in commit `fd2b9b2e`
  ("Paginate GitHub open issue observation"). So auto-filed ticket noise is **no longer a correctness
  risk of the "real work is hidden from the engine" kind** — that specific failure mode is closed.
  What remains is a real but different cost: every extra open issue is another page fetched against
  the 5-minute pagination deadline on every one-minute poll, plus scheduler budget and human
  attention. Rate limits stay mandatory; the _reason_ is now cost and clutter, not blindness.

Nothing else about the loop is re-researched here.
