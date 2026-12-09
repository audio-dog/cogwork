## Out of Scope

- The **Lanes view** — cut from this effort and already deleted; revisit as a fresh effort only.
- A **chat-first home** / calm "What should we build" screen — the Feed keeps its mission-control layout. _Changed on 2026-12-09:_ the chat is now the main interface (ADR [0048](../adr/0048-the-chat-is-the-main-interface-and-the-engine-gives-the-agent-tools.md)). It stays outside this spec; [Prototype: the app layout with chat as the home screen](https://github.com/audio-dog/cogwork/issues/1535) owns it.
- A **global command palette (⌘K)** — settings search is in scope; global search is not.
- **Design-system work** — shadcn primitives are used as-is.
- **Keyboard navigation and shortcuts** across the shell (revisit after the shell and panel land).
- **Workspace management UI** (add/remove workspaces) — a future Settings section.
- **Notifications and badging** (dock badge, system notifications for attention items) — needs its own grilling.
- A **structured halt reason** / wait-time field (`haltedSinceMillis`) on the needs-human read model — engine change, only if the bare reason enum proves too thin. (The tracker ticket URL, by contrast, **is** in scope — the Attention quick-open needs it.)
- A **durable event archive** in the daemon — the Activity tab is session-only.
- **In-app PR review/approve/merge** — noted future add; v1 opens the code host.
- A **logs surface** for the Broken state — possible later idea.
- The **desktop preferences persistence seam** — in scope only as far as checking for a write path and wiring what exists; if absent, it becomes its own follow-up ticket rather than blocking Settings.
