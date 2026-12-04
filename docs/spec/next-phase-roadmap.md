## Roadmap

Sequenced, ticket-sized slices. Each is scoped to be mintable as a GitHub issue the pipeline can
triage and (mostly) execute AFK; a few are flagged **human-paired** where they need accounts,
installs, or product taste. Mint one tranche at a time via the authoring skills — don't flood the
board. Dependencies are named inline; anything unlisted is parallel-safe.

New vocabulary (`Session`, `context source`, `ingestion worker`, `proposed action`, instruction
layers, skill provision) enters the relevant `CONTEXT.md` with the slice that builds it, per the
domain-docs convention.

### Phase 1 — Mission control

Contract work first (it unblocks everything), then the shell, then the surfaces.

1. **Split contracts into queries and commands; add the Principal seam.** CQS split of
   `packages/contracts`; `RpcMiddleware` injecting a fixed local-owner `Principal`; socket moved to
   `~/.cogwork` at `0600`; token-as-header shape stubbed.
2. **`DaemonEvent` union and the `WatchEvents` stream.** `RunActivity | ItemChanged | RunChanged |
   SchedulerChanged`, one-per-client, bounded buffers; `WatchActivity(runId)` kept for drill-in.
   Depends on slice 1.
3. **The three commands.** `CancelRun` (stop + park `ready-for-human`), `Reclassify` (drives
   `setRoles`/`note`), `SetScheduling`; typed errors per the table above; each returns the
   classified-item read model. Depends on slices 1–2.
4. **Read model: PR summary per item.** Checks, reviews, mergeable/base-divergence, wait signal —
   carried in `DaemonStatus` and `ItemChanged`.
5. **Read model: inline triage proposal.** Self-halted items carry the agent's proposal text
   (today it's buried in a tracker comment).
6. **Widen the harness event.** The AG-UI-whole-in-an-envelope contract (runId / seq / atMillis /
   correlation ids); cursor-acp maps best-effort; ledger fold unchanged. (Phase-2 session work
   builds on this, but the run view needs it now.)
7. **Electron shell scaffold.** electron-vite + electron-builder; engine as a supervised bundled
   Node child; single instance, close-to-hide, dock + tray; window-state + electron-log; typed
   main↔renderer IPC with RPC-over-socket confined to main. **Human-paired** (signing,
   distribution setup).
8. **UI workspace scaffold.** `packages/ui` (shadcn + Tailwind v4 primitives/tokens) and
   `apps/desktop` (React, TanStack Router, AtomRpc + atom-react, zustand). Depends on slice 7.
9. **The Feed and left nav, with the Attention rail.** Home screen per the prototype: live run
   cards, Queued, Recently done; rail defaults to Attention (self-halts + PR gate). Depends on
   slices 2, 4, 5, 8.
10. **Item detail in the rail.** Live-run drill-in (widened events: reasoning, tool calls, diffs),
    triage approval (answer/override in place via `Reclassify`), PR gate with deep links. Depends
    on slices 3, 6, 9.
11. **Board, Inbox, and Lanes views; scheduler gauges + global pause.** The remaining views over
    the same read models; pause/resume wired to `SetScheduling`. Depends on slice 9.

### Phase 2 — First-party runtime

The structural prefactor (slices 1–3) is behavior-preserving — cursor-acp keeps working throughout
— and can start as soon as phase-1 contract work lands.

1. **Session as a first-class entity.** `SessionId` FK on runs, engine-minted at insert; the
   owned-transcript / opaque-handle sum type; `SessionStore` interface with `loadThread` as a
   ledger fold; one-line engine ADR 0002 amendment.
2. **Reshape `HarnessRequest` into a Session-referencing envelope.** `prompt: string` becomes the
   envelope carrying a `SessionId`; short engine ADR 0006 amendment (a sharpening, not a
   reversal). Depends on slice 1.
3. **`ContextAssembler` implementation.** Instruction layers (global/repo `AGENTS.md` walk +
   playbook), skill inlining + provision under `~/.cogwork/`, per engine ADR 0007. CLI
   harness path untouched.
4. **Provider credentials and model catalog.** Extend `credential-store.ts`: API keys per provider
   - OpenRouter PKCE OAuth; models.dev `api.json` as the picker catalog. **Human-paired** (real
     accounts to verify against).
5. **The owned tool set over ai-sandbox.** The seven tools as `toolDefinition`s with Effect
   handlers, run through `localProcessSandbox` at the worktree; `sandbox.file.diff` wired toward
   the run-view diff feed.
6. **Per-stage policy profiles; ask compiles to deny.** Read-only vs full profiles keyed off
   `ResolvedStage`; the hard-deny list; engine-owned defaults. Depends on slice 5.
7. **The runner.** The TanStack AI `chat()` loop behind `HarnessRunner`, registered beside
   cursor-acp: native AG-UI emission into the widened envelope, secrets via the TanStack channel,
   per-turn context pull through the assembler (`onConfig`), per-stage loop budget. Depends on
   slices 1–6 and phase-1 slice 6.
8. **Owned utility-call path.** A thin engine service for non-session model calls (routing,
   summaries, later extraction) over the same provider layer — never a harness. Depends on
   slices 4, 7.
9. **Persistence adoption.** `withPersistence` + the `interrupts` store at the then-pinned version;
   `messages` backed as a ledger projection so the ledger stays the one truth. Depends on slice 7.
10. **Dogfood cutover.** Default cogwork's own playbooks to the first-party runner;
    cursor-acp stays registered. **Human-paired** (judgment call on readiness). Depends on
    slices 7–9.

### Phase 3 — Proactive layer

Direction is settled ([#168](https://github.com/taylorfsteele/cogwork/issues/168)); these
slices are deliberately coarser and graduate into sharp tickets once phase 2 lands. Blocked behind
the owned runtime (extraction runs through it).

1. **`createWorkItem` on the issue-tracker port** and both adapters (GitHub, Linear) — the one
   capability the port lacks.
2. **Ingestion worker + watermark.** The third daemon-global heartbeat; per-source watermark +
   minted-keys in the run-ledger DB (the first crack of the owned coordination store).
3. **Granola integration research** — MCP vs API. A `/research` ticket at build time.
4. **Agentic extraction** through the owned utility path: actionable-vs-chatter, workspace
   attribution, confidence scoring; never mint into an unrecognized project.
5. **Proposed-action store, pending read model, approve/dismiss RPC** — the one mutating RPC beyond
   phase 1's three.
6. **Proactive surface** on mission control — prototype first (like #167), then build: go/no-gos,
   questions, auto-mint awareness, grouped by meeting.
7. **Product ADR: the hybrid-by-confidence mint gate** — recording why go/no-go on admission
   doesn't violate autonomous-with-override.

Capstone: the meeting-to-PR demo, end to end.
