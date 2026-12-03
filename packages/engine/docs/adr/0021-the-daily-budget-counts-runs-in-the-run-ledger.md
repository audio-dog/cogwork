# The daily budget counts the Runs in the Run ledger

Amends ADR [0016](./0016-run-plan-resolution-and-run-completion-are-modules-of-the-workflow-runner.md).

The Scheduler charged one unit of the daily budget when it reserved a slot, and it gave the unit back by outcome: `skipped` and `waiting` got it back, `completed` and `retry` did not. A job that crashed had no outcome, so it kept the charge, and the Scheduler offered its item again at once. The count lived in memory only, so a daemon restart set it to 0.

Two incidents came from that rule. On 2026-11-11 an Action plan failure escaped settlement, and the Scheduler retried four jobs 44 times and used the daily budget (ADR 0016). ADR 0016 sent each failure of a claimed Run to an attempt record. On 2026-12-03 a Claim was refused before any Run existed, so there was no attempt to record, and the Scheduler started one item 74 times in 7 minutes and used the budget again. On that day the Run ledger held 20 Runs for the UTC day, and the count had started again from 0 at a restart.

**The daily budget counts Runs, and the Run ledger is the authority for them.** On each dispatch the Scheduler reads from the Run ledger the number of Runs that started in the current UTC day. A Run whose launch was declined does not count: its Harness did not start. The Workflow runner settles that Run with a usage of zero tokens, and the count leaves out a declined Run with that usage. A Run that is declined because its pull request was refused counts, because its Harness did the work. Between two reads, the Scheduler adds one when a Run starts. A reservation that has no Run yet holds one unit, so the Scheduler cannot start more jobs than the budget has left. The number that the app shows is the count itself.

There is no refund, because nothing is charged before a Run exists. A job that ends with no Run frees its hold.

**A job that fails while it holds no Claim waits, with the reason.** The Workflow runner records the failure as the reason that the item waits, logs it, and returns `waiting`. The item shows in the Waiting group with that reason, and the Scheduler offers it again after one minute. A park is not possible here: a park is a coordination record, and a refused Claim means Coordination cannot write for the item.

**A job that crashes is offered again after one minute, not at once.** This is for a defect that the Workflow runner did not catch.

## Considered Options

- **Keep the charge at the reservation, and add a row for a crash.** Rejected by **Fix the class, not the instance**: each new outcome needs a new row, and the read model already subtracted the reservations with no Run to show the number of Runs.
- **Read the Run ledger once at the start and at the change of the UTC day, then count in memory.** Rejected: a declined launch has a Run row, so the count in memory needs a refund again, and a Start over that deletes Runs leaves the two counts different until a restart.
- **Charge when the Harness emits its first event.** Rejected: the Scheduler does not see Harness events, and the Run ledger already records the launch that was declined.
- **Leave out each Run with the status `declined`.** Rejected: the status has two causes, and a Run whose pull request was refused used the Harness. Text in an issue can cause that refusal, so those Runs would be free.
- **A status of its own for the declined launch.** Not taken here: it changes the Run status that the app and the contracts share. The usage of zero is a fact that the Run already can hold.
- **Fail the job to the Scheduler when no Claim is held.** That was the behaviour. Rejected by **Report a normal failure as data**: the person sees an item that stays queued and no reason.

## Consequences

- The budget survives a daemon restart.
- A hand-off chain counts each of its Runs. Before, one reservation was one unit for the full chain. The budget stops a new job, not the next Run of a chain that already started, so a chain that starts with one unit left can end above the budget by its length less one.
- A job that completes or retries with no Run costs nothing. Examples are a lineage that parks at its hop cap, and a preparation that Git refuses.
- Start over deletes an item's Runs, so those Runs stop counting for the day.
- When the Run ledger cannot count, the Scheduler keeps its last count and logs a warning.
- A Run is written to the Run ledger before the Scheduler hears that it started. A dispatch between the two counts that Run two times until the next dispatch. The count is then one too high, and never too low. An exact count needs the Workflow runner to accept the Run under the Scheduler's gate.
- A job that fails while it holds no Claim counts in `cogwork_workflow_run_failures_without_claim_total`. It is a success in the Scheduler's job outcomes, because the job returned an outcome.
- The Scheduler reads the count once for each dispatch. The read uses the index on the start time of a Run, so its cost grows with the Runs of one day, not with the open items.
- A failure after a Run settled, such as a fan-out write that fails, also returns `waiting` with its reason. Before, it failed the job.
