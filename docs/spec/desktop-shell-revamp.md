# Spec: desktop shell revamp — item tab, Attention, Activity, Settings, degraded engine states

> Published as [taylorfsteele/cogwork#53](https://github.com/taylorfsteele/cogwork/issues/53) (`ready-for-agent`). The issue is the live copy; this file is a repo snapshot.

> **The direction changed (2026-12-09).** ADR [0048](../adr/0048-the-chat-is-the-main-interface-and-the-engine-gives-the-agent-tools.md)
> makes the chat the main interface of the desktop app. This spec describes the shell that is built
> on `main`. Do not use it as the direction for new design.
> [Prototype: the app layout with chat as the home screen](https://github.com/audio-dog/cogwork/issues/1535)
> decides the new layout, and where the Feed and the Attention tab go.

Spec produced from the wayfinder map #7 (**Wayfinder: desktop shell layout revamp — prototype to production**). All design tickets on the map are resolved; this spec collects every decision from the map, its child tickets, and the prototype branches into one buildable document.

- [Problem Statement](./desktop-shell-revamp-problem-statement.md)
- [Solution](./desktop-shell-revamp-solution.md)
- [User Stories](./desktop-shell-revamp-user-stories.md)
- [Implementation Decisions](./desktop-shell-revamp-implementation-decisions.md)
  - [Build order / dependencies](./desktop-shell-revamp-build-order-dependencies.md)
  - [1. Launch-default flip](./desktop-shell-revamp-launch-default-flip.md)
  - [2. Degraded engine gate](./desktop-shell-revamp-degraded-engine-gate.md)
  - [3. Side panel: per-item tabs](./desktop-shell-revamp-side-panel-per-item-tabs.md)
  - [4. Item tab](./desktop-shell-revamp-item-tab.md)
  - [5. Attention tab](./desktop-shell-revamp-attention-tab.md)
  - [6. Activity tab](./desktop-shell-revamp-activity-tab.md)
  - [7. Settings](./desktop-shell-revamp-settings.md)
  - [8. UI primitives](./desktop-shell-revamp-ui-primitives.md)
  - [9. Empty states](./desktop-shell-revamp-empty-states.md)
- [Testing Decisions](./desktop-shell-revamp-testing-decisions.md)
- [Out of Scope](./desktop-shell-revamp-out-of-scope.md)
- [Further Notes](./desktop-shell-revamp-further-notes.md)

Proves: PD-12
