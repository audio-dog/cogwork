# Start over asks each holder of a Work item to drop it

Amends ADR [0018](./0018-start-over-deletes-what-cogwork-knows-about-a-work-item.md).

Amended by the [amendment of 2026-12-16](./0018-start-over-deletes-what-cogwork-knows-about-a-work-item.md#amendment-2026-12-16-start-over-stays-in-the-rework-as-a-full-reset) to ADR 0018. The rule of this ADR stands in the rework: each module that holds knowledge of a Work item has a Start over operation. The holders change: the Workflow action plan store and the Run ledger go, and the modules for the Run records, the stack record, the threads of a Run and the worktree folder are new holders.

ADR 0018 made Start over delete what Cogwork knows about one tracker item. It did that with a list of table names in the Start over module, because the Control store held all of that knowledge. ADR [0043](../../../../docs/adr/0043-trigger-observation-holds-condition-state-and-writes-only-decisions.md) then moved a part of it into memory. Trigger observation holds the item's Condition state and the source revisions it settled, a Trigger source holds the Condition state it last reported, and the Workflow runner holds the last result it refused for the item. Start over cleared none of these.

On 2026-12-03 a person started #1156 over. The rows went, but Trigger observation still held the item's source revision as observed, so it did not write the item row again. The item's state changed in the same minute, the item became ready, and each Claim was refused with "source revision must be observed first". The Scheduler started the item 74 times and used the daily budget. Without that state change the result is silent: a source reports a Condition state only when it changes, so nothing reads the item again, and the Triggers never admit it.

**Each module that holds knowledge of a Work item has a Start over operation, and Start over calls them.** The Start over module names no table of another module.

- **Coordination** deletes the item's coordination records. It refuses while a Claim is active.
- **The Trigger observation store** deletes the item's admissions.
- **The Workflow action plan store** and **the Run ledger** delete the item's plans and Runs, as before.
- **Trigger observation** drops the item's Condition state and settled revisions, tells each Trigger source to start the item over, and decides the item again.
- **A Trigger source** drops its last report of the item. Its next read reports the item's Condition state again, although the state did not change. A read that is in flight keeps the drop, because the source compares a read with the reports that it holds when the read ends.
- **The Workflow runner** drops the result it refused for the item.

The Control store deletes stay in one transaction, under one hold of the write gate. The operations of Coordination and of the Trigger observation store take no gate of their own for that reason.

**Start over gives its delete to Trigger observation, which runs it.** Trigger observation runs the delete and then drops its memory under one gate. An admission holds the same gate while it observes a source revision and then holds it (a Condition state) or stores its admission (a Trigger event). So an admission that is in flight ends before the delete, or starts after the drop. Without the gate, such an admission keeps a revision whose record Start over deleted, and nothing observes it again. The order "delete, then drop" is in one operation, so a caller cannot get it wrong, and the step is not interruptible: a caller that goes away cannot leave the records deleted and the memory in place.

The promise of ADR 0018 stays as written: the item's Triggers admit it again on the next poll, as new work.

## Considered Options

- **Clear only the Condition state from Start over.** Rejected by **Fix the class, not the instance**: the Trigger source still does not report the item again, and the Workflow runner still gives the next Run the issues of a result from before the Start over. Tests reproduced both.
- **Observe the source revision again on each report, and not from memory.** Rejected as the fix: it writes on each changed report, and it does nothing for an item whose source does not report it. ADR 0043 keeps the write for the first time a revision is seen.
- **Let the Claim write the item row.** Rejected: the Claim would succeed with no source revision recorded. Coordination reads the processed revisions of an item through its recorded source revision, so it would not read the processed admission of that Run.
- **Observe every source again from the start.** This is what a change of the assignee allowlist does. Rejected: one Start over would read every item of every Workspace again, and a script that starts 75 items over would do that 75 times.
- **Keep the Condition state of every subscribed item in memory, settled or not.** Start over would then only decide the item again. Not taken here: it changes what ADR 0043 built, and the settled state exists so that a decision is made once.

## Consequences

- A new place that holds knowledge of a Work item in memory needs a Start over operation, and Start over must call it. A test that starts an item over through that module is the guard.
- Between the commit and the drop of the memory, a decision can find the item ready with no item row. Its Claim is refused, and the item waits one minute with the reason (ADR [0021](./0021-the-daily-budget-counts-runs-in-the-run-ledger.md)). No Run starts on it.
- A decision does not take the gate. A decision of the item that waits on a Control store write while Start over runs, with an admission of the item between the two, can settle the revision from its old read. The item is then not offered until its Condition state changes. This needs three steps in one short window, and no test reproduces it.
- Start over admits the item again on the source's next read of it, which is one poll interval for a label that the source reads in full on each poll. When #1394 reads an item at once after an engine write, Start over can use that read.
- ADR 0011's rule stays: only Start over deletes coordination records. The delete is now an operation of Coordination, named for the command.
