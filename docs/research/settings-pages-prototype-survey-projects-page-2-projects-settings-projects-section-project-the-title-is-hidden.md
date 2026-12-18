### Section "Project" (the title is hidden)

| Row title | Description | Control | t3code setting key | Project can override | Feature ID | Answer | Proposal | Source |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Name | The shared name for this project group in the sidebar and thread lists. | Text input, aria label "Project name". | none (Project record, `title`) | not a setting | PJ-14 | In | Add | `S/ProjectSettingsPanel.tsx:564-603` |
| Project icon | The current icon: `${name} · ${color}` for an icon, `${text} · ${color}` for a monogram, the emoji, the icon file path, or "Automatic". | Two buttons: "Choose icon", "Choose file". | none (Project record, `projectIcon`, `faviconPath`) | not a setting | PJ-07 | In | Add | `S/ProjectSettingsPanel.tsx:604-649` |
| Pin | Pinned projects come first in project pickers. | Switch. | none (Project record, `pinned`) | not a setting | PJ-06 | In | Add | `S/ProjectSettingsPanel.tsx:652-668` |
| Archive | Not archived: "Hides the project from project pickers. Threads and files are kept." Archived: "Hidden from project pickers. Threads and files are kept." | Button "Archive" or "Unarchive". | none (Project record, `archived`) | not a setting | PJ-06 | In | Add | `S/ProjectSettingsPanel.tsx:669-695` |

- Conditional text when the person cannot edit: "This connection cannot change this project." or "Shared settings require permission to change every checkout in this group." (`S/ProjectSettingsPanel.tsx:557-562`). Multi-user and remote: Out.
- Conditional rows: "Pin" and "Archive" show only when the person can organize (`canOrganize`).
- Dialog "Choose project icon" (`S/ProjectIconPickerDialog.tsx:120-294`): description "Choose an icon, emoji, or monogram." Tabs "Icons", "Emoji", "Monogram". Label "Color". Search placeholder "Search all Lucide icons". Empty: "No icons found." Monogram label "Letters", help "One or two letters or numbers." Emoji: "Or paste any emoji", placeholder "Paste an emoji". Buttons "Cancel", "Save icon".
- File picker "Choose project icon" (`S/ProjectFaviconPickerDialog.tsx:102-140`): search placeholder "Search image files…", footer action "Select icon", escape label "Close", and an item "Open in ${{ fileManager }}".
- Toasts: "Project title cannot be empty", "Failed to rename project", "Failed to update project icon", "Failed to pin project", "Failed to unpin project", "Failed to archive project", "Failed to unarchive project".
- Cogwork change: PF-19. The icon order is: the icon of the app, then the icon path of the Project file, then an icon that Cogwork finds.
