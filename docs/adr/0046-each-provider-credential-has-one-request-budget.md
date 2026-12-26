# 0046 — Each provider credential has one request budget

- **Status:** accepted
- **Date:** 2026-12-07
- **Amends:** ADR [0043](./0043-trigger-observation-holds-condition-state-and-writes-only-decisions.md)

## Context

ADR 0043 decided that the budget a poll uses grows with changes, not with items. That decision is
text. No mechanism holds it, and no test measures it for GitHub. The GitHub transport sends each
request that a caller asks for. It reacts only when GitHub reports that no request remains, and then
every caller stops until the reset.

Each feature that reads a provider can therefore add a cost for each item, and nothing shows it
until the limit is used up. Seven tickets fixed one reader each:
[#989](https://github.com/audio-dog/cogwork/issues/989),
[#986](https://github.com/audio-dog/cogwork/issues/986),
[#1262](https://github.com/audio-dog/cogwork/issues/1262),
[#1389](https://github.com/audio-dog/cogwork/issues/1389) and
[#1585](https://github.com/audio-dog/cogwork/issues/1585) are closed, and
[#1587](https://github.com/audio-dog/cogwork/issues/1587) and
[#1609](https://github.com/audio-dog/cogwork/issues/1609) are open. The next feature then broke the
limit again.

Measured on 2026-12-07 on one Workspace, in the daemon's spans and with `gh api rate_limit`:

- In 30 minutes the daemon sent 5,006 GitHub requests. The pull request Trigger source read 772
  pull requests, each with its check runs, the pull request, its comments, its review comments, and
  its reviews. It sent 645 comment pages with no conditional header, 371 collaborator permission
  reads, and 313 GraphQL pages of closing references.
- The repository has 488 open pull requests, most of them by authors with write access. The source
  reads each one before the assignee ownership gate, and the gate then drops all but about 12.
- The primary limit had 1,546 of 5,000 requests left with 28 minutes until the reset. Before that,
  pushes and `publish-pull-request` calls failed with "rate limit exceeded". A credential read failed
  in the same period, and the Tool reported "Run `gh auth login` and retry".
- The agents' own `gh` calls use the same token. The Engine does not see them, but GitHub counts
  them in the same limit.

GitHub's documented guidance for a client that polls (read in docs:
[best practices](https://docs.github.com/en/rest/using-the-rest-api/best-practices-for-using-the-rest-api)):
send conditional requests, because a `304` does not count against the primary limit; request only
the data that you need; send requests serially; and stop until `x-ratelimit-reset` when no request
remains.

## Decision

**Each provider credential has one request budget, and each request draws on it.** The budget is
in the transport, the one place that every caller goes through.

**The provider is the authority for what remains.** The budget reads `x-ratelimit-remaining`,
`x-ratelimit-used` and `x-ratelimit-reset` on each GitHub response, and Linear's equivalents. These
counts include the requests that the Engine does not send, such as the agents' `gh` calls. The
Engine does not keep its own count of the limit.

**Each request names its caller class.** The classes, in order:

1. **Run-critical:** a write or a read that a Run needs now, such as a push, `publish-pull-request`,
   an output action, or the read after the Run.
2. **Live recheck:** the read before a Claim.
3. **Trigger poll:** a Trigger source's poll.
4. **Maintenance:** heartbeats, sweeps, and the performance sensor.

A request that names no class does not compile, so a new reader cannot send without one. When the
remaining requests fall below a reserve, the Trigger poll and Maintenance classes wait, and their
next poll starts later. Run-critical requests use the reserve. Only a limit that is used up stops
them, and then until the reset. A Tool that a rate limit stops returns "rate-limited" with the time
of the reset, as ADR [0045](./0045-the-agent-places-its-pull-request-in-a-stack-with-engine-tools.md)
says.

**A source reads detail only for the items that can pass the assignee ownership gate.** The gate
decides from facts that the list read already has: the author, the head branch and its link key, the
closing references, and the assignees that the Engine has in its cache. A pull request that cannot
pass costs no detail read. Each GET is conditional, also the comment pages, and the identity of the
connected account is read once for each process.

**Each provider source has a request-count test.** The test runs the source on a transport that
counts the requests that the provider counts (not a `304`), with a fixture of 500 open items. A quiet
poll costs a fixed number of requests. A poll with `k` changed items costs a number of requests in proportion to `k`. Neither grows
with the number of open items. A new reader adds its case to the test, and a change that adds a
request for each item fails it. `linear/host.test.ts` already does this for one Linear read, and the
test copies its shape.

**The person sees the budget.** `cogwork status` shows what remains for each credential, the time
of the reset, and the requests of each caller class in the last hour.

**A credential failure reports its cause.** When `gh auth status` fails because of the network or a
rate limit, the error names that cause, not "Run `gh auth login`". The last token that worked stays in
use until GitHub refuses it.

## Considered Options

- **Fix the pull request source only.** Rejected by **Fix the class, not the instance**. The
  history above is the instance fix, repeated.
- **A fixed quota for each source.** Rejected by **Bound the resource, not the axis.** The resource is
  one hourly limit for each credential. A fixed split wastes budget when a source is quiet and starves
  a source when it is busy.
- **A longer poll interval.** Rejected, as in ADR 0043. A cost that grows with items grows at each
  interval.
- **Webhooks in place of polling.** Not now. The daemon runs on one machine and has no public
  endpoint, and hosting is out of scope on the wayfinder map
  [#1510](https://github.com/audio-dog/cogwork/issues/1510).
- **A GitHub App token with a higher limit.** Not now. A higher limit moves the failure, it does not
  bound it, and it changes the Connection model.
- **The Engine counts its own requests.** Rejected. It cannot see the agents' `gh` calls, so its count
  is always low. **Name the authority; derive the rest.**

## Consequences

- **ADR 0043 gains a mechanism and a test** for its rule that the budget of a poll grows with
  changes. Its decisions about Condition state and the 60-second poll stand.
- **The GitHub client's cooldown becomes part of the budget.** The **Rate-limit scope** of the Linear
  client becomes the key of the Linear budget.
- **Each caller of the transport changes once** to name its class. The compiler finds each one.
- **A Trigger poll can start later** when the budget is low, so a new Run can start later. A Run that
  is already in progress gets its requests first.
- The shape of the budget is a borrow from GitHub's documented guidance, not a standard: the
  guidance is not a spec that clients conform to. The order of the classes is this project's own
  choice.

## Amendment (2026-12-23) — the background readers of a Workspace share one read of each open list

From [#1724](https://github.com/audio-dog/cogwork/issues/1724). A `304` does not use the budget, but
it is a round trip. In one session of three hours, the Ready-to-merge view, worktree maintenance, the
Assignee ownership gate, and the pull request Trigger source each read the same full lists. The
maintenance heartbeat was in progress for 28% of the session.

**The provider owns one shared read of each full open list.** The GitHub source control provider owns
the list of open pull requests, and the routed Issue tracker owns the list of open items. A shared read
returns the last successful read when that read started less than 60 seconds ago. If not, it reads the
provider and keeps the result. The age counts from the start of the read, because a change after the
start can be absent from the result.

- One shared read of the open pull requests, and one of the open items, is in progress at a time. This
  keeps the requests serial. A second reader of the same list waits and uses the result.
- A failed read is not kept, and it is never an empty list. A reader that waited for it reads again
  with its own caller class, because the budget can stop one class and permit another.
- A fresh read always asks the provider, and its result becomes the shared list. The pull request
  Trigger source reads fresh.
- A change of the repository, the teams, or the Connection of a Workspace starts a new list.

**An old list can keep a worktree. Only a fresh read can remove one.** Worktree maintenance looks for
orphaned worktrees with the shared lists. When it finds one, it reads both lists fresh, then the
running Runs, and removes only the worktrees that are still orphaned. When a fresh read fails, it
removes nothing for that Workspace in that heartbeat.

**A request-count test holds the maintenance heartbeat.** It counts each round trip, a `304` also:
`maintenance-request-counts.test.ts`.

Rejected: a snapshot in the Maintenance class only. The Assignee ownership gate would keep a second
copy of the item list. Also rejected: the lists of the Trigger sources as the owner. The Tracker
Trigger source reads by label or by change time, so it never holds the full item list.
