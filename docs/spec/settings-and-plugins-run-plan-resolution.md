### Run Plan resolution ([#130](https://github.com/taylorfsteele/cogwork/issues/130))

**Two paths into a Run Plan: on / off is the entry gate, and a binding is a designation.** Every
contribution that is on flows into every Run Plan for its workspace; a binding only says which
contribution serves an Operation Definition's declared need. **No mechanism narrows contributions
per Operation** — lazy tool discovery is the answer to context cost, not narrowing. **Every
declared need is required**; there is no optional need. **A need is a named slot carrying a kind**:
an Operation Definition never names a concrete `<authority>/<kind>/<localName>` — Operation
Settings bind one to the slot. Five kinds are bindable as needs: MCP server, Skill, Subagent,
Hook, Connection. `unsatisfiable` has three reasons: unbound, bound but not available,
bound but not ready.

**Refusal and rejection are two shapes.** A refusal constrains a value, names its source, and the
Run proceeds. A rejection ends the Run before dispatch and carries **every** cause the resolution
evaluated — never just the first. A rejection writes no attempt record, never hands off, and never
parks the item; it is not a prepare failure. **A rejection leaves nothing durable, by design.**
Its causes and trace live on the availability read model — per (workspace, Operation), riding the
published picture, current rather than historical, superseded rather than accumulated. No
diagnostic survives a restart: a cold daemon recomputes the load-time conflict classes on its first
tick, and reports readiness as unknown-means-available. Preflight also checks the three Runtime
host facts nothing declares: the bound checkout path exists, the selected Harness is installed, and
its credential resolves. **MCP server readiness is evaluated for every projected server** — only a
required server's failure is `unsatisfiable`; an optional server that is not ready is a member
recorded with its reason. A permission profile the Harness cannot honour is a refusal with a named
source, never a silent downgrade; each runner declares statically which profiles its boundary can
enforce.

**Projection is runner-declared, at registration.** A runner never drops a member at render time;
the engine decides the consequence (required → unsatisfiable; optional → recorded
projected-nowhere with its reason). **Projected names are always qualified**, derived from identity
alone — injective across the Plan, carrying the Authority a person can read, recorded in
Provenance. The qualified name applies to the server name the engine hands the Harness, not only to
tool names. Constraint to carry: Codex caps model-visible tool names at **128 bytes** and truncates
past it — always-qualifying spends that budget, so the scheme must fit inside it.

**Work Context splits.** The Plan embeds the facts the Engine gated on — the reconcile snapshot's
roles, assignees, blockers, claim, priority, PR summary, stamped with snapshot generation and
observed-at — and references the prose, which stays a live read via tools. **Messages is a Run
Plan member**: the resolved user turn, named after TanStack AI, sibling of the instruction layers.
**Provenance** is the one member never projected: a flat list of separately-named records — the
resolution trace, the provenance stamps (declared version or content revision, per source;
engine-authored members take content revisions, never the app build), the projected names, the
projection dispositions, the observation identity.

**Availability gates in `classify`**, as an input, exactly like the assignee allowlist — `classify`
stays pure. The readiness conclusion is produced at resolution, held in memory, disposable: unknown
means available; a running server's open session is the signal; a failure expires on the Cooldown
window and a settings edit invalidates it at once. The executor's prologue is **re-check → claim →
worktree → dispatch**, and a fresh candidate that cannot run **declines** before the claim, so no
tracker-visible claim is taken for a Run that never existed. On resume, the availability check runs
in Claim recovery before Admit — ordered **ahead of the crash-cap branch**, so the crash-loop
hand-off is unreachable for an unsatisfiable need by construction; a rejected resume reuses
recovery's existing stale path: note the cause, release the claim, no attempt record.

**A Run Plan is frozen at acceptance.** Resolution happens once, in the executor, immediately
before dispatch; a settings edit, Plugin update, landed commit, uninstall, or deregister changes
nothing about a dispatched Run — the destructive acts **decline future picks and never reach into a
Run in flight**, which finishes and writes its outcome exactly as it would have. There is no queued
Run. Replay means re-read — reconstruction for a human, never
re-dispatch. One Plan per Run, keyed by `RunId`; no minted `RunPlanId`.
