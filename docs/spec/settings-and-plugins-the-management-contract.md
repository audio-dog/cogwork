### The management contract (ADR [0016](../adr/0016-one-management-contract-for-the-app-and-the-cli.md) as amended, [#133](https://github.com/taylorfsteele/cogwork/issues/133))

**Twelve acts across six subjects, and the list is closed:**

| Subject                                   | Acts                                              |
| ----------------------------------------- | ------------------------------------------------- |
| A Plugin, keyed by `pluginId`             | install · uninstall                               |
| A Connection, keyed by system and account | establish · re-connect · remove                   |
| `(contribution identity, Scope)`          | set or clear a contribution's on / off            |
| `(Operation setting, level, Scope)`       | set or clear an Operation setting                 |
| A workspace                               | register · deregister · re-bind the checkout path |
| The daemon's runtime limits               | set a limit                                       |
| The Control store                         | restore the pre-migration copy                    |

Absent by decision: `pin` (struck permanently — no harness exposes version pinning to a person, and
there is no separately-installed bundle to decline updates to), minting a Scope identity (each is
minted elsewhere), and the four update acts (struck with the fetch machinery). `CancelRun`,
`Reclassify`, and `SetScheduling` are neighbours in the same RPC group, not members — they change
what the daemon is doing now, not what it is configured to be.

**The settings picture is one whole value on two carriers.** Everything the Control store owns
rides one new `DaemonEvent` member — **`ControlStoreChanged`** — published whole; the committed
Workspace input's scanned contributions and diagnostics ride `WorkspaceState.Registered`, recomputed on
the reconcile tick, because the Authoring tree is canonical and the store may never hold a competing
copy. The picture carries **rows, not effective values**: the ladder-rendering resolver is authored
once in the shared kernel and runs on each client. Named cost: two resolvers — the engine's (builds
the Run Plan, embeds the trace) and the kernel's (renders the ladder) — tested against the same
table.

**A write refuses what is enumerable from engine data in memory and accepts what depends on
disk**, reporting the latter as a diagnostic on the picture. ADR 0013's empty cells are
unrepresentable in the payload schema. **Deregister cascades** the workspace record, its Runtime
host binding, its overlay rows, and its private tree in one transaction — never Run history.
Re-bind writes the checkout path alone; identity survives a move. **There is no queued Run**, so a
settings edit invalidates nothing; the next tick resolves differently. **There is no restart
tier**: no act waits for a daemon restart — the workspace registry is a cell folded from events the
code already emits, and restore is an in-process pass that never pauses the scheduler. **Install is
provision-then-commit** — the filesystem effect first, then one store transaction, so a crash
leaves an unreferenced identity-keyed directory for the reclaimer rather than a record naming bytes
that do not exist. **Last write wins**, without
exception — every command returns the new picture and publishes the same value, so a stale panel
corrects within one event. **Every act has a CLI form**, grouped by subject; a database created the
obligation, since nobody hand-edits SQLite. Without a daemon the CLI opens the store read-only and
reports derived sections as _needs a daemon_ — never omitted, never guessed; auto-starting a daemon
is rejected. Connection remove carries the _dangling_ warning naming affected workspaces, in both
clients.
