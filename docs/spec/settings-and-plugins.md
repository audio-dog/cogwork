# Settings, Plugins, and the Run Plan

The product and architecture spec for cogwork's unified local-first system for settings, Plugins,
Connections, and contributions, settled on wayfinder map
[#124](https://github.com/taylorfsteele/cogwork/issues/124) between 2026-08-24 and 2026-08-26. It resolves profile, runtime-host, repository, private-workspace,
Workflow, and Operation inputs into an engine-validated **Run Plan** for every Run; powers the
**Plugins**, **Customize**, **Connections**, and **Workspaces** surfaces; and defines storage,
migrations, and the cutover from today's drift-prone sources.

Every decision here was settled on the map; each section links the ticket or ADR that holds the
full reasoning. **This document is the index and the handoff — the tickets and ADRs are the
depth.** Where a ticket's resolution was later amended, this document states the current form and
the [supersession chain](./settings-and-plugins-further-notes.md#supersession-chain) says which act amended it.

- [Problem Statement](./settings-and-plugins-problem-statement.md)
- [Solution](./settings-and-plugins-solution.md)
- [User Stories](./settings-and-plugins-user-stories.md)
- [Implementation Decisions](./settings-and-plugins-implementation-decisions.md)
  - [The execution vocabulary](./settings-and-plugins-the-execution-vocabulary.md)
  - [Two lists, no umbrella](./settings-and-plugins-two-lists-no-umbrella.md)
  - [Two settings families, four Scopes](./settings-and-plugins-two-settings-families-four-scopes.md)
  - [Authoring trees and presence-as-enablement](./settings-and-plugins-authoring-trees-and-presence-as-enablement.md)
  - [Plugins: first-party, two acts](./settings-and-plugins-plugins-first-party-two-acts.md)
  - [Connections](./settings-and-plugins-connections.md)
  - [Run Plan resolution](./settings-and-plugins-run-plan-resolution.md)
  - [The Control store](./settings-and-plugins-the-control-store.md)
  - [The management contract](./settings-and-plugins-the-management-contract.md)
  - [Surfaces](./settings-and-plugins-surfaces.md)
  - [The cutover](./settings-and-plugins-the-cutover.md)
- [Testing Decisions](./settings-and-plugins-testing-decisions.md)
- [Out of Scope](./settings-and-plugins-out-of-scope.md)
- [Further Notes](./settings-and-plugins-further-notes.md)
