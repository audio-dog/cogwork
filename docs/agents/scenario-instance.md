# The Scenario instance

Proves: SN-08

The rule "Never start the dev server" of the root [`AGENTS.md`](../../AGENTS.md) stays. A Scenario
instance is the exception: it is the built desktop app on its own Data folder, so it has its own lock and
its own daemon, and it cannot reach the app or the data of the person.

An agent starts the app in one of two ways:

- **A Scenario.** `pnpm scenarios` builds the desktop app and runs each Scenario on a new instance.
- **An open instance.** `pnpm scenarios:open` builds the desktop app, starts one instance with the debug
  port 9334, and keeps it open until it gets Ctrl+C or SIGTERM.

[`packages/scenarios/AGENTS.md`](../../packages/scenarios/AGENTS.md) tells how to write a Scenario and how to
look at an open instance.
