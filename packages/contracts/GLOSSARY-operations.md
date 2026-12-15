# Contracts glossary: Operations

Part of the [contracts glossary](./GLOSSARY.md).

**Operation**:
One unit of agent work in a Workflow: each Run executes one Operation, with one Work item's context in and one typed **Operation result** out. An Operation has no kind — any registered Harness runs any Operation — and the one thing that varies is its **permission profile**. Triage, implement, and follow-up are the coding pipeline's Operations.
_Avoid_: Lifecycle stage (retired), stage, step, task type, Operation kind
_Note (2026-12-15)_: ADR [0063](../../docs/adr/0063-a-workflow-is-one-agent-and-a-chain-of-workflows-is-a-trigger.md) removes this term. A Workflow is one agent, and a Run does the work of one Workflow.

**Permission profile**:
What an Operation may do to files — `read-only`, the default, or `full` — and so the checkout the engine gives it: a scratch directory when no Workspace applies, the Workspace's own checkout for `read-only`, and a branch worktree for the item for `full`. A `full` Run in the person's own checkout cannot be expressed.
_Avoid_: Sandbox policy (the Tool, file, and network rules), Operation kind, checkout mode
_Note (2026-12-10)_: ADR [0052](../../docs/adr/0052-a-thread-has-one-permission-mode-and-each-harness-enforces-it.md) replaces this term. The target term is **Permission mode**: Supervised, Auto-accept edits, Auto, or Full access, one for each thread, which each Harness enforces with its own native settings. `read-only` and `full` go, and so do the `commands` rules and the `connections` grant of an Operation definition. Where a Run works becomes a separate choice. This entry describes the code on `main` and changes with the build.

**Operation definition**:
An Operation's contract, as its Workflow document states it: its Operating Instructions, permission profile, `commands`, `connections`, required needs, **questions**, **agent inputs** and their hints, and whether it answers once or for each finding (**fan-out**). The person — or an agent they work with — authors it. A required need names a concrete identity — an MCP server, a Skill, a Connection — and requiring never narrows what else a Run receives. The engine adds the needs the Operation's Triggers, actions, and resource references imply; the author never writes those.
`commands` holds the Operation's `allow` and `deny` command-glob rules, which the engine adds to the permission profile's preset; `deny` wins over `allow`. `connections` lists the systems whose Connection a Run may act through — today only `github`. Each entry is a grant: a `github` grant gives the Run the Workspace's GitHub Connection token as `GH_TOKEN` and allows the hosts that `gh` needs. Both resolve into the engine's [Run access](../engine/GLOSSARY-sandbox.md). The token is the person's own identity and cannot be narrowed, so the `deny` rules are guardrails, not a boundary (engine ADR 0019).
A required need that cannot be satisfied — including a required Connection or MCP server that is not ready — is a Run Plan rejection, uniform across kinds. Rejection is recorded with its reason, but it is a fact about the machine's readiness, never a failed attempt: it does not move the item toward exhaustion, and it never parks the item waiting for a human. The item waits in view with the reason and is admitted when the need is ready. A failed attempt is work an agent was given and could not do.
_Avoid_: Playbook, run plan, operation settings, Operation kind

**Operation settings**:
The person's default Harness, model, and model options for every Operation, held at the Scopes the **Scope** table allows. They fill whatever an Operation's model choice in its document leaves empty and never outrank it: a default must never outrank a value that names the work. No setting names a user-authored Workflow, because its document already holds what the Workflow and Operation levels held; its permission profile, required needs, and on / off have no override. A Plugin only offers, and can never mark itself required for an Operation it does not own.
_Avoid_: Playbook, operation definition, run plan, target (say default / Workflow / Operation)
_Note (2026-12-15)_: ADR [0062](../../docs/adr/0062-a-setting-has-one-definition-and-a-file-for-each-scope-holds-its-values.md) changes the target: an Operation setting that stays has a **Setting definition**, and its value is in a **Settings file**, not in the Control store. The Workflows spec decides which Operation settings stay. This entry describes the code on `main` and changes with the build.

**Question**:
What an Operation's author asks the agent to decide, with a closed set of **choices**; the agent's pick is its **answer**, and Transitions route on answers. The engine adds what an author never writes: the `stuck` flag, and — when an action takes its Workspace from the agent — the Workspace the element is about. Each Action entry's Workspace source decides this: an `item-else-agent` action takes the Workspace of an issue or pull request item from the item, and takes it from the agent only when the item has no Workspace; an `agent` action always takes it from the agent.
_Avoid_: Outcome (overloaded — say answer, or Operation result for the whole value), route condition, enum, disposition
_Note (2026-12-10)_: ADR [0053](../../docs/adr/0053-the-end-of-a-turn-is-not-the-end-of-the-work.md) adds a different term, **agent question**: an agent asks the person during a turn. It has the opposite direction of this term. This entry describes the code on `main` and changes with the build.
_Note (2026-12-14)_: ADR [0057](../../docs/adr/0057-an-agent-uses-a-general-tool-first-and-output-actions-go.md) removes this term. The instructions of the Workflow tell the agent what to decide, and a value that the Workflow needs is a field of the result of the Run. [#1528](https://github.com/audio-dog/cogwork/issues/1528) decides if a Workflow has steps that depend on such a value. This entry describes the code on `main` and changes with the build.

**Agent input**:
A field the agent fills in its result for an output action to use — `issue_title`, `pr_body`, `review_comments`. It is a required string, or a list of one engine-defined shape (a review line comment). It is empty when no matched Transition uses it, and refused at decode when a matched Transition needs it and it is empty. Its **hint** is the author's guidance for it, one per field, so two actions that share a field share one value and one hint.
_Avoid_: Output field, template variable, parameter (the author sets that)
_Note (2026-12-14)_: ADR [0057](../../docs/adr/0057-an-agent-uses-a-general-tool-first-and-output-actions-go.md) removes this term with the Output actions. The agent writes the text itself when it does the write. This entry describes the code on `main` and changes with the build.

**Fan-out**:
An Operation that answers _for each_ finding instead of _once_. Its result is a list of **elements**, up to an engine cap, each with its own summary, answers, and agent inputs; each element becomes a child Work item that the engine routes by itself, and an empty list means there is nothing to do. The engine does the split; the author writes only the cardinality.
_Avoid_: Split, map, batch, loop
_Note (2026-12-15)_: ADR [0063](../../docs/adr/0063-a-workflow-is-one-agent-and-a-chain-of-workflows-is-a-trigger.md) removes this term. The agent makes each item itself.

**Transition**:
What follows one combination of an Operation's answers: the **output actions** to perform and at most one **hand-off**. A Transition is identified by the answers it matches, and the engine owns the routing. Every combination must reach a Transition that does something — _Stop_ is how an author says "nothing" — or the document cannot be published; when several Transitions match, their actions join, and together they may name only one hand-off. A failed Run follows the engine's own failure path — retry, then exhaustion, then a park — on which an author cannot route yet.
_Avoid_: Route (the prototype's word), edge, branch, workflow step, condition (a Trigger entry kind), Operation
_Note (2026-12-14)_: ADR [0057](../../docs/adr/0057-an-agent-uses-a-general-tool-first-and-output-actions-go.md) removes the Output actions of a Transition. [#1528](https://github.com/audio-dog/cogwork/issues/1528) decides if the Transition and the Hand-off stay. This entry describes the code on `main` and changes with the build.
_Note (2026-12-15)_: ADR [0063](../../docs/adr/0063-a-workflow-is-one-agent-and-a-chain-of-workflows-is-a-trigger.md) removes this term, with the **Hand-off**. A chain of Workflows is the Trigger "a Run of a Workflow ended", with a match on fields of the result.

**Hand-off**:
A Transition passing its Work item to another Operation of the same Workflow. A Transition has at most one, because a Work item holds one Claim; the next Operation reads the item again at its own admission and also receives the previous Operation's result. An Operation never hands off to itself, and every hand-off is a **hop**.
_Avoid_: Route, next step, _hand off to a person_ (the older sense — say **park**), Trigger (the other way to start an Operation, through an artifact)
_Note (2026-12-15)_: ADR [0063](../../docs/adr/0063-a-workflow-is-one-agent-and-a-chain-of-workflows-is-a-trigger.md) removes this term. See **Transition**.

**Output action**:
One write a Workflow makes on a shared system — create an issue, open a pull request, post a review, reply in Slack, add a label — named on a Transition by its action entry and parameter values. The engine performs every output action. An agent with a `github` grant may also write to GitHub with `gh`, only to move its pull request forward. That write is not an output action (engine ADR 0019). A write that an engine-owned Tool makes during a Run, such as the pull request that the agent publishes in a stacked Workflow, is not an output action either (ADR 0044). Each acts through the person's **Connection** for its app, so a Workflow acts as the person, within what the person published.
_Avoid_: Tool (an agent calls that during a Run), side effect, step
_Note (2026-12-14)_: ADR [0057](../../docs/adr/0057-an-agent-uses-a-general-tool-first-and-output-actions-go.md) removes this term. The agent does each write during the Run: with `gh`, with the MCP server of the vendor, or with a Cogwork Tool when only Cogwork can do or know the thing. This entry describes the code on `main` and changes with the build.

**Action plan**:
The frozen, typed list of writes that one element's matched Transitions produce, recorded before the first write: each step's action entry, parameters, agent inputs, target, and write key. The engine runs it in a fixed order — approval, then writes in document order, then _Notify me_, then the hand-off or _Stop_ — and a write key makes a repeated step do nothing. A failed write never runs the agent again: a retryable one is tried again later, and a permanent one parks the item with `write-failed`, whose handback runs the rest of the plan.
_Avoid_: Run Plan (the resolved input of one Run), outbox, script, batch
_Note (2026-12-14)_: ADR [0057](../../docs/adr/0057-an-agent-uses-a-general-tool-first-and-output-actions-go.md) removes this term, with its write keys and its markers. A Cogwork Tool that writes sets a state and reads the authority first. This entry describes the code on `main` and changes with the build.

**Operating instructions**:
Reusable guidance an agent must follow when performing an operation, resolved separately from the work-specific facts supplied for one run. For a Workflow Operation they are the **Operating-instructions package** it names, if any, and its inline instruction, with the engine's short framing and the Operation's questions and hints in the same layer — last and highest, above every Rule.
_Avoid_: Skill, playbook skill, prompt, work context
_Note (2026-12-15)_: ADR [0064](../../docs/adr/0064-a-workflow-is-one-text-document-and-it-starts-a-run-or-sends-a-message.md) changes the target. The instructions are the body of the Workflow document, and the Operating-instructions package goes. A long procedure that Cogwork ships is a Skill. This entry describes the code on `main` and changes with the build.

**Work context**:
The work-specific facts supplied to a run, in one frozen shape for each item kind: an issue's body and comments; a pull request's description, review comments, checks with a log excerpt for each failed GitHub Actions job, and changed files, but never its diff; a Granola transcript; a Slack message or conversation with its thread; a schedule tick's fire times. It also records which Trigger fired and when, and the artifacts this item's lineage already created. After a hand-off, the next Operation gets the item read again plus the previous Operation's result. No source has options: one shape per kind.
**The engine supplies them; the agent never fetches its own brief.** The work item's prose — and, for follow-up, its pull request's description and review comments — is read once, at admission, and frozen into the Run Plan, so a Run starts with its brief and a tracker MCP server is at most optional context. A steer posted mid-Run reaches the next round, not this one. See ADR 0030.
_Avoid_: Operating instructions, prompt template, workflow settings
_Note (2026-12-15)_: ADR [0064](../../docs/adr/0064-a-workflow-is-one-text-document-and-it-starts-a-run-or-sends-a-message.md) and ADR [0066](../../docs/adr/0066-an-agent-of-a-run-marks-its-comments-and-the-work-context-marks-the-access-of-an-author.md) change the target. The Work context is the first message of the thread of a Run. It also lists the earlier Runs for the item, and it marks the text of an author without write access. This entry describes the code on `main` and changes with the build.

The relationship is:

```text
Workflow                         (id and on / off live outside the document)
└── Workflow document            (working copy → published revision)
    ├── Workspace selection
    ├── Triggers
    │   └── Trigger entry + parameters → start Operation
    └── Operations
        └── Operation
            ├── Operation Definition
            │   ├── Operating Instructions
            │   ├── permission profile
            │   ├── commands, connections
            │   ├── required needs
            │   └── questions, agent inputs, cardinality
            ├── model choice     (empty parts filled by Operation Settings)
            └── Transitions      (the answers each matches)
                ├── output actions
                └── hand-off     (at most one)

Trigger event → Work item → selected Operation + Work Context
    → Run Plan
      ├── Harness Adapter
      ├── Instructions        (Operating Instructions + resolved Rules)
      ├── Tools
      ├── Skills
      ├── MCP
      ├── Subagents
      ├── Hooks
      ├── Middleware
      ├── Sandbox (Workspace, Policy)
      ├── Structured Output
      ├── Persistence
      ├── Connections
      └── Provenance
    → Run
    → Operation result → Action plan → output actions
```

**Priority**:
One of `urgent`, `high`, `medium`, `low` — a four-level scale (`priorityRank`, highest first) that orders work _within_ an operation and nowhere else. Operation is always the primary sort key, so a low-priority follow-up still runs before an urgent implementation; priority only breaks ties between items selected for the same operation, and stable tracker order breaks ties between items of the same priority. Every observed item carries a resolved priority. Each adapter reads its own tracker's field and maps it onto this scale (`resolvePriority`, case-insensitive); anything absent, blank, or unrecognized becomes the `defaultPriority`, `medium`. Priority orders work — it never gates eligibility — so a value we can't read must never drop an item; it just lands in the middle.
For GitHub, `issueTracker.priority.field` is the stable numeric ID of an organization single-select issue field. Clients fetch the compatible catalog through the workspace's bound Connection and store a selection; they never ask a person to type GitHub coordinates. The adapter reads that ID from the issue-field values included with each listed issue. For Linear, priority is native and needs no configuration.
_Avoid_: Operation priority (that's the fixed operation order), severity, weight, rank (alone — `priorityRank` is the ordering, priority is the value)

**Blocked / blocker / blocking**:
An item is _blocked_ when its issue tracker reports one or more open **blockers** — upstream items whose work it builds on — and it is _blocking_ the items downstream of it. Blocking is one kind of **Relation**: GitHub issue dependencies and Linear blocking relations, read per adapter. A **Trigger filter** decides when a blocked item can start. _Issue is not blocked_ holds it out of the implementation operation until its blockers close. _Blockers have open pull requests_ lets it start sooner, **stacked on** the open pull requests of its blockers (ADR 0044). With each filter the item becomes eligible on its own — no human acts. Neither eligible, claimed, nor needs-human.
_Avoid_: Depends-on (the inverse framing); needs-info / ready-for-human (those are needs-human — a person clears them); stuck / exhausted / stalled (failure outcomes, not dependencies).

**Relation**:
The issue tracker's own link between two Work items: blocking, related, duplicate, or sub-issue. The tracker is the authority. An agent reads, adds, and removes relations with a Tool, and the Workflow's instructions, not Cogwork, say which relations it may write and to which items, also items in another repository. Only blocking changes when an item can start; the other kinds are context for the agent and the person (ADR 0047).
_Avoid_: Link, dependency (that is only blocking), parent / child (fan-out lineage)
_Note (2026-12-14)_: ADR [0057](../../docs/adr/0057-an-agent-uses-a-general-tool-first-and-output-actions-go.md) changes the mechanism: a Skill gives the procedure, and the agent writes a relation with `gh` on GitHub and with the Linear MCP server on Linear. No Cogwork Tool writes a relation.
