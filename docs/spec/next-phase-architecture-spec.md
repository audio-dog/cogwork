## Architecture spec

### Contracts and transport ([#161](https://github.com/taylorfsteele/cogwork/issues/161))

- **Transport stays Effect RPC over a Unix socket with NDJSON.** Effect RPC makes the protocol one
  swappable layer; WebSocket/HTTP+SSE and TLS are a later layer swap with no contract change. The
  socket moves to `~/.cogwork` at `0600`.
- **CQS split.** `packages/contracts` RPCs divide into `DaemonQueries` (read) and `DaemonCommands`
  (state/behavior-changing); the auth seam guards commands more strictly.
- **Commands** are unary and return the updated classified work-item read model — the same shape the
  `ItemChanged` event carries, so client and stream stay consistent:

  | Command         | Payload                                | Typed errors                                                   |
  | --------------- | -------------------------------------- | -------------------------------------------------------------- |
  | `CancelRun`     | `{ runId, note? }`                     | `RunNotFound`, `RunAlreadyFinished`                            |
  | `Reclassify`    | `{ workspace, workItem, role, note? }` | `WorkItemNotFound`; tracker failures reuse `IssueTrackerError` |
  | `SetScheduling` | `{ desired: "paused" \| "running" }`   | none — idempotent                                              |

  Typed errors are `Schema.TaggedErrorClass` in contracts, unioned per RPC; unexpected exceptions
  stay defects (generic message out, detail logged).

- **Two subscription streams, one-per-client** (the client fans out its own views, buffers bounded):
  `WatchEvents` carries the new `DaemonEvent` union
  (`RunActivity | ItemChanged | RunChanged | SchedulerChanged`) and moves the board off polling;
  `WatchActivity(runId)` stays for the run drill-in (ledger replay, then live).
- **Auth placeholder:** one `RpcMiddleware` puts a `Principal` (fixed local owner today) into
  handler context; a token rides as a request header, transport-agnostic. No handler may assume
  "there is no caller." Read models already key by `WorkspaceId`, so per-user scope is a later
  handler filter, not a reshape.

### Desktop shell and UI client (ADR 0008, ADR 0009; [#162](https://github.com/taylorfsteele/cogwork/issues/162))

- **Electron**, built with electron-vite + electron-builder (updates via electron-updater / GitHub
  channels). No Tauri, no browser-tab-first (browsers can't open the Unix socket), no Rust in
  phase 1.
- **Desktop is the primary daemon host on a laptop.** The engine runs as a bundled Node child
  supervised by Electron (RunAsNode fuse stays off); the same engine entry serves headless
  `daemon` for CI/SSH; the CLI becomes a thin client plus headless launcher.
- **Cursor-shaped window behavior:** single instance, close-to-hide (engine keeps running), dock +
  tray with Quit stopping the engine.
- **UI stack:** React, TanStack Router (no Start — the daemon is the backend), **Effect AtomRpc +
  `@effect/atom-react`** for server state (stream RPCs as pull atoms; TanStack Query only as an
  escape hatch), zustand for local chrome, shadcn + Tailwind v4 in `packages/ui` (primitives/tokens
  only; features live in `apps/desktop`), TanStack Markdown + Highlight, electron-window-state +
  electron-log. The renderer never opens the socket — Effect RPC lives in main behind a typed
  main↔renderer IPC seam.

### Session model ([#165](https://github.com/taylorfsteele/cogwork/issues/165))

The owned runtime **formalizes existing structure** — the scheduler already serializes per
work-item, so no interactive coordinator is needed for AFK.

- **Session is first-class**: our `SessionId`, engine-minted at insert; `RunRecord.session` becomes
  a real FK. A Session has many **Runs** (a Run = one prompt's execution to terminal — opencode's
  "drain", a term we avoid because the scheduler already uses it). No other new vocabulary.
- **Sum type:** owned-transcript sessions for the first-party runner; opaque-handle sessions for CLI
  harnesses, which keep their own history (ADR 0006's deliberately unequal paths).
- **One truth:** the event-sourced run ledger stays authoritative; the transcript is a projection
  folded from a Session's events. `SessionStore` mirrors `@tanstack/ai-persistence`'s contract
  (`loadThread` = ledger fold); adopt `withPersistence` + its `interrupts` store only once the
  runner's loop exists (it's `chat()` middleware — unwireable before then; re-verify the version
  pin at build).
- **History delivery is in-process pull**: a `HarnessRequest` carries a `SessionId`, never a
  transcript. Context grows inside the loop, so compaction must live there — a frozen pushed
  transcript structurally can't. A `SessionId` is also the network-friendly thing that crosses any
  future wire.
- **Event contract widens whole, not curated:** the full AG-UI event serialized inside a stable
  envelope (runId / seq / atMillis / correlation ids). The first-party runner emits it natively;
  cursor-acp maps best-effort; the ledger fold keeps reading only the fields it needs.
- **Restart recovery keeps engine ADR 0002**: a crashed owned Run resumes by folding the transcript
  and sending the continuation nudge.

### Tools, permissions, sandboxing ([#166](https://github.com/taylorfsteele/cogwork/issues/166))

- **Owned tool set** (opencode's shape): read, write, edit, bash, glob, grep, webfetch — TanStack
  `toolDefinition`s with Effect handlers. No tracker/PR tools; `git`/`gh` ride inside bash;
  coordination writes stay engine-side. MCP skills grow the surface per run (engine ADR 0005).
- **Execution through ai-sandbox's `localProcessSandbox`** pointed at the run's worktree — buys
  `sandbox.file.diff` (the live diff feed), the policy carrier, and secret scrubbing for free. No
  real isolation now (single-user trust, same as cursor-acp today); the sandbox provider is a seam,
  and a real isolation provider is the only path to airtight confinement — a hosted concern.
- **Per-stage policy profiles** keyed off the playbook's `ResolvedStage`, over one shared tool
  registry: **read-only** (triage: read/glob/grep/webfetch) and **full** (implement, follow-up).
  Engine-owned defaults now; per-workspace override waits for settings-as-data.
- **Confinement is coarse now:** command-glob rules plus a small hard-deny list (force-push to
  `main`, `curl | sh`, `rm -rf` of home/absolute paths), writes gated to the worktree,
  network/webfetch allowed. The model is treated as fallible, not adversarial; even a hard-deny
  just returns "denied", and the loop budget bounds thrashing.
- **Secrets:** credential store mints → TanStack Secrets channel → tool/exec env. Never the ledger
  or event log. The runner's own model API key resolves the same way.

### Context assembly (engine ADR 0007; [#169](https://github.com/taylorfsteele/cogwork/issues/169))

- The first-party runner pulls a **context assembler** that returns structured **instruction
  layers** — global → repo → playbook — rendered into `systemPrompts`; the filled playbook prompt
  stays the user message.
- **Ambient instructions are `AGENTS.md` only:** `~/.cogwork/AGENTS.md` globally, plus every
  `AGENTS.md` from the worktree cwd up to the project root.
- **Playbook skills** come from `packages/engine/skills/` and are both inlined (`SKILL.md` in the
  playbook layer) and **provisioned** — the skill directory copied under `~/.cogwork/`, never
  into the driven worktree.
- CLI harnesses keep today's name-in-prompt path; MCP skills stay on the capability channel;
  compaction is a named runner seam (`onConfig` / `summarize()`), algorithm deferred until the loop
  exists.

### Provider layer ([#163](https://github.com/taylorfsteele/cogwork/issues/163), [#164](https://github.com/taylorfsteele/cogwork/issues/164))

- Extend the existing `credential-store.ts` seam: API keys per provider + the OpenRouter PKCE flow.
- TanStack AI supplies the agent loop, provider adapters, the AG-UI event vocabulary, the policy
  evaluator, and managed MCP. We own: the `HarnessEvent` widening, approval UX/transport (later),
  provider login flows, capability assembly, the Effect bridge, and (interactive phase) the durable
  prompt inbox and steer/queue semantics. Top risk from the audit: docs-vs-installed version drift —
  re-verify against the pinned version at build.

### Seams held open, deliberately not built (`/prefactor` discipline, [#168](https://github.com/taylorfsteele/cogwork/issues/168))

Marked so future work knows the reopen cost; none of this is in scope to build:

- **The issue tracker plays three roles** — sensor, work-item identity, coordination store. Non-
  coding work has no tracker, so the roles must separate eventually (reference: t3code's
  command/event split). Deferred. ADR 0017 does not split them; it fixes that **no** role is ever
  Plugin-supplied — every external system the Engine reads is an Engine port over a Connection.
- **"Act" generalizes to an actuator.** The coding harness is one actuator; the owned provider layer
  is another. Nothing may assume act == run a harness.
- **Owned coordination store** — needed when a work item has no tracker. The phase-3 ingestion
  watermark (in the run-ledger DB) is its first small instance; the full store waits for the first
  non-coding workflow.
- **Knowledge layer** — deferred; phase-3 ingestion is its seed.
