### Section: Usage providers

- Title: "Usage providers". [S] `SS:1189-1190`, `UPS:42`.
- Description: none.
- Header actions: "Add hub", "Add HTTP source". [S] `UPS:44-55`.
- Empty state: row "No usage sources configured." [S] `UPS:60`.
- Each source row: title the label or the URL; description "HTTP quota source" or the hub name, with " · Disabled" when off, then " · {url}". Row actions include "Remove". [S] `UPS:63-73`, `:115`.
- Remove dialog: "Remove {label}?" / "The saved connection and its credentials are removed from this environment." / "Cancel", "Remove". [S] `UPS:121-140`.
- Add dialog: title "Add an HTTP quota source" or "Add a CLIProxyAPI hub". Fields "Endpoint URL" or "Hub URL" (placeholder "https://hub.example.ts.net:8318"), "Bearer token (optional)" or "Management key", "Label (optional)" (placeholder "Defaults to the hub's host name"). Buttons "Cancel", "Add source" or "Add hub". [S] `AddUsageLimitSourceDialog.tsx:95-170`.

| #   | Row title (exact t3code words)                           | Description (exact words)                                      | Control (kind; options with their labels; default) | t3code setting key       | Project can override (yes/no) | Feature ID | Answer (In/Later/Never/Out) | Proposal (Add/Defer/Reject) | Source (file:line)     |
| --- | -------------------------------------------------------- | -------------------------------------------------------------- | -------------------------------------------------- | ------------------------ | ----------------------------- | ---------- | --------------------------- | --------------------------- | ---------------------- |
| 30  | (one row for each source; title is the label or the URL) | "HTTP quota source" or the hub name; " · Disabled"; " · {url}" | Add, enable, remove. Default: no sources.          | `usageLimitSources.{id}` | no                            | US-07      | Later                       | Defer                       | `UPS:42-73`; `CS:1701` |

Could not confirm the full set of row controls (the enable switch was not read line by line).

---
