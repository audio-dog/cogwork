### Two settings families, four Scopes (ADR [0013](../adr/0013-two-settings-families-with-different-scope-sets.md), [#134](https://github.com/taylorfsteele/cogwork/issues/134))

Four Scopes — **Settings profile** (principal), **Runtime host** (machine), **Workspace input**
(repo, committed), **Private workspace overlay** (principal-owned, per-workspace, uncommitted).
Cogwork mints every Scope identity (`Principal` constant; `HostId` at the store's first open;
`WorkspaceId` at register; the overlay key is the pair). Checkout path is a re-binding hint, never
identity.

Two families with different Scope sets, and the empty cells are empty by decision:

| Setting                                                                                              | Scopes that may hold it                                                             |
| ---------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| A contribution's on / off — **MCP server** (the only kind with one)                                  | Settings profile · Private workspace overlay                                        |
| An **Operation setting** (on / off, harness, model, effort, permission profile, bound contributions) | Settings profile · Private workspace overlay — plus Runtime host for `harness` only |

The Runtime host holds machine facts, not contributions. The Workspace input holds no Operation
settings (a cloned repo must not choose what you spend) and cannot enable an executing kind (it may
offer — shipping a file is shipping data — but never start a process on your machine). An Operation
setting is written as a **default**, for one **Workflow**, or for one **Operation**; the most
specific wins before Scope is consulted. A contribution's on / off has no levels; per-Operation
enablement is **binding**, an Operation setting. On and off are the only values — absence shadows
nothing.

**Resolution** is a triple _(scope set, operator, direction)_; operators are `override-scalar`,
`append-sources`, `union-values`, `constrain` (`merge-by-key` retired — composing the contribution
set across Scopes is a union with nothing to reconcile, and a single identity resolves whole).
Direction, low to high: Settings profile → Runtime host → Workspace input → Private workspace
overlay; no kind inverts it — trust rides in the scope set instead. **One Engine ceiling**: engine
policy constrains rather than overrides and names its source; an Operation Definition's lock on a
setting _is_ Engine policy, not a second mechanism.

**Four conflict classes**, assigned by when the failure is knowable: _inadmissible_ and _dangling_
(load-time diagnostics, value dropped, file named), _ambiguous_ (load-time error scoped to the
file; since #204 it narrows to a genuine duplicate — two install records under one `pluginId`),
_unsatisfiable_ (the only one that waits for a Run; a Run Plan rejection). The resolution trace is
embedded in every Run Plan, never recomputed.
