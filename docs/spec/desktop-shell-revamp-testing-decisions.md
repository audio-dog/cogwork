## Testing Decisions

- A good test exercises **external behavior only** — feed inputs through the public seam and assert on outputs; never assert on internal structure, intermediate state, or render internals.
- The highest existing seam in this area is the **pure fold/derivation layer** of the desktop renderer (plain functions from daemon read models to view models), and this spec deliberately routes its logic through that seam. Test there:
  - the degraded gate's `(enginePhase, boardResult) → treatment` map (all four states, the precedence between engine phase and stream result);
  - the unified renderer event source (per-tag human summaries, severity, low-signal classification, transition-only synthesis of lifecycle events, arrival-vs-real timestamps, the one-row-per-run collapse, buffer bounding);
  - the Attention fold (kind derivation, dedupe of both-kinds items, urgency sort, kind/workspace filter semantics where an empty set means all, segment counts);
  - the side-panel tab store (per-item tab identity, dedupe/focus, persistence, close behavior);
  - the settings search match (title + keyword matching, result grouping).
- Prior art: the existing renderer feature tests (the run-activity fold, the side-panel store, daemon-error mapping) and the contracts board-fold tests — all plain vitest on pure functions. Follow their shape.
- UI composition itself is validated by typecheck, Oxlint and Oxfmt, build, and the desktop test suite — the gate every ticket on this map used: desktop typecheck + `pnpm format-and-lint` clean, build green, desktop tests green.
