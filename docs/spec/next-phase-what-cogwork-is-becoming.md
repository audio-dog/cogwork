## What cogwork is becoming

**cogwork is a productivity assistant for a software engineer. Coding orchestration is its
first capability, not its definition.** ([#168](https://github.com/taylorfsteele/cogwork/issues/168))

The `triage → implement → follow-up → PR` pipeline that exists today is one **workflow**, keyed by a
work-item type, running over a shared runtime (scheduler, run ledger, event bus). Future non-coding
workflows — a Slack reply, meeting prep — are peers over that same runtime, not more stages in one
pipeline. The general loop underneath every workflow is **sense → classify → schedule → act →
record**; issue-tracker-plus-coding-harness is its first instance.

The north star (a capstone, not the exit criterion): a meeting mentions a bug, cogwork mints
the ticket, triages it, implements it, and opens the PR. cogwork builds cogwork.

Three phases get there:

1. **Mission control** — a desktop app over the existing AFK daemon: watch the fleet, act on the few
   decisions the pipeline can't self-resolve.
2. **First-party runtime** — cogwork owns the model loop (bring-your-own-provider) behind the
   existing `HarnessRunner` seam; external CLI harnesses remain pluggable.
3. **Proactive layer** — ingestion of real-world context (meetings first) that turns into proposed
   work items feeding the same pipeline.

**Audience for all three: the maintainer, dogfooding.** Casual non-coders come later.

### Standing constraints

- **Architect hosted-ready, build local-first.** No single-user or single-machine assumption in any
  seam that is expensive to reopen; build no hosting, auth systems, or tenancy.
  (technical-disposition *take the shape that survives the turn you can see coming*)
- **Autonomous-with-override, never approval-gated.** Agents run unattended end-to-end; triage
  *self-halts* with its reasoning when work isn't AFK-able; the one hard human gate is PR review +
  merge. New surfaces inform and offer override — they do not block agents behind approvals.
  (ADR 0007, technical-disposition *self-halt over gates*)
- **Utility model calls go through the owned provider layer, never a CLI harness.** Harnesses exist
  solely to run coding sessions. (engine ADR 0006, principle 9)
- **Session contracts are interactive-ready** even though everything in this phase is AFK-only.
  Interactive sessions (chat, steer/queue, mid-run approvals) are explicitly sequenced after phases
  1–2.
