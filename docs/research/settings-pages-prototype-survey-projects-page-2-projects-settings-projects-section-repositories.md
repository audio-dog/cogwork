### Section "Repositories"

Component: `ProjectRepositoriesSettings`, `S/ProjectRepositoriesSettings.tsx:58-256`. The section does not show for a scratch Project.

| Row title | Description | Control | t3code setting key | Project can override | Feature ID | Answer | Proposal | Source |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| (one for each checkout) the label of the environment, or "Environment" | The folder of the checkout (`workspaceRoot`). | Button "Add folder", with a plus icon. Off at 128 folders. | none (Project record, tracked folders) | not a setting | PJ-05 | In | Add | `S/ProjectRepositoriesSettings.tsx:147-161`, `K/project.ts:50` |
| (one for each folder) `${folder.name}`, with a badge "Git repository", "Folder" or "Missing" | The path, in a code font, relative to the checkout when it is inside. | Button "Remove" (aria label "Remove ${{ name }} from the project"). No button for a repository that t3code found inside the Project folder. | none (Project record) | not a setting | PJ-05 | In | Add | `S/ProjectRepositoriesSettings.tsx:171-204`, `:51-55` |
| (one for each suggestion) `${folder.name}`, with a badge "In workspace file" | The path, in a code font. | Button "Add" (aria label "Add ${{ name }} to the project"). | none | not a setting | PJ-05 | In | Add | `S/ProjectRepositoriesSettings.tsx:206-235` |

- Empty state: "Repositories inside this folder are part of the project as soon as they are there. Add a folder to bring in one from somewhere else." (`S/ProjectRepositoriesSettings.tsx:162-169`).
- The "Missing" badge has the warning colour.
- A load error shows as an alert line below the rows.
- Dialog "Add folder" (`S/ProjectRepositoriesSettings.tsx:258-388`): description "Track a repository or folder anywhere on this project's machine." Label "Folder path", placeholder `/path/to/repository`. A list of folders to browse. States: "Loading folders…", "${count} more. Keep typing to narrow the list.", "This connection cannot browse folders. Enter an absolute path." Buttons "Cancel", "Add folder".
- Toasts: "Failed to add folder", "Failed to remove folder".
- Cogwork change: PM-19. An added folder is an **External folder**. It is stored for the machine. It cannot be inside the Project folder. A remove never deletes files.
- Cogwork change: PM-18. The limit is 128 Repositories. A `.code-workspace` file gives the suggestions. t3code agrees.
- Cogwork change: PM-20, PF-08. Each Repository row gets an ignore switch. The switch shows the source "Project file" when the file sets it, and the person can change it for the machine. t3code has no such switch in the app: only the file field.
