### State: no Project is selected

- The page shows the section "Actions" (below) for the machine list, then an inline notice: "Choose a project to manage its name, icon, checkouts and actions." (`S/ProjectsSettings.tsx:70-75`).
- Other empty states, read in `S/ProjectSettingsPanel.tsx:238-252`: "Add a project from the sidebar to configure it here.", "This project is no longer available.", "This checkout is no longer available in the selected project and environment."
- When the scope is not available: the message of the scope, and a button "Show all environments" (`S/ProjectsSettings.tsx:17-34`). Remote: Out.

