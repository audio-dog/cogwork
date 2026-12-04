## 7. Architectural remedies, with their official backing

1. **Keep work off the main process.** Electron: "Under no circumstances should you block this
   process" ([performance checklist](https://www.electronjs.org/docs/latest/tutorial/performance)).
   cogwork already has the big win: orchestration lives in the daemon, and the main process is a
   thin supervisor. The residual main-process risks are IPC fan-out volume (daemon → main →
   renderer forwarding) and synchronous work in IPC handlers.
2. **`utilityProcess` for main-process offload.** "Provides the equivalent of `child_process.fork`
   … but instead uses Services API from Chromium"; recommended for "untrusted services, CPU
   intensive tasks or crash prone components", with `MessagePortMain` transfer so a utility process
   can talk **directly to the renderer** without bouncing through main
   ([utilityProcess docs](https://www.electronjs.org/docs/latest/api/utility-process),
   [process model](https://www.electronjs.org/docs/latest/tutorial/process-model)). It also gets
   `child-process-gone` crash reporting for free. Relevant if any per-harness stream processing
   ever moves into the app: utilityProcess → MessagePort → renderer bypasses the main process
   entirely.
3. **`worker_threads` only for CPU-bound JS.** Node: "Workers (threads) are useful for performing
   CPU-intensive JavaScript operations. They do not help much with I/O-intensive work. The Node.js
   built-in asynchronous I/O operations are more efficient than Workers can be"
   ([worker_threads docs](https://nodejs.org/docs/latest-v24.x/api/worker_threads.html)). Harness
   supervision is I/O-bound — workers would not help; heavy parsing/diffing would qualify. Workers
   accept `resourceLimits` (e.g. `maxOldGenerationSizeMb`) to cap heap.
4. **Throttle subprocess concurrency.** Node's fork warning (§5) is the primary-source basis for a
   concurrency cap; the measurement in §4 tells you the right number. In the repo, scheduling has
   per-workspace limits (`packages/engine/src/scheduler.ts`), but at least one daemon stream runs
   `concurrency: "unbounded"` (`packages/engine/src/daemon.ts:513`) — worth auditing each
   unbounded site once measurements exist.
5. **Avoid synchronous IPC; batch the async IPC.** `ipcRenderer.sendSync` "will block the whole
   renderer process until the reply is received, so use this method only as a last resort"; use
   `invoke()` ([ipcRenderer docs](https://www.electronjs.org/docs/latest/api/ipc-renderer),
   [IPC tutorial](https://www.electronjs.org/docs/latest/tutorial/ipc)). All IPC payloads are
   copied via the Structured Clone Algorithm — high-frequency small messages (per-token or
   per-line agent output) should be coalesced before crossing process boundaries; the same logic
   applies to the daemon→main socket traffic.
6. **Cap and monitor per-process heaps.** `heap_size_limit` via `v8.getHeapStatistics()`;
   `--max-old-space-size` (daemon argv) or `--js-flags=--max-old-space-size=N` at Electron startup
   for the main process ([Node cli docs](https://nodejs.org/docs/latest-v24.x/api/cli.html),
   [Electron switches](https://www.electronjs.org/docs/latest/api/command-line-switches)). Better
   to bound the daemon and let it die loudly (with a near-heap-limit snapshot) than to let the
   whole machine swap.

---
