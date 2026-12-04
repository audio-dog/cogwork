## 8. Version caveats

| Fact | Value | Source |
|---|---|---|
| Pinned Electron | `^43.3.0` | `apps/desktop/package.json` |
| Bundled Node / Chromium / V8 | 24.17.0 / 150.0.7871.46 / 15.0 | [releases.electronjs.org/release/v43.0.0](https://releases.electronjs.org/release/v43.0.0) |
| `--cpu-prof` / `--heap-prof` stability | Stable since Node v22.4.0 (was experimental) | [Node 24 cli docs](https://nodejs.org/docs/latest-v24.x/api/cli.html) |
| `--heapsnapshot-near-heap-limit` | Stable as of v24.13.1 (previously experimental) | same |
| `NODE_OPTIONS` in packaged Electron | Disallowed (two http exceptions); gated by `nodeOptions` fuse — note the repo uses `@electron/fuses` | [environment variables](https://www.electronjs.org/docs/latest/api/environment-variables) |
| `contentTracing` | Only after `app` `ready`; use `chrome://tracing` viewer for memory-infra traces | [contentTracing docs](https://www.electronjs.org/docs/latest/api/content-tracing) |
| `process.getProcessMemoryInfo().residentSet` | Not available on macOS; use `private` | [Electron process docs](https://www.electronjs.org/docs/latest/api/process) |
