## 1. The pipeline today: what a machine-filed ticket needs

### How work enters

The engine polls the bound repo's open issues — one page of 100, unpaginated
(`packages/engine/src/github/client.ts:589`) — and maps labels to triage roles 1:1
(`needs-triage`, `ready-for-agent`, `needs-info`, `ready-for-human`, `wontfix`;
`packages/engine/src/github/markers.ts:5-21`, `docs/agents/triage-labels.md:5-11`). Each open
issue becomes a `ListedItem` with roles, assignees, blockers, claim state, and priority
(`packages/engine/src/github/host.ts:124-135`). The default tracker poll cooldown is one minute
(`packages/engine/src/issue-tracker.ts:22`).

Classification picks the stage (`packages/engine/src/classify.ts:119-124`):

- `needs-triage` → **triage** stage → the `triage-agent` Operating Instructions
  (`packages/engine/src/playbook.ts:49-56`).
- `ready-for-agent` → **implement** stage → `implement-agent`
  (`packages/engine/src/playbook.ts:58-65`).
- A linked PR with failing checks / new human feedback → **follow-up**.

The drop and gate conditions (`packages/engine/src/classify.ts:144-159`):

- `wontfix` label, or the `cogwork:claimed` label without a readable claim → dropped.
- Assignee allowlist: when `issueTracker.assigneeAllowlist` is configured
  (`packages/contracts/src/workspace.ts:37`, threaded at
  `packages/engine/src/reconcile.ts:240`), an item is dropped unless one of its assignees is on
  the list (`packages/engine/src/classify.ts:136-137`). A machine filer must assign the item to
  an allowlisted account, or the workspace must run without an allowlist.
- `needs-info` / `ready-for-human` → surfaced to the human queue, never run.
- Open blockers gate the implement stage only (`packages/engine/src/classify.ts:152`) —
  `ready-for-agent` on a blocked ticket is fine; the engine sequences on the dependency itself.
- Three consecutive failures at a stage hand the item to a human
  (`maxAttemptsPerStage = 3`, `packages/engine/src/classify.ts:128,154`).

The scheduler then bounds everything: global and per-workspace concurrency plus a daily run
budget, all from the Control store (`packages/engine/src/scheduler.ts:43-55,112-118`).

### The minimum viable machine-filed ticket

An issue enters the autonomous pipeline with no human when it is:

1. **Open**, in the bound repo, within the first 100 open issues
   (`packages/engine/src/github/client.ts:589` — no pagination, so a flood literally hides work).
2. Labeled **`needs-triage`** (`packages/engine/src/classify.ts:123`).
3. **Not labeled** `cogwork:claimed`, `wontfix`, `needs-info`, or `ready-for-human`.
4. **Assigned** to an allowlisted account when an allowlist is configured; unassigned is fine
   otherwise (`packages/engine/src/classify.ts:136-137`).
5. **Priority**: comes from a selected organization single-select issue field. The GitHub issue
   listing includes its values, and the adapter matches the selected stable field ID; absent or
   unknown values become `medium`. This matches the organization-level `Priority` field
   colonylabs uses.

**Body shape: there is no machine-readable body contract.** Triage reads the body as a human
claim, verifies it against the codebase, and writes the Agent Brief itself
(`packages/engine/operating-instructions/triage-agent/INSTRUCTIONS.md:72,79-83`). The engine's
own coordination state lives in comments carrying `<!-- cogwork:… -->` markers, which GitHub
renders invisibly (`packages/engine/src/github/markers.ts:34-46`).

Two labeling strategies, and the safer one:

- **File at `needs-triage` (recommended).** The triage agent verifies the claim, checks for
  redundancy and prior rejection, resolves technical open questions from the disposition doc,
  and only promotes to `ready-for-agent` at high confidence
  (`triage-agent/INSTRUCTIONS.md:52,67-72,79`). A detector's job is evidence, not judgment —
  this matches "self-halt over gates" and costs one extra pipeline stage.
- **File straight at `ready-for-agent`.** Then the *detector* must write a complete Agent Brief:
  behavioral desired state, testable acceptance criteria, explicit out-of-scope, no file paths
  or line numbers (`packages/engine/operating-instructions/triage-agent/AGENT-BRIEF.md:9-37`).
  A deterministic detector cannot honestly rate "high confidence an AFK agent can build this
  unattended" for an arbitrary regression. Skip this until the loop has earned trust.

**The pipeline already anticipates machine-filed work.** The implement instructions distinguish
work-item origin and let it drive PR linking: `Closes #n` when merge should close the item,
`Refs #n` "when something downstream (e.g. a post-deploy verify step) is responsible for closing
it" (`packages/engine/operating-instructions/implement-agent/INSTRUCTIONS.md:40,122`). A
performance ticket closed only when the metric actually recovers is exactly the `Refs` case —
audiodog built that VERIFY step (§3).

An origin label (audiodog uses `origin:cloudwatch` / `origin:rum`;
`~/sites/audiodog/docs/agents/agent-dev-loop-spec.md:17,75`) is the cheap way to give triage,
dashboards, and dedup queries a handle on machine-filed tickets. Something like `origin:selfperf`
plus a marker line in the body carrying the fingerprint.
