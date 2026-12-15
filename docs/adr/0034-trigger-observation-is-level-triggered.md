# ADR 0034: Trigger observation is level-triggered

## Status

Accepted. Amended by ADR [0043](./0043-trigger-observation-holds-condition-state-and-writes-only-decisions.md),
which keeps this decision and replaces how admission and eligibility are built.

Amended by ADR [0059](./0059-a-work-item-that-matches-has-an-owner-and-a-reason-and-a-park-has-one-meaning.md)
(2026-12-15). A processed revision only stops a second Run on the same input. It no longer makes the
item quiet: the engine reads a condition again when its Run ends, and an item whose condition is still
true goes to the person. The mechanism below stays on `main` until the build ticket that replaces it
closes.

## Context

Trigger sources can repeat events, reconnect after downtime, and observe a changed subscription set. The engine must not start two Runs for one source revision. It must also recover without a second coordination system.

## Decision

Each source is a value that owns its catalog entries and observes the active subscriptions passed to it. `TriggerObservation` derives those subscriptions only from published, switched-on Workflows. It replaces a source fiber whenever that set changes.

An event carries a stable item key and source revision. Admission records the revision through `Coordination.observe`. Eligibility comes from the resulting Coordination gate. A repeated observation of a revision that a Workflow processed admits nothing for that Workflow. An unprocessed revision remains eligible after restart.

The observed source revision is per Work item, so edits during a Run combine into one next Run. The processed source revision is per Workflow, and the Trigger admission record holds it. Each admission row is pending or processed. Workflow W processed revision R of Work item I when a processed admission row exists for (I, R, W). That row is the only record of the fact. The Coordination gate, the redelivery check at admission, and the eligibility check each read the processed revision of their own Workflow. The progress of one Workflow never moves another, so the result does not depend on the order in which admissions of different Workflows settle.

A row becomes processed when a Run of its Workflow finished an Operation for the revision and the engine routed what follows (complete, hand-off, re-plan, fan-out, or park), or when the engine recorded a decision for the item: hop cap, Plan rejection, approval withdrawal, or a skip because the item no longer matches. A failed attempt that waits for a retry has not acted. When a row becomes processed, the Workflow's other pending rows for that revision are withdrawn, so at most one Run of a Workflow acts on one revision of a Work item.

The engine withdraws an admission without a decision when its Workflow is switched off, when the Workflow is not startable at execute, or when a newer admission supersedes it. A withdrawal deletes the pending row, and the next observation in which the Trigger matches makes a new pending row. A withdrawal never changes a processed row. When a Run of the Workflow already acted on the revision earlier in the same lineage, such as a hand-off step after a switch-off, the withdrawal processes the row instead.

Schedule items use `(Workflow, scheduled instant)` as their key. The clock emits only the latest missed instant after downtime. Local time is interpreted in the configured IANA zone, then stored as a UTC instant.

## Consequences

- Sources report facts. They do not own claims, retries, or Run state.
- The Control store remains the only coordination authority for engine-minted items.
- Switching a Workflow off removes its subscription and blocks later admission. A claimed Run finishes. The engine withdraws the Workflow's pending admissions.
- Switching a Workflow on admits each item that matches one of its **conditions** and that no Run of the Workflow acted on. Occurrences that happen while the Workflow is off stay skipped.
- Adding a source requires one source value and catalog entries, not another scheduler path.
