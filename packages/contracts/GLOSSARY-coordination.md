# Contracts glossary: Coordination

Part of the [contracts glossary](./GLOSSARY.md).

**Claim**:
A coordination record marking an item as being worked: `by`, `claimedAtMillis`, an optional operation, and its **lineage**. Persisted in the Control store for every item, tracker items included (ADR 0036), for its history and its lineage. A Claim is active only as long as a job of the daemon process that took it holds it: **crash recovery** frees each Claim of this daemon's claimant that no job in this process holds, at boot and on each maintenance heartbeat.
_Avoid_: Lock, lease, reservation
_Note (2026-12-15)_: ADR [0059](../../docs/adr/0059-a-work-item-that-matches-has-an-owner-and-a-reason-and-a-park-has-one-meaning.md) adds a rule: a Claim alone never means that a Run is active. Only an active Run does, so a Claim with no active Run cannot make a Work item look like work in progress.

**Attempt record**:
A coordination record of one finished operation attempt on an item: its Operation — keyed by Workflow and Operation, not by lifecycle stage — its outcome (`succeeded` / `failed` / `abandoned`), its time, and its **lineage**. Persisted in the item's coordination authority, as a **Claim** is.
_Avoid_: Run — a run is the local execution; an attempt is the durable outcome
_Note (2026-12-15)_: ADR [0065](../../docs/adr/0065-a-run-ends-with-one-value-of-a-closed-set-and-one-limit-stops-a-loop.md) removes this term. A continuation in the same Run is the retry.

**Handback record**:
A coordination record of a person returning a parked item to the control plane: `by` and `atMillis`. Persisted in the item's coordination authority, as a **Claim** is. The failure counters — exhaustion, stall, crash loop, and the **hop** cap — count only what happened after the newest handback, so a handback discounts an item's failure history without erasing it. The inverse of a **park**: the control plane parks an item for a person when it gives up, and a person hands it back. A second handback moves the line forward.
For a Workflow item a handback resumes the Operation that parked — or, after a `write-failed` park, runs the rest of the action plan — and the resumed Run receives the person's note when the handback carries one.
_Avoid_: Retry (the control plane's own automatic re-attempt of a _retryable_ failure — a handback is a person acting, not the engine), reset, unpark, pardon
_Note (2026-12-15)_: With ADR [0059](../../docs/adr/0059-a-work-item-that-matches-has-an-owner-and-a-reason-and-a-park-has-one-meaning.md), a hand back is the person saying "Try again" on a Park. A problem with a thing that Runs share needs no hand back: the Runs start when the person corrects the thing.
_Note (2026-12-15)_: ADR [0065](../../docs/adr/0065-a-run-ends-with-one-value-of-a-closed-set-and-one-limit-stops-a-loop.md) removes this record. "Try again" starts a new Run in the thread of the Run that ended, and the Run record stores a dismiss.

**Lineage**:
The chain of Runs that one person's act or one source event started: a root, and for each Claim and Attempt record its parent, held in the item's own coordination authority. A hand-off, a fan-out child, and an event whose **cause** is Cogwork's own write keep the lineage; an event a person caused, a schedule tick, and a sweep start a new root.
_Avoid_: Trace, thread, history, Session (one Harness conversation)
_Note (2026-12-10)_: ADR [0055](../../docs/adr/0055-a-thread-is-the-conversation-and-a-run-is-a-record-of-unattended-work.md) adds a different term, **Thread lineage**: the parent of a thread and its relation to that parent (fork, side chat, or Subagent). This entry is the chain of Runs. It describes the code on `main` and changes with the build.
_Note (2026-12-15)_: ADR [0063](../../docs/adr/0063-a-workflow-is-one-agent-and-a-chain-of-workflows-is-a-trigger.md) removes this term, with **Hop** and the hop cap. The Run record names what started the Run, and one limit of Runs for one Work item stops a loop (ADR [0065](../../docs/adr/0065-a-run-ends-with-one-value-of-a-closed-set-and-one-limit-stops-a-loop.md)).
_Note (2026-12-17)_: an amendment of ADR [0056](../../docs/adr/0056-the-thread-store-holds-the-conversation-and-a-client-follows-it-by-cursor.md#amendment-2026-12-17--a-fork-reads-the-log-of-its-parent) adds the fork point to the **Thread lineage** of a fork: one position in the log of the parent. A fork holds no copy of the conversation, and it reads the log of its parent up to that position.

**Hop**:
One step that extends a lineage — a hand-off, a fan-out child, a Workflow start that inherits a lineage, or a Run admitted on a source revision the lineage itself caused, such as a follow-up push that CI then fails. The **hop cap** for each lineage is engine policy and a failure counter: reaching it parks the item with `hop-cap`.
_Avoid_: Cycle, depth, round
_Note (2026-12-15)_: ADR [0063](../../docs/adr/0063-a-workflow-is-one-agent-and-a-chain-of-workflows-is-a-trigger.md) removes this term. See **Lineage**.
