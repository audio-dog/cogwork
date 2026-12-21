### Section "New threads" (for the Project)

Component: `ProjectDefaultsSettings category="project"` (`S/ProjectSettingsPanel.tsx:699`).

| Row title | Description                              | Control                                                           | t3code setting key      | Project can override | Feature ID        | Answer | Proposal | Source                                              |
| --------- | ---------------------------------------- | ----------------------------------------------------------------- | ----------------------- | -------------------- | ----------------- | ------ | -------- | --------------------------------------------------- |
| Model     | Model for new threads in this project.   | As on the Threads page.                                           | `defaultModelSelection` | yes                  | MO-01 (R1), PJ-10 | In     | Add      | `S/ProjectDefaultsSettings.tsx:139-221`, `:356-361` |
| Workspace | Where new threads in this project start. | Select: "Current checkout", "New worktree". No reset button here. | `defaultThreadEnvMode`  | yes, file            | GI-01, PJ-10      | In     | Add      | `S/ProjectDefaultsSettings.tsx:222-268`             |

- "Fallback model" is in this category also, but it does not show for a Project.
- "Permissions" is not in this section. It is on the Threads page with the Project selected.
