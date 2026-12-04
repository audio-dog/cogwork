## Bottom line

The pipeline's pickup contract is already machine-friendly — label `needs-triage`, stay under the
claim/allowlist/blocker gates, and triage does the rest — and the implement stage already has the
`Refs`-linked, downstream-closed lifecycle machine tickets want. The two things that do not exist
are the `createIssue` write on the GitHub port and the detector itself. Every guardrail question
has a settled precedent: Sentry for fingerprints and per-issue action intervals, Crashpad for
client-side throttling, and audiodog — the maintainer's own prior build — for the full loop
including stateful detection, tracker-derived dedup, "fired again" comments, flag-don't-reopen,
and recovery-gated closure.
