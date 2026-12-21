### Section "Danger"

| Row title      | Description                                                               | Control                                                         | t3code setting key | Project can override | Feature ID | Answer | Proposal | Source                               |
| -------------- | ------------------------------------------------------------------------- | --------------------------------------------------------------- | ------------------ | -------------------- | ---------- | ------ | -------- | ------------------------------------ |
| Remove project | Deletes the project entry and its threads. Files on disk are not touched. | Destructive outline button "Remove project", with a trash icon. | none (an action)   | not a setting        | PJ-13      | In     | Add      | `S/ProjectSettingsPanel.tsx:704-742` |

- Variants for many checkouts (remote: Out): title "Remove checkout" with "Deletes the selected machine's checkout entries and their threads. Other machines and files on disk are not touched."; title "Remove this project everywhere" with "Deletes all ${{ count }} checkout entries and their threads on every machine. Files on disk are not touched." and the button "Remove all entries".
- Toasts: "Failed to remove project", `Failed to remove "${{ title }}"`.

---
