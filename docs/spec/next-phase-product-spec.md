## Product spec

### Phase 1 — Mission control

The maintainer's daily driver over the AFK daemon. Ambient confidence that everything is moving,
plus the ability to act in place on the few decisions that land on a human.
([#160](https://github.com/taylorfsteele/cogwork/issues/160) spec,
[#167](https://github.com/taylorfsteele/cogwork/issues/167) prototype)

**Shell layout** (settled by the [prototype](https://github.com/taylorfsteele/clanker-forge/blob/dc38a35306d750b75fd4345cca95769885ae40c4/prototypes/mission-control-v1.html)):
a Slack/Codex-style three-band desktop window.

- **Left nav rail** — views (Feed / Board / Inbox / Lanes) and a per-workspace filter.
- **Center: the Feed (home)** — activity-first. Running agents are the hero, as live cards with a
  "watch this agent" affordance; then Queued; then Recently done. (The lifecycle **Board** — kanban
  across `Needs triage → Ready for agent → Working → In review → Needs you → Blocked` — was
  explored as the home in #160 and demoted to a view by the prototype.)
- **Right rail (collapsible)** — the single contextual surface. Defaults to **Attention**: triage
  self-halts with the agent's question inline, and PRs waiting at the merge gate. Clicking an item
  swaps the rail to that item's detail: live-run drill-in, triage approval, or PR gate. **Lanes** is
  the rail-collapsed wide multi-repo overview. `blocked` is badge-only.

**The live run drill-in** is the "watch the agents work" promise: streamed text, reasoning, tool
calls with args and results, file diffs, per-run status and usage. It requires the widened harness
event (see architecture).

**PR state** rides on each item — checks, review status, mergeable/base-diverged, wait time — read
from the source-control provider. Actual diff review and merge stay on GitHub, deep-linked; the PR
read model is shaped richly enough to host an in-app review panel later.

**Actions.** The daemon grows exactly three mutating RPCs (it has zero today):

1. **Cancel-and-park** — stop an in-flight run and park the item `ready-for-human` so the scheduler
   doesn't restart it.
2. **Reclassify / respond** — set an item's triage role and/or post a comment (drives the existing
   `setRoles` / `note` adapter methods). This powers answering self-halts and overriding decisions
   *in place* — the single biggest driver of daily pull.
3. **Pause / resume scheduling** — global; drain semantics minus process exit. Surfaced next to the
   scheduler gauges (in-flight/limit, daily budget, per-workspace load — all already in
   `DaemonStatus`).

**Deferred from v1:** in-app kick-off (issues stay minted by the authoring skills), in-app PR
review/merge, live numeric dial editing (waits for settings-as-data), nudge/steer (interactive
phase).

### Phase 2 — First-party runtime

cogwork owns the model loop: a TanStack AI runner registered behind the existing
`HarnessRunner` seam, beside the CLI harnesses (cursor-acp), not replacing them. (engine ADR 0006;
capability audit [#164](https://github.com/taylorfsteele/cogwork/issues/164))

**Bring-your-own-provider.** API keys for every provider, plus OpenRouter OAuth (the only
third-party OAuth a provider sanctions). ChatGPT-subscription login works but is
unauthorized-in-writing — a flagged fast-follow, not v1. Anthropic prohibits and enforces against
subscription-OAuth reuse. The model picker reads the models.dev `api.json` catalog.
([#163](https://github.com/taylorfsteele/cogwork/issues/163))

**The AFK keystone: no live ask.** The full allow/ask/deny policy vocabulary is authored now, but
while AFK, `ask` compiles to `deny`. A denied tool call is a tool result the model adapts to — it
never parks the item and adds no approval RPC. All approval UX and the interrupts machinery wait
for the interactive phase. ([#166](https://github.com/taylorfsteele/cogwork/issues/166))

**Dogfood cutover is the phase-2 exit:** cogwork's own triage/implement/follow-up stages run
on the first-party runner by default, with cursor-acp still registered.

### Phase 3 — Proactive layer

One new job: turn real-world context into a **proposed action**. In phase 3 there is exactly one
kind — **mint a work item** — and the existing pipeline carries it the rest of the way.
([#168](https://github.com/taylorfsteele/cogwork/issues/168))

- **First context source: Granola meeting transcripts.** Slack and calendar come later.
- **Extraction is agentic**, through the owned runtime (never a harness): separate actionable items
  from chatter, attribute each to a recognized `workspace`. It never mints into a project it
  doesn't recognize — unknown work surfaces as a question.
- **Mint gate: hybrid by confidence, tuned approval-first.** High-confidence → auto-mint into
  `needs-triage`; medium → go/no-go; unrecognized → question; chatter → withheld. Start with the
  auto-mint bar very high and loosen as extraction earns trust. The go/no-go governs *admission of
  new work*, not a running agent, so the autonomous-with-override principle holds.
- **Dedup is engine-driven**: a per-source watermark plus minted-keys gate the expensive model call.
  No agent is ever asked whether a meeting was already handled.
- **Surfacing** (direction only; UI goes through a prototype like #167): one surface holding
  go/no-gos, questions, and auto-mint awareness, grouped by meeting. Requires a
  pending-proposed-actions read model and one approve/dismiss RPC — the phase-3 addition beyond
  phase 1's three commands.

### Explicitly later (in scope for the product, out of scope for this effort)

- **Interactive sessions** — chat surface, steer/queue, mid-run approvals. Contracts are shaped for
  it throughout; the machinery and UX come after phases 1–2.
- **Phase 4+ non-coding workflows** — new proposed-action kinds (Slack reply, meeting prep, drafts),
  their actuators, and the owned coordination store they require.
- **Knowledge layer** ("what it knows about you") — opencode's System Context is the reference
  shape; phase-3 meeting ingestion is its seed.
- **Settings-as-data migration**, in-app PR review panel, casual-user onboarding, hosted/multi-user,
  selling a first-party AI provider.
