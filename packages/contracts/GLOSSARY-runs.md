# Contracts glossary: Runs

Part of the [contracts glossary](./GLOSSARY.md).

**Run plan**:
The immutable, engine-validated resolution of one Operation and its Work Context. Its members, named after TanStack AI: Harness Adapter, Instructions, Messages, Work Context, Tools, Skills, MCP, Subagents, Hooks, Middleware, Sandbox (optional Workspace and Policy), Structured Output, Persistence, Connections, and Provenance. Messages contain the resolved user turn. Instructions stay separate. Work Context freezes the admitting snapshot's coordination facts and the work item's prose — its body and comment thread, read through the issue-tracker port at admission — beside the work-item reference (ADR 0030).
Run Plan members are **not** the same list as contribution kinds. Rules is a kind but not a member — it resolves into Instructions. Tools, Connections, and Middleware are members but never contributions.
Every plan carries a mandatory **provenance stamp**: a Plugin item's declared version where it has one, a content revision where it does not. No contribution carries its own version — no platform in the field versions the capabilities inside a bundle. The plan is accepted before dispatch and never changed by runtime observations.
_Avoid_: Run manifest, resolved stage, harness request, operation settings

**Run**:
One execution of one run plan by one harness, captured with its events, outcome, usage, and timings. The run records what was projected and observed without changing its plan.
A Run is `declined` when the Engine stops it for one of two reasons:

- **Pull request refused.** The Harness finished its work, but the pushed head was missing or not ahead of its base. This decline records a failed coordination attempt and releases the claim for normal retry or a park. In a Workflow the same refusal is the precondition of _Open a pull request_, checked when the engine builds the action plan.
- **Launch precondition failed.** The Harness stream failed with a retryable `launch` Harness error before the Harness emitted its first event, for example a readiness probe that timed out. The Harness did no work, so this decline records no attempt, does not move the item toward _exhausted_, and does not count for the daily budget. The Run returns `waiting`, and the next poll checks again.
  _Avoid_: Attempt (the durable coordination form), job. Do not confuse with the harness's `RUN_STARTED` / `RUN_FINISHED` stream events, which are moments inside a run.
  _Note (2026-12-10)_: ADR [0055](../../docs/adr/0055-a-thread-is-the-conversation-and-a-run-is-a-record-of-unattended-work.md) changes the target. A **Run** is the record of one piece of unattended work that a Trigger started: it has an end and a result, it holds the Claim, and it points at one or more **threads**. A **thread** is the durable conversation with an agent, and a **turn** is one message to the agent and the work of the agent until it stops. A chat thread has no Run. This entry describes the code on `main` and changes with the build.

**Run ledger**:
The daemon's local store of runs, their immutable Run Plans, and their events — in-memory, or a region of the Control store on disk. A Run and its Plan are accepted together before dispatch, keyed by Run ID. It also holds run history, harness sessions, and token usage. The Scheduler counts the Runs of the day from it for the daily budget. Losing it is safe because coordination lives in the Control store outside the ledger's region and stays authoritative; the count of the day then starts again from zero.
_Avoid_: Source of truth, database, backlog, Control store (the ledger is one disposable region of it).
_Note (2026-12-10)_: ADR [0055](../../docs/adr/0055-a-thread-is-the-conversation-and-a-run-is-a-record-of-unattended-work.md) changes the target. The session log of `@tanstack/ai-harness` is the authority for the conversation and for the facts of a turn: the id, the start, the status, the end, the model and the tokens. The Run record holds only what the AFK system knows: the Workflow, the Trigger event, the Work item, the threads, the end and the result. This entry describes the code on `main` and changes with the build.

**Run event**:
One persisted, sequenced entry in a run's stream — an encoded harness event stored with a `seq` and timestamp.
_Avoid_: Log line, message

**Run activity**:
A live envelope broadcast while a run is in flight: run identity (run id / sequence / timestamp), the correlation ids for grouping, and the one whole harness event. What the watch stream carries. The same shape is rebuilt when a settled run's persisted events are replayed for the run drill-in, so live and history read identically.
_Avoid_: Run event (the persisted form), notification

**History end**:
The marker a run's watch stream (`WatchActivity`) sends after the replayed history and before the live run activity. The stream's item type, `RunWatchItem`, is either a run activity or this marker. It is a stream-control item, like `SeedEnd`: it carries a delivery fact, not a domain fact. A client shows history-derived state, such as the latest status line, only after it. A stream that stops on a terminal event in history ends without it, and the end of the stream means the same thing.
_Avoid_: Caught up, seed end (that is the `WatchEvents` marker)

**Session**:
A first-class entity with its own `SessionId`, grouping the runs that make up one conversation — a run points at it by foreign key (`RunRecord.session`), and runs on the same branch share one while their selected harness remains unchanged. Every session is permanently owned by the harness that created it and can be resumed only by that harness; model, model-option, operation, and instruction changes do not affect compatibility. A fresh start always mints a new session. It comes in two kinds. An **owned-transcript** session is the provider runner's: the whole conversation lives in our run ledger, so its transcript folds straight from the events and no handle is kept. An **opaque-handle** session is a CLI harness's: the harness keeps its own history and hands back an opaque `handle` (e.g. Cursor's session id) we store to resume it — `null` until the harness emits one. The kind is not a guess: each harness runner declares its `SessionKind` beside its name, and the session store mints the matching one. The session is minted when the run is inserted, before the harness has said anything (see engine ADR 0002), so a run always names a session even before it can be resumed. A Workflow Run resumes a Session for one of three reasons, in this order: a pending action plan, a hand-back, or a **Refused result** that says the result is not JSON or does not match the schema, from the previous attempt for the same item and Operation. The third resumes only when the refused attempt's Session belongs to the selected Harness and can resume (an owned transcript, or an opaque handle that is not `null`); otherwise the Run mints a new Session.
_Avoid_: Run, connection, handle (that's one field of the opaque-handle kind, not the session itself)
_Note (2026-12-10)_: ADR [0055](../../docs/adr/0055-a-thread-is-the-conversation-and-a-run-is-a-record-of-unattended-work.md) changes the target. A **Session** is the conversation of one Harness inside a **thread**, with the native handle of that Harness. A thread has one Session at a time, and it gets a new one when the Harness changes or on `/clear`. A "session" of `@tanstack/ai-harness` is a different thing. This entry describes the code on `main` and changes with the build.

**Exhausted / stuck**:
The two failure outcomes that stop spending tokens after work starts. A Run is _exhausted_ after three consecutive failed attempts for one Workflow Operation. An agent is _stuck_ when its result reports it cannot proceed; the item parks at once with the summary. A new qualifying source revision can clear the park as a handback. Both are distinct from _blocked_, which is unresolved dependencies before an attempt.
_Avoid_: Blocked (dependencies now), failed (the single, still-retryable attempt status).

**Interrupted / crashed**:
The two restart outcomes, distinct from the failure outcomes above: neither is an **attempt record**, and neither advances an item toward _exhausted_. A run is _interrupted_ when the daemon stops it gracefully during a drain. A run is _crashed_ when startup finds it still `running` because the daemon died ungracefully. Neither Run resumes: Workflow Runs have no resume path, so the item is admitted again and a new Run starts. A small per-item cap on consecutive crashes tips the item to _exhausted_, so a poison-pill item cannot restart forever. Neither keeps its **claim** across the restart: the next boot frees it (ADR 0036).
_Avoid_: Failed (a real, still-retryable attempt), exhausted (the terminal failure outcome).
_Note (2026-12-10)_: ADR [0055](../../docs/adr/0055-a-thread-is-the-conversation-and-a-run-is-a-record-of-unattended-work.md) changes the target. A Run continues in its thread after a daemon restart, and after three restarts in a row it ends as failed. This entry describes the code on `main` and changes with the build.
