### Section "Checkouts"

| Row title | Description | Control | t3code setting key | Project can override | Feature ID | Answer | Proposal | Source |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| (one for each environment) the label of the environment, or "Environment" | The environment id (when there are many), and the folder of the checkout. | Select "Grouping rule": "Use global default" (shown as "Default (${{ mode }})"), "Group by repository", "Group by repository path", "Keep separate". Then a button "Remove" when the Project has more than one checkout. | `sidebarProjectGroupingOverrides` (a client setting) | no | PJ-15 | Out (map) | Reject | `S/ProjectSettingsPanel.tsx:89-153`, `:451-542`, `apps/web/src/sidebarProjectGrouping.ts:20-24` |

- Section text: "Grouping rule decides how each checkout joins project groups in the sidebar. Changing it can move a checkout to a different project." (`S/ProjectSettingsPanel.tsx:471-476`).
- Toast: "Could not save grouping rule".
