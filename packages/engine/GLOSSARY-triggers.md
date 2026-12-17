# Engine glossary: Triggers

Part of the [engine glossary](./GLOSSARY.md).

**Trigger event**:
One occurrence a Trigger source observes: the Work item it names, that item's new source revision, its **cause**, and its time. A redelivered event names a revision already seen and starts nothing. A condition is not reported as a Trigger event; it is a **Condition state**.
_Avoid_: Webhook, delivery, notification, Daemon event (the client feed)
_Note (2026-12-15)_: ADR [0066](../../docs/adr/0066-an-agent-of-a-run-marks-its-comments-and-the-work-context-marks-the-access-of-an-author.md) removes the **cause** of a Trigger event.

**Condition state**:
What a Trigger source last read about one Work item for its condition subscriptions: each condition that holds, with its source revision, and each **Trigger filter** with its verdict and reason. A source reports it only when it differs from the source's last read, and Trigger observation keeps the latest one in memory, so a restart rebuilds it with one read (ADR 0043). Start over drops the Condition state of its item from Trigger observation and from the source, so the next read reports it again (ADR 0020).
_Avoid_: Snapshot, Trigger event, admission (a condition match is never stored as a pending admission)

**Origin record**:
The engine's record on each artifact it creates — an issue, a pull request, a comment, a Slack post — naming the Work item and Run behind it. Cogwork writes through the person's account, so the account cannot tell Cogwork's writes from the person's; the origin record does. It decides a Trigger event's **cause** and carries lineage across Workflows, and a Slack post Cogwork made never moves the source revision of the conversation it lands in.
_Avoid_: Bot marker, actor check (the account cannot decide), provenance (the Run Plan's stamp)
_Note (2026-12-15)_: ADR [0066](../../docs/adr/0066-an-agent-of-a-run-marks-its-comments-and-the-work-context-marks-the-access-of-an-author.md) removes this term. An agent of a Run puts the **agent mark**, one hidden line, at the end of each comment that it posts, and a Trigger "from a person" does not fire for such a comment.

**Sweep**:
A schedule Trigger with a selector over Work items that already exist — their source, state, and idle time — that gives each selected item one Run. Each sweep starts a new lineage, and the idle time bounds how fast it can repeat.
_Avoid_: Batch, cron job, scan
_Note (2026-12-15)_: ADR [0063](../../docs/adr/0063-a-workflow-is-one-agent-and-a-chain-of-workflows-is-a-trigger.md) removes this entry. A Workflow with a schedule Trigger, whose agent lists the items itself, does that work.

**Catch-up window**:
An occurrence entry's parameter that bounds how far back its Trigger source reads after the daemon was down. Events older than the window are skipped, and the read model reports them.
_Avoid_: Replay window, backfill

**Quiet period**:
An ambient Slack Trigger's parameter: how long a conversation must stay silent before the Trigger fires, so one Run reads a finished exchange. Beside it, _at most every_ bounds how often one conversation fires.
_Avoid_: Debounce, delay, cooldown (that is _at most every_)
