## 5. Renderer-side capture under replay

Standard practice needs only two primitives, both already designed for scripted load:

- **React `<Profiler>`**: wraps the transcript/board tree and reports per-commit timings via
  `onRender(id, phase, actualDuration, baseDuration, startTime, commitTime)`; `actualDuration`
  "indicates how well the subtree makes use of memoization" and comparing it against
  `baseDuration` shows whether memoization works at all — the exact question for the O(n²)
  refold fix. Caveat from the docs: "it is disabled in the production build by default", so
  renderer benches run a dev/profiling build and are compared only against the same build kind
  (<https://react.dev/reference/react/Profiler>).
- **User Timing**: `performance.mark()` at ingest (frame received from IPC) and
  `performance.measure()` at commit gives ingest-to-paint latency per event batch, collected
  via `PerformanceObserver`/`getEntriesByType("measure")`
  (<https://developer.mozilla.org/en-US/docs/Web/API/Performance/measure>). Aggregate to
  medians/p95 per replayed fixture.

opencode's harness shows the assembled version: drive the UI with scripted streams under a
deterministic CPU throttle, capture a Chrome DevTools trace when asked, and emit one
machine-readable JSON result line per scenario (`.repos/opencode/packages/app/e2e/performance/`
— `benchmark.ts`, `chrome-trace.ts`). For cogwork the driver is simpler than Playwright: the
replay runner pushes events through the real daemon socket, and the renderer measures itself
with the two primitives above.
