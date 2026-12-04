## Cost

| | ACP | Cursor SDK |
|---|---|---|
| Adapter ownership | TanStack owns `acpCompatible`. Cogwork owns a 458-line descriptor. | Cogwork owns the adapter, the event bridge, the tool bridge wiring, and the child host. Estimate 500–700 lines, plus replay fixtures. |
| Upgrade path | The user updates the Cursor CLI. `cursorVersionRequirement` gates it. | Cogwork bumps a pinned SDK and its platform packages. Six releases from 2026-10-20 to 2026-11-03. Closed licence ("© Anysphere Inc. All rights reserved"). |
| Install | The user installs the Cursor CLI. | Nothing for the user. About 30 MB of dependencies in the desktop package. |
| Sign-in | The existing `agent login`. | A new sign-in (browser flow or API key). The key expires after 90 days. |
| Known defects | Resume fallback shows only as a changed id. Vendor requests acked by hand. | Error after the final message. Unawaited rejections. Per-process sandbox cache. |
