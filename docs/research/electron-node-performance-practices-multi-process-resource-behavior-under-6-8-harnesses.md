## 5. Multi-process resource behavior under 6–8 harnesses

All from the Node 24 [child_process docs](https://nodejs.org/docs/latest-v24.x/api/child_process.html)
unless noted:

- **Process count itself:** "Because of the additional resource allocations required, spawning a
  large number of child Node.js processes is not recommended." Each harness child is a full Node +
  V8 instance; 6–8 CLI harnesses (each of which may spawn its own tool subprocesses) multiplies
  baseline RSS and CPU before any work happens.
- **Pipe backpressure — both directions matter.**
  - Pipes "have limited (and platform-specific) capacity. If the subprocess writes to stdout in
    excess of that limit without the output being captured, the subprocess **blocks**, waiting for
    the pipe buffer to accept more data. … Use the `{ stdio: 'ignore' }` option if the output will
    not be consumed." A harness whose stderr is piped but never read will eventually stall.
  - The inverse problem: a chatty harness whose stdout **is** consumed turns every output burst
    into parent-side event-loop work. With streaming JSON output from 6–8 agents, per-chunk
    parsing/logging/IPC-forwarding in the daemon is a prime CPU suspect — batch or debounce
    downstream fan-out rather than forwarding every `data` event.
- **`exec`/`execFile` buffer in memory** up to `maxBuffer` (default 1 MiB; the child is killed and
  output truncated past it); `spawn` streams and is the right shape for long-lived harnesses.
- **`'exit'` vs `'close'`:** "When the `'exit'` event is triggered, child process stdio streams
  might still be open"; `'close'` fires only after stdio has drained. Cleanup and "harness
  finished" accounting should key off `'close'` to avoid losing tail output.
- **node-pty** (not currently used in cogwork — no dependency found): adds pseudoterminal
  allocation per child (ConPTY on Windows), ships XON/XOFF `handleFlowControl` for backpressure,
  and "is not thread safe so running it across multiple worker threads in node.js could cause
  issues" ([microsoft/node-pty README](https://github.com/microsoft/node-pty)). Plain pipes are
  cheaper; only adopt a pty if a harness misbehaves without one.
- **Renderer memory:** long-lived renderers accumulate V8 + Blink memory; inspect with the
  DevTools Memory tab, `process.getHeapStatistics()`, and `process.getBlinkMemoryInfo()`
  ([Electron process docs](https://www.electronjs.org/docs/latest/api/process)). Chromium can kill
  a renderer under memory pressure — surfaced as `render-process-gone` with reason `oom` or
  `memory-eviction` (§6).

---
