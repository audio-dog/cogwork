## 9. Suggested measurement order for cogwork's symptom

Applying the above to "slow / crashes with 6–8 harnesses" — measurement only, no fixes:

1. Add always-on loop-lag + ELU + heap logging to the daemon and main process (§4.1) — one
   afternoon, answers "which process, loop-blocked or memory-bound."
2. Reproduce load with the daemon started as `node --cpu-prof --heap-prof
   --heapsnapshot-near-heap-limit=3 --report-on-fatalerror` (injectable via
   `engine-command.ts`), open the `.cpuprofile` in Chrome DevTools.
3. If the UI stutters while the daemon looks healthy: `--inspect` the main process, record a
   DevTools Performance trace, and check IPC/socket-forwarding volume; `contentTracing` if the
   guilty process is still unclear.
4. For crashes: capture daemon `'close'` codes/signals in the supervisor, keep local Crashpad
   dumps (`uploadToServer: false`), and read the diagnostic report's libuv handle list for hangs.
