### Plugins: first-party, two acts (ADR [0014](../adr/0014-plugin-install-is-machine-local-and-the-only-plugin-level-state.md) as amended, [#125](https://github.com/taylorfsteele/cogwork/issues/125), [#135](https://github.com/taylorfsteele/cogwork/issues/135), [#205](https://github.com/taylorfsteele/cogwork/issues/205))

**Every Plugin ships with cogwork.** Nothing is fetched; nothing third-party can be added. The
**Plugin catalog** is a first-party document on disk listing what ships. The Plugin acts are
**install** and **uninstall** — the whole lifecycle. The **install record** is the authority for
_installed_, in the Settings profile, keyed by `pluginId` alone; an install is machine-local, and
no design may assume synchronization. Provision is atomic (write elsewhere, swap in), keyed by
resolved identity, so a half-written bundle is unrepresentable and an update never mutates a key a
running Run reads.

**There is no Plugin-level on / off** — a deliberate divergence from Codex, whose plugin is an
application needing a second word for _off_; cogwork follows Cursor's collection-of-files model,
where a file not on disk is already off. One rule covers the product: presence is enablement, in a
tree and in the provision root alike. **After install a Plugin's MCP server is on** — installing is
the trust act — and its file kinds are on disk and therefore active. The default follows the
Authority, not the kind: a `local:repo` MCP server still starts off. Where a Plugin's server cannot
run yet, that is **MCP server readiness**, not an on / off.

**Struck, not deferred** (recorded so it is not re-derived): the catalog fetch, the computed
digest, the `active`/`deprecated`/`deleted` status set, the staged-update ceremony
(stage/accept/decline), the install record's `revision` field, and the **Plugin source** field.
All served an installable world cogwork is not in; if third-party install ever arrives it gets a
fresh decision. An app update is the only thing that changes a Plugin's files, and it lands at
load: the next Run reads what is on disk, a Run in flight keeps what it was given (the frozen Run
Plan guarantees it). A contribution an app update drops has its setting deleted, exactly as
uninstall deletes it — no dead rows are retained for a rollback nobody performs. **Partial install
is per-contribution**: an unparseable manifest installs nothing (the manifest carries the
identity), while a malformed pointed-at file yields no contribution — it is simply not a member of
the union, any setting written for it is _dangling_, and Customize shows the row honestly: _this
Plugin ships this Hook; it failed to load; here is the file_. Uninstall removes the record now; the
bytes become the reclaimer's — **uninstall does not free disk immediately**.

Surviving trust decisions from #135, independent of where bytes come from: the **Engine ceiling**
requires a non-interactive turn and the resolved read/write posture. The user chooses among the
selected Harness's declared profiles; the Operation supplies only the default. Read only also
requires worktree confinement. ADR 0025 permits Full to rely on a runner's declared native trust
boundary. Finer enforcement may be coarse only with its actual fidelity recorded **and no client
presenting it as exact**.
**Nothing reaches a contributed Hook's or MCP server's `command`, and the asymmetry is
principled**: the hard-deny list guards a fallible model, not an adversarial one, and a bundle may
ship the very script its Hook invokes — so a `command` allowlist would be theater. Executable
extensions exist in this destination: ADR 0006's data-not-code line governs cogwork's own config,
not what an installed Plugin runs in a child process. **A bundle names an env key; the engine
supplies the value; a bare `${NAME}` with no reference behind it is inadmissible** — a
shell-sourced secret is unrepresentable rather than forbidden. Uninstall deletes every setting at every principal-owned
Scope; committed Workspace input values survive as _dangling_. `localName` is a stable contract —
a rename is a drop plus an add.
