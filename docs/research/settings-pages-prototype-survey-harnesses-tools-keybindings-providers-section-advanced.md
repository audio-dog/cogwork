### Section: Advanced

- Title: "Advanced". [S] `PSP:1180`.
- Description: none. Header actions: none.

| # | Row title (exact t3code words) | Description (exact words) | Control (kind; options with their labels; default) | t3code setting key | Project can override (yes/no) | Feature ID | Answer (In/Later/Never/Out) | Proposal (Add/Defer/Reject) | Source (file:line) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 32 | "Health check interval" | "Refresh provider status, versions, and models in the background. Set to 0 to disable." | Number field with minus and plus buttons, then the word "seconds". Minimum 0. Step 30. Default 300 (5 minutes) in the default background activity profile. Reset button, aria-label "Reset provider health check interval to default". | `backgroundActivity.providerHealthRefreshInterval` (older key `providerHealthRefreshInterval`) | no | PS-01 | In | Reject | `PSP:1181-1247`; `SS:1212-1214`; `CS:1166`, `:1186`, `:1615`; `SettingsPanels.logic.ts:242` |
| 33 | "Compact idle threads" | "When to compact an idle Claude thread over 200,000 tokens: after you return, just before its prompt cache expires, or never. Each Claude provider can override this." | Select: "When you return", "Before the cache expires (beta)", "Never"; "Mixed" when the targets differ. Reset button, aria-label "Reset compact idle threads to default". | `idleCompaction` (older key `compactIdleThreads`) | no | PS-10a | In | Add | `SP:1876-1945`; `SS:802-806`; `CS:821-825` |

- Row 32. Tooltip next to the title: "This interval is configured here, then the shared Background activity policy decides whether provider probes may run when the timer fires. Custom intervals appear as Advanced in Maintenance settings." [S] `PSP:1187`.
- Row 32. aria-labels: "Decrease provider health check interval", "Provider health check interval in seconds", "Increase provider health check interval". [S] `PSP:1224-1226`.
- Row 32. Cogwork change: HA-13. The interval is 5 minutes and has no setting. So the proposal is Reject.
- Row 33. Could not confirm the default mode: `globalIdleCompaction(DEFAULT_UNIFIED_SETTINGS)` was not read.
- Row 33. The key is not in the list of keys that a Project can override. [S] `CS:1248-1278`.
- Row 33. The option "Before the cache expires (beta)" has the word "beta". R3: Labs and beta are Later. The option is Defer; the row is Add.

---
