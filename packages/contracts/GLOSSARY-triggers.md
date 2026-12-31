# Contracts glossary: Triggers

Part of the [contracts glossary](./GLOSSARY.md).

**Trigger**:
A Workflow's start rule: one Trigger entry, its parameter values, its **Trigger filters**, and the Operation it starts. Every Trigger is level-triggered: it fires once for each new **source revision** of a Work item. The parameters and filters on one Trigger must all match; any one Trigger of a Workflow may start it. An issue Trigger matches open issues only: a closed or canceled issue never matches, with or without a filter.
_Avoid_: Event (that is a **Trigger event**), Hook (a contribution kind), webhook, follow-up trigger (the fixed pipeline's wake conditions)
_Note (2026-12-15)_: A Trigger names no Operation (ADR [0063](../../docs/adr/0063-a-workflow-is-one-agent-and-a-chain-of-workflows-is-a-trigger.md)). The work of a Run is done when the Work item no longer matches the Trigger that started the Run (ADR [0065](../../docs/adr/0065-a-run-ends-with-one-value-of-a-closed-set-and-one-limit-stops-a-loop.md)). This entry describes the code on `main` and changes with the build.

**Trigger filter**:
A catalog entry of kind _filter_ that narrows a Trigger to items it holds for (_Issue is not blocked_, _Blockers have open pull requests_). A filter belongs to one app and item kind, and a Trigger may name only filters of its own entry's app and item kind. The Trigger source decides it from a level fact it reads with the item (_no open blockers_), and Trigger observation makes a subscription ready only while the item passes all of its filters. Before a Run claims an item at its Trigger's start Operation, the source checks the item again: a closed, gone, or unlabelled item is skipped with the reason, with no attempt and no park; an item that only fails a filter waits until it passes.
_Avoid_: Condition (a Trigger entry kind), parameter (an author-set value, not a test of the item), guard

**Condition / occurrence**:
The two kinds of Trigger entry. A **condition** (_Issue has label_) fires for every item that matches, including items that already match at switch-on; its source revision is the moment it became true. An **occurrence** (_New comment from a person_) fires only for events after switch-on, and events while the Workflow is off are skipped, never replayed. An entry's name states its kind.
_Avoid_: State / event, _filter_ (that is a **Trigger filter**), _condition_ for what a Transition matches (say its answers)
_Note (2026-12-15)_: ADR [0059](../../docs/adr/0059-a-work-item-that-matches-has-an-owner-and-a-reason-and-a-park-has-one-meaning.md) makes the difference a rule. A condition is a state of the item that a Run must make false, and the engine reads it again when the Run ends: if it is still true, the item goes to the person. An occurrence stays on record until a Run acted on it or the engine refused it. On `main`, the engine does this for the conditions of a pull request only. This entry describes the code on `main` and changes with the build.

**Parameter**:
An author-set, typed value on a Trigger or an output action — a label, a channel, a schedule time, a review event — with fixed choices or a live list a Connection supplies. Only the author sets one; where the agent must choose, the author asks a **question** and routes on its answer.
_Avoid_: Option (that is a **model option**), _filter_ (that is a **Trigger filter**), setting, argument

**Trigger source**:
The observer of one source — the issue tracker, source control, Granola, Slack, or the clock — that reports what holds for its condition subscriptions and emits the occurrences of its occurrence subscriptions. It can also read one item now. It sees subscriptions (an entry, its parameter values, and its Workspaces), never Workflows, and writes nothing; the engine pairs what it reports with Triggers. The rate-limit budget each poll uses grows with what changed, not with how many items match. Receiving events instead of polling is a change inside one source, never a second model.
_Avoid_: Sensor (the self-correction layer's health watcher), connector, listener, webhook

**Source revision**:
The value from a source that moves only when its event happens again — a newest comment id, a head SHA, a Granola update time, a Slack `ts`, a scheduled instant. The observed source revision is per Work item, so edits during a Run combine into one next Run. The processed source revision is per Workflow: a Workflow's Trigger admission row for the revision is processed when the engine acted on it. An item is eligible for a Workflow when its observed revision is not that Workflow's processed revision and no claim is held. The engine owns revisions; no author writes one.
_Avoid_: Bare _revision_ (a Workflow has a **published revision**), version, watermark (a read position, not the authority)
_Note (2026-12-15)_: With ADR [0059](../../docs/adr/0059-a-work-item-that-matches-has-an-owner-and-a-reason-and-a-park-has-one-meaning.md), the processed source revision only stops a second Run on the same input. It no longer makes the item quiet: an item whose condition is still true after its Run goes to the person.
