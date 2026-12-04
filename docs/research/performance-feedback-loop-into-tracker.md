# A performance feedback loop that files its own tickets

Date: 2026-09-01.

> **Two facts below were overtaken the same day this was written.** The engine _can_ create issues:
> `createIssue` landed in `82129aff` and sits on the port at
> `packages/engine/src/issue-tracker.ts:132`. And open-issue observation _does_ paginate:
> `collectIssuePages` walks pages until a short one
> (`packages/engine/src/github/client.ts:638`), landed in `fd2b9b2e`, so the "one unpaginated page
> of 100" figure cited at four points below no longer holds and auto-filed ticket noise is not the
> correctness bug this doc calls it. The guardrail reasoning — fingerprints, stateful detectors,
> tracker-derived dedup, bounded emission, re-file never reopen — is unaffected and carried into
> ADR [0021](../adr/0021-the-performance-sensor-files-its-own-tickets.md) and ADR
> [0022](../adr/0022-a-sensor-lives-where-its-signal-is-produced.md).

**Question.** When cogwork detects bad performance in itself, can it file a ticket on its own
board and let its own triage → implement → follow-up pipeline carry the fix? What does a
machine-filed ticket need for the pipeline to pick it up with no human, what guardrails does the
auto-filing loop need (dedup, fingerprints, rate limits, reopen-vs-refile), and what must a local
performance detector emit for the ticket to be actionable?

**Sources.** The cogwork engine and its Operating Instructions, read at this worktree's HEAD
(file:line cites below). The maintainer's prior art: the audiodog repo on this machine
(`~/sites/audiodog`), which shipped the same loop for CloudWatch alarms. External primary
sources: Sentry's official docs on event grouping, fingerprint rules, issue states, alerts, and
the GitHub integration; Electron's crashReporter API docs; Crashpad's overview design doc.

**TL;DR.** The pipeline's entry contract is small: an open GitHub issue in the bound repo with
the `needs-triage` label, no `cogwork:claimed` label, no assignee outside the allowlist, and no
open blockers. Everything else — verification, brief-writing, disposition — is what the triage
stage exists to do, so the detector should file thin evidence tickets and let triage do the
thinking. The engine cannot create issues today: the `IssueTracker` port has no create operation,
so a new port method (or the audiodog-style out-of-band filer) is the first build step. The
guardrails are all precedented: fingerprint the _regression_, not the occurrence (Sentry
fingerprints, Crashpad leaves dedup to the server); make the detector stateful so it fires on
transitions, not on every sample (CloudWatch alarm semantics in audiodog); enforce one open
ticket per fingerprint in the engine, never in a prompt; re-file with a cross-link instead of
reopening (audiodog: "flag, don't reopen"). The dispositional fit is strong — this is the
proactive layer's exact shape, gated on precision over recall.

---

- [1. The pipeline today: what a machine-filed ticket needs](./performance-feedback-loop-into-tracker-the-pipeline-today-what-a-machine-filed-ticket-needs.md)
- [2. What the engine can already write, and the gap](./performance-feedback-loop-into-tracker-what-the-engine-can-already-write-and-the-gap.md)
- [3. Guardrails: dedup, fingerprints, rate limits, reopen vs re-file](./performance-feedback-loop-into-tracker-guardrails-dedup-fingerprints-rate-limits-reopen-vs-re-file.md)
- [4. What the detector must emit for an actionable ticket](./performance-feedback-loop-into-tracker-what-the-detector-must-emit-for-an-actionable-ticket.md)
- [5. Dispositional constraints that shape the feature](./performance-feedback-loop-into-tracker-dispositional-constraints-that-shape-the-feature.md)
- [Bottom line](./performance-feedback-loop-into-tracker-bottom-line.md)
