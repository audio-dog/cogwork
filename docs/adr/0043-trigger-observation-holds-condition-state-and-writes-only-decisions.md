# 0043 — Trigger observation holds condition state and writes only decisions

- **Status:** accepted
- **Date:** 2026-12-02
- **Amends:** ADR [0034](./0034-trigger-observation-is-level-triggered.md)
- **Amended by:** ADR [0046](./0046-each-provider-credential-has-one-request-budget.md). Each
  provider credential has one request budget, and a request-count test holds the rule that the
  budget of a poll grows with changes.
- **Amended by:** ADR
  [0059](./0059-a-work-item-that-matches-has-an-owner-and-a-reason-and-a-park-has-one-meaning.md)
  (2026-12-15). The decision for a Work item has four values, each with an owner and a reason, and
  the value "done" goes. The Scheduler also makes a pass when a poll ends, so a wake signal that is
  not sent costs one poll interval. The mechanism below stays on `main` until the build ticket that
  replaces it closes.
- **Amended:** 2026-12-28 — a blocked issue can wait for its first read, see
  [Amendment](./0043-trigger-observation-holds-condition-state-and-writes-only-decisions-amendment-2026-12-28-a-blocked-issue-can-wait.md)
- **Amended:** 2026-12-28 — one request reads 50 blocked GitHub issues, see
  [Amendment](./0043-trigger-observation-holds-condition-state-and-writes-only-decisions-amendment-2026-12-28-one-request-reads-50-blocked-issues.md)

## Context

ADR 0034 makes Trigger observation level-triggered: one Run for each Workflow and source revision,
and recovery from the Control store alone. That decision stands. The way it was built does not.

Every poll turned each item that matched a condition into a Trigger event. The events went through
a stream in batches of 50, and each one was admitted alone, with write transactions, even when
nothing had changed. The filter result was frozen into the stored admission. A separate Scheduler
read the store every 5 seconds. On 2026-12-02, issue #1364 waited about 3 minutes after a poll had
already read it as unblocked. The batches waited a full poll interval each, the newest item came
last, and the stored filter result changed only when a redelivered event rewrote it. Nothing
measured the delay, because the admission path recorded no spans.

The maintainer set the target in the technical disposition (**Correct, then fast, in the engine's
machinery**). When a poll shows work the engine can do, the Run starts within about 5 seconds if a
concurrency slot is free. The poll interval stays 60 seconds. The time the engine adds, and the
rate-limit budget each poll uses, must not grow with the number of open items. The design target
is about 50 Workspaces and about 10,000 open matching items.

The prior art converges on one shape: keep the current level of each object in memory, put only
keys on a queue that merges duplicates, decide each key from the current level, and write durable
records only for decisions. The Kubernetes controller pattern is the reference
([design principles](https://github.com/kubernetes/design-proposals-archive/blob/acc25e14ca83dfda4f66d8cb1f1b491f26e78ffe/architecture/principles.md#L29-L33):
"Edge-triggered behavior must be just an optimization"; client-go's
[work queue](https://github.com/kubernetes/client-go/blob/96596e7a999d6a7b10f037ee1eabe384c4dd91a2/util/workqueue/queue.go#L208-L221);
controller-runtime's
[`EnqueueRequestsFromMapFunc`](https://github.com/kubernetes-sigs/controller-runtime/blob/1e19b8e06116d06d05dc518c6632817cef14e083/pkg/handler/enqueue_mapped.go#L39-L51)
for dependent objects). Prow's
[Tide](https://github.com/kubernetes-sigs/prow/blob/29a357c7396f3ec965f529aba2386a8109f3a5a2/pkg/tide/github.go#L103-L131)
reads GitHub's level on each sync, OpenAI
[Symphony](https://github.com/openai/symphony/blob/be10a1b79df723d6d7612b5651c8522704dafb2e/SPEC.md#L735-L752)
polls a tracker and dispatches from the level, and t3code's `KeyedCoalescingWorker`
(`.repos/t3code/packages/shared/src/KeyedCoalescingWorker.ts`) is the keyed queue written in
Effect. This is a **convergence**: independent implementations, no spec between them.

## Decision

**A Trigger source reports two kinds of fact.** For a condition subscription, it reports the
**Condition state** of each Work item: each condition that holds, with its source revision, and each
filter with its verdict and reason. It reports a Condition state only when the state differs from
its own last read. For an occurrence subscription, it emits Trigger events, as before. A source can
also read one item now, which returns its current Condition state and its Work context prose. The
source still sees subscriptions, never Workflows, and still writes nothing.

**The budget a poll uses grows with changes, not with items.** Each source chooses how:

- Where the provider supports conditional requests, the source reads the full level on each poll.
  A GitHub `304` does not count against the primary rate limit
  ([conditional requests](https://docs.github.com/en/rest/using-the-rest-api/best-practices-for-using-the-rest-api#use-conditional-requests)),
  so an unchanged page costs nothing.
- Where it does not, the source reads only what changed since its last read. When an item changes,
  it also reads the items whose filters depend on it, such as the issues a closed blocker blocked.
  A rolling full read of a fixed number of pages on each poll is the safety net. At the design
  target, one full pass takes at most 15 minutes.
- Filters are level facts in the same reads: GitHub's `issue_dependencies_summary.blocked_by`
  counts open blockers (observed; the
  [issue dependencies API](https://docs.github.com/en/rest/issues/issue-dependencies) lists the field
  without defining it), and Linear's `hasBlockedByRelations` filter runs on the server
  ([schema](https://github.com/linear/linear/blob/63a5eabc37c5798436cbd002e93a989bbd3a6c2b/packages/sdk/src/schema.graphql#L15162-L15169)).
  Closing a blocker does not move the blocked issue's GitHub `updated_at` (observed on #1151 and
  #1102), so a read of changed items alone cannot see it.

There are no batches. A source advances an occurrence cursor only after Trigger observation has
admitted the events before it. Every polled source keeps the one 60-second poll interval.

**Trigger observation holds the Condition state in memory and decides each Work item from it.** It
keeps the latest Condition state of every subscribed item, keyed by Work item, and a queue of items
to decide. A key is on the queue at most once, and one fiber at a time decides it. A key enters the
queue when its Condition state changes, when a Trigger event names it, when a Workflow's
subscriptions change, when a Run on it ends, when a retry on it falls due, and when the engine wrote
to it. An Action plan names the items it writes, and an origin record names the items it creates.
For those items, the engine reads the item again at once instead of waiting for a poll.

To decide a Work item, Trigger observation pairs its Condition state and its pending Trigger events
with the active subscriptions and the item's Coordination view. Each pair is ready, waiting (with
the reason, and when it was last read), done, or not matching. The decision is a pure function of
those facts.

**Only decisions are written.** Trigger observation writes a source revision the first time it
sees it, and the engine writes processed and withdrawn admissions, Claims, attempts, and parks, as
before. A condition match is never written as a pending admission row. Pending rows remain only for
work that no read can rebuild: occurrences, and work the engine mints, such as hand-offs, fan-out
children, and pending Action plans. After a restart, the first read of each source rebuilds the
Condition state, and a processed row still stops a second Run for its revision.

**The Scheduler wakes on change.** It dispatches when ready work changes, when a Run ends, when a
limit or the pause changes, and when the earliest retry falls due. The 5-second heartbeat is
removed. The read model publishes on change, behind the coalescing refresh of engine ADR
[0014](../../packages/engine/docs/adr/0014-mutations-acknowledge-the-write-and-the-snapshot-converges-behind-a-coalescing-refresh.md).
The order of waiting work does not change.

**One live read before the Claim.** At a Trigger's start Operation, the Workflow runner reads the
item now before it claims, as today. The result also updates the Condition state. When the item
fails a filter, it goes back to waiting with the fresh state, and it is not offered again until the
state changes. The Scheduler's own check before it reserves a slot is removed.

**The latency is measured.** Trigger observation records a span for each decision. Two metrics give
the time from a Condition state change or a Trigger event to ready, and from ready to the start of a
Run. A test with the test clock drives one change through 10,000 items and holds the first metric to
the target.

## Considered Options

- **Keep the event pipeline and remove its costs.** Skip the writes for an unchanged redelivery,
  add the spans, and wake the Scheduler on admission. Rejected: the redelivery path is still the
  path for every item on every poll, and the filter result still lives in two places, the stored
  admission and the provider.
- **Write a pending row for each new condition revision.** Rejected: the row freezes a filter result
  that the provider can change without a new revision, which is how #1364 waited. A match that stops
  holding also needs a withdrawal write. The in-memory state cannot go stale, because a read
  replaces it.
- **A periodic full sync on each poll, as Tide does.** Rejected: Tide's latency floor is its sync
  period, and on a provider without conditional requests a full read on each poll uses a budget that
  grows with the number of items.
- **Recover from the tracker alone, as Symphony does.** Rejected: Symphony keeps no durable state,
  so it gives up one Run for each source revision, and it loses occurrences across a restart.
- **A durable-execution engine such as Temporal.** Rejected: its SQLite store is
  [for development and testing only](https://github.com/temporalio/documentation/blob/ce77b8d4ea775e09e3a1c8409c1b99eb9ed523e1/docs/encyclopedia/temporal-service/persistence.mdx),
  it would be a second coordination system, and it does not sense trackers.
- **Webhooks now.** Rejected for now: a laptop has no public endpoint, GitHub's forwarding tools are
  [for testing only](https://docs.github.com/en/webhooks/testing-and-troubleshooting-webhooks/using-the-github-cli-to-forward-webhooks-for-testing),
  and Linear needs a [public HTTPS URL](https://linear.app/developers/webhooks). Push comes later as a change inside one Trigger source: the source reports a
  Condition state sooner, and nothing outside it changes.

## Consequences

- The old path is removed, not kept beside the new one: the pending admission row written on each
  poll, `refreshPending`, the filter verdicts stored on admitted events, the 50-event batches, the
  5-second Scheduler heartbeat, the Scheduler's `isWaiting` check, and the `changes`, `catalog`, and
  `refresh` members of `TriggerObservation`, which have no production caller.
- Views that listed pending condition admissions read Trigger observation's in-memory state.
  Mission control shows why an item waits and when it was last read. It has no "check now" control.
- The Work context prose is read once, when the Run is admitted, through the source's read of one
  item. It is no longer read on every poll. ADR 0030 still holds.
- Until the first read after a start finishes, condition matches are not visible. That is one read,
  a few seconds.
- About 10,000 Condition states fit in a few megabytes of memory.
- Some provider behaviour is not documented. GitHub does not document `issue_dependencies_summary`,
  and Linear does not say whether a relation change moves `updatedAt`. Dependent reads cover the
  documented changes within one poll. The rolling full read bounds the rest.

## Amendment (2026-12-05) — the read of a poll is inside the latency target

On 2026-12-05, the `test` check on pull request #1561 failed at 18:16:59 UTC. Its follow-up Run
started at 18:44:35, about 27.5 minutes later, and a concurrency slot was free all that time.
Trigger observation and the Scheduler acted within seconds of the report. The delay was in the pull
request Trigger source. One poll read every open pull request of every Workspace, one at a time,
with up to five requests each, and it reported only when the whole read ended. The colonylabs/colony
Workspace had 466 open pull requests, so one poll took about 14 minutes, and the next poll started
60 seconds after that.

The decision above bounded the budget of a poll but not its duration. A `304` costs no rate limit,
but it still costs a round trip. The latency metric and the 10,000-item test also start when a
Condition state reaches Trigger observation, so the read was outside every measurement.

**The target runs from the provider to the Run.** A change that the provider shows reaches Trigger
observation within one poll interval plus the read of its own Workspace. The Run then starts within
about 5 seconds if a concurrency slot is free. For a Workspace of about 500 open items, that is about
75 seconds from the change to the Run.

**A Workspace's read waits for no other Workspace.** The provider poll stream polls each Workspace on
its own, and it reports the Condition states of a Workspace when that Workspace's read ends. The
60-second interval runs for each Workspace from the end of its own admission.

**The time a read takes grows with changes, not with open items.** A source reads the details of an
item only when the list read shows that the item changed, or when an earlier read left a fact
unsettled, such as a check that still runs or a mergeability that GitHub has not computed. The list
read is the only part that grows with open items, at one page for each 100 items, and a conditional
request makes an unchanged page cheap. Some changes do not show in the list. For those, the source
watches what it can read cheaply and keeps the rolling full read as the safety net:

- A move of the base branch does not change the pull request. The source reads the tip of each base
  branch once on each poll, and it reads mergeability again for the pull requests on a base that
  moved. Observed: the list's `base.sha` does not follow the base branch (#1579 showed `54efd1f6`
  while `main` was at `9475a7b5`).
- A check run that changes on an unchanged head does not change the pull request. The source reads
  the checks of a head again until each of them has completed. After that, only the rolling full read
  sees a check that runs again.

**An item that no Trigger can admit costs no detail read.** Before it reads the details of an item,
the source asks Trigger observation's assignee rule through its read port. The rule stays in one
module, and admission still applies it.

**The latency is measured from the provider's own time.** A metric gives the time from the time of a
source revision, such as a failed check's completion, to ready. The scale test drives the source as
well: a change in one Workspace reaches Trigger observation within one poll interval while another
Workspace holds 10,000 open items. Every fiber that the engine forks records spans. On 2026-12-05, the
Trigger source fibers and the decision loop recorded none, because the daemon built the engine layer
beside the telemetry layer, not on top of it.

Considered options:

- **One batched GraphQL read of the open pull requests with their checks.** Rejected. Observed on
  colonylabs/colony (465 open pull requests) on 2026-12-05: a page of 25 pull requests with their
  check runs took 7 seconds, a page of 50 timed out after about 10 seconds, and a page of 100 with
  only the check rollup took 9 seconds. Each query costs 1 point, but the time still grows with open
  items.
- **Concurrent reads of each pull request.** Rejected. The time and the budget still grow with open
  items, and every request draws on one rate limit.
- **A shorter poll interval.** Rejected. The read caused the delay, not the interval, and the
  maintainer keeps the 60-second interval to protect the rate limit.

## Amendment (2026-12-21) — one pass of the rolling read takes 15 polls

The rolling full read read 14 pull requests in full on each poll, the design target of about 200 for
each Workspace in 15 polls. colonylabs/colony has 466 open pull requests, so a check that ran again
on an unchanged head waited about 34 polls. A stacked pull request whose pull request below had
merged read that pull request and its merge commit on every poll.
([#1630](https://github.com/audio-dog/cogwork/issues/1630))

**The rolling read is sized by the open pull requests of a Workspace.** It reads one fifteenth of
them on each poll, so one pass takes 15 polls. It reads at least 14, so a small Workspace keeps a
short pass, and at most 34, so the time of a poll stays bounded above 500 open pull requests.

**The rolling read reads only what nothing else sees.** It reads the check runs, because a check
that runs again does not change the pull request, and the detail, because GitHub can compute the
mergeability of an unchanged head and base again. It does not read the comments, the review
comments, or the reviews: the update time shows them (observed in #1587). At 466 open pull
requests, a poll makes 64 rolling reads, where it made 70 before.

**Feedback is settled 30 seconds after its update time.** The update time has a precision of one
second, so a second comment in the same second does not move it, and the list of comments can lag
the update time. The source therefore reads the feedback again until one read came at least 30
seconds (the grace of the modified-since read) after the update time. A change costs one more
feedback read, not a read on each poll.

**A fact that cannot change is read once.** A merged pull request below stays merged, and a head
holds a merge commit or not for good. The source keeps both, so a stacked pull request costs no read
on a poll where its head did not change.

Facts behind it, observed on 2026-12-21: a conditional read of check runs gives a `304` that does
not move `x-ratelimit-used`, also for an empty list. GitHub does not document whether a `304` counts
toward its secondary limit of 900 points a minute for each endpoint. The rolling read stays below
the request count it had before, so it adds no exposure to that limit.

Considered options:

- **A conditional read of the checks of every open head on each poll.** Rejected. The time of a poll
  grows with open items, which the amendment of 2026-12-05 rejects, and the secondary limit for a
  `304` is not documented.
- **Keep the rolling read at 14.** Rejected. The wait for a check that runs again grows with open
  pull requests.
- **Start the poll interval when the read starts.** Rejected. The amendment of 2026-12-05 starts the
  interval of a Workspace when its admission ends, so that one Workspace cannot poll again while its
  reports wait. A pass of 15 polls takes 15 minutes plus the time of 15 reads.
- **Keep the comments, the review comments, and the reviews in the rolling read.** Rejected. They cost
  three reads of each pull request in the read, and a pass would still miss a comment for up to 15
  polls. The settle time above sees it in the next poll.
- **A time bound on an empty list of checks.** Rejected. It would count "no checks yet" as "no
  checks", and it saves no budget, because an unchanged empty list gives a `304`.
