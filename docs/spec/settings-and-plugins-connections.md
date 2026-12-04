### Connections (ADR [0017](../adr/0017-connections-are-engine-owned-and-pair-with-one-plugin.md), [#172](https://github.com/taylorfsteele/cogwork/issues/172))

**A Connection and a Plugin are two concepts**, cut by two cases neither set contains: a
Rules-only Plugin authenticates nothing, and GitHub is a Connection with no contributions. A
Connection is **engine-owned**: record in the Control store (id, system, account, status), secret
in the Credential store, keyed by **system and account** (`linear/acme`), one account per system
surfaced today. It has **no Scope** — reference is not scoping; a workspace references one by id
and a repository can never establish or override one. One grant serves every port on one account.
Establishment accepts any source the Credential store accepts — browser login where offered, API
key where not; an existing env-var token is a valid established Connection, so the cutover needs no
re-authentication.

**No issue tracker role is Plugin-supplied** — not sensor, not work-item identity, not
coordination store. Every external system the Engine reads is an Engine port over a Connection. A
Plugin may **require** a Connection by id from the Engine's known set and may never define one.
**One Connection is required by at most one first-party Plugin**, which is what makes "the Plugin
that requires Linear" derivable from the existing requirements field — no new field, no pairing
table. Two first-party Plugins requiring one Connection is knowable with the manifests in hand, so
it is a load-time diagnostic, never a Run Plan rejection. Reopen trigger, recorded: a second first-party requirer, or a marketplace, narrows the rule
without a data migration.

Lifecycle: **establishing a Connection installs the Plugin that requires it** (a one-time act, not
an invariant — "Linear as the tracker without the Linear tools" stays reachable). **Install is
never blocked on a Connection**; an abandoned login leaves the install standing and the row reading
*Connection needed*. **Removal cascades down the dependency arrow, never up**: removing a
Connection removes each Plugin requiring it and leaves bound workspaces *dangling* with a warning
naming them; uninstalling a Plugin leaves the Connection standing, with a notice, and never offers
to remove it. **Revocation is a state, not an act**: a grant revoked outside cogwork flips
**Connection readiness**, reconcile skips and reports, a requiring Run Plan rejects, and the card
reads *re-connect* — install records and settings untouched. Connection readiness is its own term:
an input to MCP server readiness for a contributed server, standing alone for an Engine port; no
`Readiness` umbrella exists. A provider key is not a Connection — it buys inference, not access to
the work.
