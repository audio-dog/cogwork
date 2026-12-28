# Engine glossary: Daemon and scheduling

Part of the [engine glossary](./GLOSSARY.md).

**Daemon**:
The long-lived host process that runs the engine on one machine: it serves the RPC group and drives Trigger observation, scheduling, and performance-regression heartbeats. Not a class — a set of modules composed at startup. `Daemon.serverLayer(hostAdapters)` assembles the RPC server, framing, stores, registry, Harnesses, scheduler, Trigger sources, and Workflow runner.
_Avoid_: Engine, orchestrator app, server (that's the RPC transport)

**Daemon lock**:
The exclusive lock that one daemon holds on its Control store from boot until it stops (`<store>.daemon.lock`). It is keyed on the real path of the store file, so two spellings of one store, for example through a symlink, get one lock. The schema lock is keyed the same way. The daemon takes it before it binds the socket and before it boots the store. A second daemon on the same store fails with `ControlStoreInUse` and changes nothing. The daemon refreshes the lock's modification time while it runs. A lock that a killed daemon leaves behind turns stale when it is not refreshed for the stale window, and a new daemon waits a little longer than that window before it refuses. If the lock is compromised, the daemon first makes its Control store connection read-only. Then it ends its drain, interrupts its jobs, and stops. The writes of the drain and of the jobs fail, so the stop does not change the ledger or the Claims of the daemon that took over the lock. Crash recovery, including its Claim-release pass, is correct only because of this lock: it assumes that no other daemon writes the same store. Direct CLI reads of the store do not take it.
_Avoid_: schema lock (the short lock that serializes the schema preflight), write gate (the in-process write serializer)

**Trigger observation**:
The background service that keeps the latest **Condition state** of every subscribed Work item in memory, admits each occurrence's Trigger event durably, and decides each Work item for each subscription: ready, waiting (with the reason and when it was last read), done, or not matching. It decides an item again only when something about it changed, and it writes only decisions, never a pending row for a condition match (ADR 0043). It is the Scheduler's source of ready work.
_Avoid_: Reconcile worker, snapshot, classifier

**Rate-limit scope**:
The key that says _whose_ **request budget** a call spends. Linear's limit is per user and shared across every key that user owns, so its scope is the token env var — all workspaces reading through one token wait together. A GitHub request's scope is the bound Connection id, or `github:<token env var>` when no Connection is bound, so two Workspaces on one token share one budget and two tokens have two (ADR 0046).
_Avoid_: Credential id (the credential store's business), workspace key (the point is that it is _not_ per workspace)

**Request budget**:
The one hourly allowance of provider requests for each credential, which every caller of that credential draws on: Trigger sources, live rechecks, Cogwork Tools, output actions, and maintenance. The provider is its authority: the budget keeps the last `x-ratelimit-remaining`, `x-ratelimit-used` and `x-ratelimit-reset` of each GitHub response (one reading for each GitHub resource, such as `core` and `graphql`), and the `x-ratelimit-requests-*` headers of each raw Linear response, so it also counts the requests that the agents send with the same token. It keeps no count of its own. Below a reserve of 10% of the limit, it stops Trigger poll and maintenance requests until the reset; Run-critical and live-recheck requests continue. When nothing remains of a resource, it stops every class of request to that resource until the reset. When the provider asks for a wait (a secondary limit, `retry-after`), it stops every request of the credential until then. Provider headers are untrusted input, so the budget stops no request for more than one hour on one reading: a later reset or wait counts as one hour from now, and a reading whose remaining is above its limit is discarded. A stopped request fails as `rate-limited` with the time it can resume, so a provider poll starts its next poll after the reset and a Cogwork Tool returns the failure as data. `cogwork status` shows, for each credential, what remains, the reset, and the sent requests of each **caller class** in the last hour (ADR 0046).
_Avoid_: Quota (a fixed split for each source, which ADR 0046 rejects), rate limit (that is the provider's rule, not Cogwork's share of it), daily budget (that counts Runs)

**Caller class**:
The kind of work that a provider request is for, which each request names: Run-critical, live recheck, Trigger poll, or maintenance, in that order. Run-critical is a write or read that a Run or a person waits on now: a Run's own reads and writes, Cogwork Tools, output actions, park notices, and the daemon's RPC handlers. Live recheck is the read before a Claim. Trigger poll is a Trigger source's poll, with its admission and assignee reads. Maintenance is the maintenance heartbeat, the sweep, and the performance issue filer. When the **request budget** is low, the lower two classes wait first. The class is an Effect service (`RequestCaller`) that each transport request requires, so a request with no class does not compile; a credential probe at connection establishment is the one request that draws on no budget, because its token is not yet any Connection's credential (ADR 0046).
_Avoid_: Priority (a number with no meaning), source (one source can send in more than one class)

**Cooldown window**:
The span a rate-limit scope is held out of polling for, opened when a source reports `rate-limited`. Length comes from the source's own retry timing when it has any (Linear's `retryAfter` / `requestsResetAt`), and from exponential backoff when it doesn't. Entering a window warns once; the skipped ticks in between are quiet, and a successful poll closes it.
_Avoid_: Circuit breaker (nothing is tripped open by error rate), throttle

**Ready-to-merge view**:
A read-model projection of Cogwork-opened pull requests that are open, not drafts, green, conflict-free, and approved. It runs no model and changes no Workflow state.
_Avoid_: Classification, merge stage, role

**Assignee ownership gate**:
A per-workspace Trigger-observation precondition: when `issueTracker.assigneeAllowlist` is set, an observed tracker item is admitted only when an assignee is on the list. A pull request is admitted only when a work item that its link key names has an assignee on the list. When no work item is linked, the pull request author must be on the list. A pull request event without its author and link key is not admitted. Absent means no gate. The bound Connection's account is distinct from whose work the daemon may take.
An issue event carries the assignees from the read that made it, and the gate decides from them. An issue event without assignees is not admitted. Only a successful read decides "not on the list". A failed lookup is not an answer: the event waits, and the Trigger source reports the failure.
A Trigger source reads detail only for a pull request that can pass the gate. It decides from the list read and the assignees that the gate already holds, and it looks up no item. A pull request whose linked work item has assignees that the gate does not hold can pass (ADR 0046).
_Avoid_: Assignee filter (it gates every Workflow, not just a view), permission check

**Scheduler**:
The in-memory concurrency gate. It picks ready work under global, per-workspace, and daily-budget limits, then forks a Workflow Run. It has no fixed tick: it dispatches when ready work changes, a Run ends, a limit or the pause changes, or the earliest retry falls due. Waiting work orders by whether the Workflow already acted on the item, priority, then oldest observed revision. The daily budget counts the Runs that the Run ledger holds for the current UTC day, without a Run whose launch was declined, and a reservation with no Run yet holds one unit (ADR 0021).
_Avoid_: Queue, dispatcher, runner

**Drain**:
The scheduler's graceful stop: it picks no further candidates and gives the runs already in flight a **grace window** to finish on their own and record their normal outcome. Whatever is still running when the window closes — or when a second stop signal ends the wait early — is recorded `interrupted` and its agent torn down.
_Avoid_: Shutdown (the whole process exit, of which this is one step), quiesce, graceful kill
_Note (2026-12-15)_: ADR [0061](../../docs/adr/0061-the-harness-interaction-module-owns-the-harness-process-of-a-thread.md) changes the target. A daemon stop does not wait for a turn and does not cancel it: the turn continues at the next start, with a continuation message. If a grace window stays for a Run is a decision of the Workflow model. This entry describes the code on `main` and changes with the build.

**Crash recovery**:
One rule, applied at boot and on each maintenance heartbeat: an active Claim of this daemon's claimant whose Work item has no job in flight in this process is held by nothing, so the daemon frees it. A job holds its item from before it takes a Claim until after it releases the Claim. Both a Scheduler job and a person's approval or answer on an Action plan are jobs. The boot pass runs once before the Scheduler first dispatches. Each Run still `running` from a daemon that stopped without draining is marked `crashed`, and three crashed Runs in a row since the last handback park the item `exhausted`. An `interrupted` Run is not a crash. No job is in flight yet, so the boot pass then frees every Claim of this daemon's claimant, whatever the status of the item's Run. While the daemon runs, the maintenance heartbeat applies the same rule to a Claim whose release failed or that a path did not release. The heartbeat frees a Claim only when it finds the same Claim (the same item and `claimedAtMillis`) with no job on two heartbeats in a row. It frees nothing while the Scheduler drains. Each free writes a warning that names the item, the operation, `claimedAtMillis`, and `boot` or `heartbeat`, and it increments `cogwork_crash_recovery_claims_freed_total`: a free on a heartbeat is a missed release, a defect to find. The freed item is admitted again (ADR 0036).
_Avoid_: Claim recovery (the fixed pipeline's sweep, deleted), drain (the graceful stop, the mirror image of this)

**Candidate**:
One piece of ready work — a Workflow, a Work item, and its source revision — plus the reservation keys that keep it from being picked twice.
_Avoid_: Job, task
