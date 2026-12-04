## 3. Guardrails: dedup, fingerprints, rate limits, reopen vs re-file

### The Sentry model: fingerprint the class, not the occurrence

Sentry's grouping is the canonical precedent. "A fingerprint is a way to uniquely identify an
event, and all events have one. Events with the same fingerprint are grouped together into an
issue" ([Issue Grouping](https://docs.sentry.io/concepts/data-management/event-grouping/)).
Default grouping hashes normalized stack frames (app frames only, revision hashes stripped),
falling back to exception type+value, falling back to the *parameterized* message — variable
values are normalized out precisely so ten occurrences with different numbers make one issue,
not ten. Custom [fingerprint rules](https://docs.sentry.io/concepts/data-management/event-grouping/fingerprint-rules/)
override this: `matcher -> fingerprint` with variables like `{{ default }}` and
`{{ transaction }}`, e.g. `error.type:ConnectionError stack.function:'connect' -> bot-error`.

Sentry's [GitHub integration](https://docs.sentry.io/organization/integrations/source-code-mgmt/github/)
then maps **one Sentry issue to one GitHub issue** — manual "Link Issue," or an alert action
"Create a new GitHub issue." The dedup burden sits on the grouping layer plus the alert
conditions ("issue is new"), and issue alerts carry an explicit **action interval**: actions run
at most "once every X" per issue, X from 5 minutes to 30 days
([issue alert config](https://docs.sentry.io/product/alerts/create-alerts/issue-alert-config/),
[alert rule API](https://docs.sentry.io/api/alerts/create-an-issue-alert-rule-for-a-project/) —
`frequency`, 5–43200 minutes).

Reopen semantics: "A plain Resolve treats any later event as a regression," and "if the same
issue comes back in a newer release than the one you resolved it in, its status will
automatically change to Regressed"
([issue states](https://docs.sentry.io/product/issues/states-triage/)). Archived issues
resurface automatically as Escalating on a significant spike. Release-awareness is what makes
"reopen" sound there: recurrence *after the fix shipped* is a regression; recurrence before it
shipped is the same issue still happening.

### The crash-reporter model: throttle at the client, dedup at the server

Crashpad (Electron's crash backend) does **no client-side dedup** — every dump is its own report,
identified by a per-install client id, and "the strategy is very simplistic, it simply limits
uploads to one upload per hour, and failed uploads are aborted"
([Crashpad overview design](https://chromium.googlesource.com/crashpad/crashpad/+/master/doc/overview_design.md)).
Electron exposes the same knob: `rateLimit` — "If true, limit the number of crashes uploaded to
1/hour" ([Electron crashReporter](https://www.electronjs.org/docs/latest/api/crash-reporter)).
The lesson: the emitting client's only job is *bounded emission*; identity and grouping live
where the aggregate view is. In cogwork's single-tracker world both jobs land on the filer, so
it needs both mechanisms explicitly.

### The audiodog precedent: the maintainer already built this loop

audiodog pipes `CloudWatch Alarm State Change` events into GitHub issues with **no Lambda**:
EventBridge rule → API destination → `POST /repos/…/issues`, body templated to
`title: "[alarm] <alarmName> (<region)>"`, labels `["needs-triage", "origin:cloudwatch"]`,
DLQ for failed deliveries (`~/sites/audiodog/docs/agents/alarm-to-issue-pipe-spec.md:9-12,188-198`).
Its guardrails, all in one spec (`~/sites/audiodog/docs/agents/agent-dev-loop-spec.md`):

- **The detector is a state machine.** The rule filters `state.value = ALARM`, so an issue files
  on the *transition into* alarm, never per datapoint
  (`alarm-to-issue-pipe-spec.md:63`). CloudWatch's alarm hysteresis is the dedup's first line.
- **Signature = alarm identity** (name/ARN). Triage's dedup phase: "Exact match to an OPEN
  same-origin issue → auto-close the new one as duplicate + append a 'fired again' note to the
  canonical. Match to a recently closed issue → flag, **don't reopen**"
  (`agent-dev-loop-spec.md:145`).
- **Regression vs. not-yet-fixed** is decided by git ancestry against the deploy marker: fix not
  yet promoted → annotate and leave passive; fix already live → genuine regression, run a normal
  proposal (`agent-dev-loop-spec.md:145`).
- **Flood safety**: pipe rate-limited to 1 request/s, worker pool concurrency 2, soft daily
  session budget ~50 (`agent-dev-loop-spec.md:55`; `alarm-to-issue-pipe-spec.md:35`).
- **Machine-origin lifecycle**: PRs use `Refs #n`; a deterministic VERIFY job polls the alarm
  post-deploy and closes the issue only when the signal recovers
  (`agent-dev-loop-spec.md:159,219`). Issue↔alarm correlation is "free: parse `**ARN:**` from
  the pipe-generated body" (`agent-dev-loop-spec.md:219`).
- **Stage/origin labels are explicit** (`origin:*`, `stage:*`), and same-error-on-two-stages is
  two cross-linked issues, never one (`agent-dev-loop-spec.md:75,93`).

### Synthesis for cogwork

- **Fingerprint = the regression's identity, not its measurements.** A stable string from
  (metric or span name, subsystem, direction), values excluded — the Sentry normalization rule.
  Carry it in the issue body as a `<!-- cogwork:… -->` marker so it is machine-scannable and
  invisible to readers, reusing the existing marker codec
  (`packages/engine/src/github/markers.ts:42-62`).
- **Dedup state derives from the tracker itself.** Before filing, scan open (and recently
  closed) `origin:selfperf` issues for the fingerprint marker; open match → append a
  "fired again" comment with the fresh numbers instead of filing. This follows "Name the
  authority; derive the rest" (`docs/agents/technical-disposition.md:227-233`, ADR 0003) — no
  second dedup store to reconcile — and audiodog's canonical-issue pattern. One open ticket per
  fingerprint is enforced **by the filer's code**, per "Enforce at the mechanism, not by
  instructing the agent" (`docs/agents/technical-disposition.md:249-254`).
- **Make the detector stateful.** Alarm-style: a signal must cross the threshold for N
  consecutive windows to enter `alarm`, and file only on the transition. Recovery re-arms it.
  This is where most of the "one ticket per distinct regression" work happens; per-occurrence
  filing with post-hoc dedup is the shape to avoid.
- **Rate limits, both layers.** A hard cap on filings (audiodog: bounded by alarm count +
  1 req/s; Crashpad/Electron: 1 upload/hour; Sentry: per-issue action interval). The scheduler's
  daily run budget (`packages/engine/src/scheduler.ts:53,118`) already bounds what filed tickets
  can *cost*, but not tracker noise — and the 100-open-issue observation window
  (`packages/engine/src/github/client.ts:589`) makes tracker noise a correctness bug, not just
  clutter: enough machine tickets push real work out of the engine's sight.
- **Re-file, don't reopen.** The triage agent may never close (`triage-agent/INSTRUCTIONS.md:16`),
  and reopening a human-closed ticket is the same class of authority violation. Sentry can
  auto-regress because it owns its issue lifecycle end to end; cogwork's tracker is shared with
  humans. audiodog's "flag, don't reopen" is the right borrow — a convergence with Sentry's
  *release-aware* regression logic: recurrence with the fix commit an ancestor of HEAD → new
  issue titled as a regression, cross-linked to the closed one; recurrence with the fix not yet
  merged → comment on the open/closed original, file nothing.
