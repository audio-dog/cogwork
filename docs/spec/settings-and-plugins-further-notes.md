## Further Notes

### Supersession chain

The Plugin-lifecycle decisions were made, then partially struck, in order:
[#125](https://github.com/taylorfsteele/cogwork/issues/125) (ADR 0014) →
[#135](https://github.com/taylorfsteele/cogwork/issues/135) (amendments into 0014) →
[#172](https://github.com/taylorfsteele/cogwork/issues/172) (ADR 0017) →
[#205](https://github.com/taylorfsteele/cogwork/issues/205) (amendments to 0014/0016/0017, plus
corrected lines in 0011 and 0018). **Where they conflict, #205 is current.** The invariants that survive the whole chain: install is
machine-local and keyed by `pluginId` alone; a bundle names an env key and the engine holds the
value; the Engine ceiling's three hard postures; Connections are engine-owned with no Scope and a
one-to-one first-party pairing; removal cascades Connection → Plugin, never the reverse.

### Relation to `next-phase.md`

That spec (map [#159](https://github.com/taylorfsteele/cogwork/issues/159)) listed
"settings-as-data migration" under _Explicitly later_. This document is that item arriving. Its
three-role tracker seam is held exactly as written — ADR 0017 only fixes that a Plugin lands on the
contributions side of it. Its per-workspace policy override ("waits for settings-as-data") now has
its substrate: the permission profile is an Operation setting.

### Sequencing note for ticket authoring

This spec deliberately contains no roadmap — turning it into tickets is the next act. Three
ordering facts worth carrying into that act: the cutover's one ordered pair (personal rules reach
`~/.agents/rules/` before the hard-coded path is struck); ADR 0016's observation that
`SchedulerStats.perWorkspace` stays dishonest until the `*.workspace.ts` loader dies — the file
wins until the cutover lands, so the read model must read the file's value until then; and that
nothing mints a `WorkspaceId` today (the workspace's configured name is the id), so deregister's
cascade semantics are weaker than they read until minting lands — re-registering the same name
would resurrect old run rows and orphaned overlay rows. Minting orders before deregister.

### Decision log

The full reasoning per area, in resolution order on the map:

| Area                                                        | Ticket / ADR                                                                                                                                             |
| ----------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Workflow / Operation / Run vocabulary                       | [#128](https://github.com/taylorfsteele/cogwork/issues/128)                                                                                              |
| Storage research (prior art)                                | [#129](https://github.com/taylorfsteele/cogwork/issues/129) · `docs/research/desktop-settings-storage-updates.md`                                        |
| Harness Plugin-model research                               | [#136](https://github.com/taylorfsteele/cogwork/issues/136) · `docs/research/agent-capability-product-models.md`                                         |
| Contribution kinds and the Plugin contract                  | [#132](https://github.com/taylorfsteele/cogwork/issues/132) · ADR [0011](../adr/0011-contribution-kinds-are-flat-and-have-no-umbrella-noun.md)           |
| Scopes, precedence, conflicts                               | [#134](https://github.com/taylorfsteele/cogwork/issues/134) · ADR [0013](../adr/0013-two-settings-families-with-different-scope-sets.md)                 |
| Plugin lifecycle                                            | [#125](https://github.com/taylorfsteele/cogwork/issues/125) · ADR [0014](../adr/0014-plugin-install-is-machine-local-and-the-only-plugin-level-state.md) |
| Run Plan resolution                                         | [#130](https://github.com/taylorfsteele/cogwork/issues/130) (resolution comment is the record)                                                           |
| Plugin trust, permissions, secrets                          | [#135](https://github.com/taylorfsteele/cogwork/issues/135) (folded into ADR 0014)                                                                       |
| Control store and migrations                                | [#126](https://github.com/taylorfsteele/cogwork/issues/126) · ADR [0015](../adr/0015-one-control-store-with-engine-owned-migrations.md)                  |
| Connections                                                 | [#172](https://github.com/taylorfsteele/cogwork/issues/172) · ADR [0017](../adr/0017-connections-are-engine-owned-and-pair-with-one-plugin.md)           |
| App and CLI management contract                             | [#133](https://github.com/taylorfsteele/cogwork/issues/133) · ADR [0016](../adr/0016-one-management-contract-for-the-app-and-the-cli.md)                 |
| Migration from today's sources                              | [#127](https://github.com/taylorfsteele/cogwork/issues/127) · ADR [0018](../adr/0018-contribution-files-live-in-three-authoring-trees.md)                |
| The `local` Authority split                                 | [#204](https://github.com/taylorfsteele/cogwork/issues/204) · ADR 0011 amendment                                                                         |
| No Plugin-level on / off; fetch machinery struck            | [#205](https://github.com/taylorfsteele/cogwork/issues/205) · ADR 0014/0016/0017 amendments                                                              |
| Plugins & Customize UI                                      | [#131](https://github.com/taylorfsteele/cogwork/issues/131) · PR [#215](https://github.com/taylorfsteele/cogwork/pull/215)                               |
| `pin`                                                       | [#203](https://github.com/taylorfsteele/cogwork/issues/203) (closed unresolved; term deleted)                                                            |
| Surface and event names (Workspaces, `ControlStoreChanged`) | domain-modeling act 2026-08-26, recorded on [#133](https://github.com/taylorfsteele/cogwork/issues/133) and in ADR 0016                                  |
| Wayfinder map                                               | [#124](https://github.com/taylorfsteele/cogwork/issues/124)                                                                                              |
