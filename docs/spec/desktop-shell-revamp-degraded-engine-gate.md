### 2. Degraded engine gate (from #18, research #41)

- **State model** — fold two long-lived push subscriptions (engine phase from the `onEngineStatus` IPC seam; board result from the AtomRpc event stream) into four operational states:
  - **Live** — engine `running`/`adopted` + stream Success.
  - **Off** (warning) — engine `stopped`/`unknown`.
  - **Connecting** (transient) — engine `starting`, or engine up + stream Initial.
  - **Broken** (error) — engine `failed`, or stream Failure while the engine claims it is up.
- **Mechanism** — one shared, subscription-aware gate: a **pure `(enginePhase, boardResult) → treatment` function**. Explicitly **not** TanStack Router route-level (`pendingComponent`/`errorComponent`/`loader` bind to the route load lifecycle; our signals change after load; the header engine badge/toggle and the side panel live outside the router outlet). Keep per-route `errorComponent` only as a crash safety net. `pendingMs: 0` — no artificial delay.
- **Placement** — one shared status surface in the main view; shell chrome stays live. Each side-panel surface (Attention, Activity, item tab) shows a **compact form** of the same three treatments — one vocabulary shell-wide. This replaces the removed `_connected` full-takeover's remaining pieces (the engine-offline card/message, `DaemonUnavailable`) and every ad-hoc per-surface text ("Waiting for daemon events…").
- **Treatments + locked copy** (refine wording at build):
  - **Off**: "Engine is off" · "Turn the engine on to resume work." · action **Turn on engine** (`setEngineEnabled(true)`).
  - **Connecting**: skeleton of the target surface, no text; a quiet "Connecting…" only if it persists.
  - **Broken**: engine failed → "The engine stopped unexpectedly."; daemon unreachable → "Can't reach the daemon." · single action **Restart engine** (off, then on). No manual "retry connection" (reconnect is automatic). No "view logs" (no logs surface exists; out of scope).
- **Adopted = Live.** Never show the word "Adopted" in the UI; the header badge shows the same generic live copy as a spawned running engine.
- **Scheduling paused is calm, not degraded**: reuse the existing paused banner and the header scheduling toggle as the "Start scheduling" action.
