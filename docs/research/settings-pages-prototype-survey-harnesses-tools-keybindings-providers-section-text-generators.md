### Section: Text generators

- Title: "Text generators". [S] `SS:1200`, `TGS:104`.
- Description: none.
- Header action: "Add generator". [S] `TGS:106-112`.
- Empty state: "No text generators yet" / "Add a model API to write thread titles, commit messages, and other short text without starting a coding agent." [S] `TGS:117-118`.
- Each row: the name with an icon; description "Off · " when off, then the base URL. Menu "More actions for {name}": "Edit", "Show models", "Remove". Switch aria-label "Enable {name}". [S] `TGS:126-180`.
- Remove dialog: "Remove {name}?" / "This deletes the API key stored on {environment}. Anything set to use this generator falls back to the text generation model." [S] `TGS:224-250`.
- Add wizard: title "Add a text generator" or "Edit {name}". Steps "Connect", "Use it". Fields "Service", "Base URL", "API key" or "API key (optional)", "Name (optional)". Buttons "Cancel", "Connect", "Save and continue", "Back", "Done". [S] `TGS:259`, `:374-559`.
- The section is hidden when a managed policy has a provider allow-list. [S] `PSP:1169-1178`.

| #   | Row title (exact t3code words)                  | Description (exact words) | Control (kind; options with their labels; default)                     | t3code setting key    | Project can override (yes/no) | Feature ID | Answer (In/Later/Never/Out) | Proposal (Add/Defer/Reject) | Source (file:line) |
| --- | ----------------------------------------------- | ------------------------- | ---------------------------------------------------------------------- | --------------------- | ----------------------------- | ---------- | --------------------------- | --------------------------- | ------------------ |
| 31  | (one row for each generator; title is the name) | "Off · " + the base URL   | Add, edit, show models, remove, enable switch. Default: no generators. | `textGenerators.{id}` | no                            | MO-11b     | Out (map)                   | Reject                      | `TGS:99-180`       |

MO-11a (a Harness writes titles, branch names, commit and pull request text) is In. Its setting "Text generation model" is on the Threads page, not on this page. [S] `SS:1040-1046`, `SP:2222`. It is not in this survey.

---
