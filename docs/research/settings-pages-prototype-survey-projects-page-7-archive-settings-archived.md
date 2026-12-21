## Page 7: Archive (`/settings/archived`)

Panel: `ArchivedThreadsPanel`, `S/ArchivedThreadsPanel.tsx:87-377`. The navigation label is "Archive". The search item is "Archived threads".

### Section "Archived threads" (empty or loading), or one section for each Project

| Row title                                                                                                                 | Description                                                                                                                        | Control                                                                                                                                                                     | t3code setting key   | Project can override | Feature ID   | Answer | Proposal | Source                                         |
| ------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- | -------------------- | ------------ | ------ | -------- | ---------------------------------------------- |
| "No archived threads", "Loading archived threads" or "Could not load archived threads", with an archive icon or a spinner | "Archived threads will appear here.", "Checking connected environments.", or the error text.                                       | none                                                                                                                                                                        | none                 | no                   | TH-17        | In     | Add      | `S/ArchivedThreadsPanel.tsx:322-348`           |
| (one for each thread) `${thread.title}`                                                                                   | "Archived ${relative time} · Created ${relative time}". With many environments, the label of the environment and " · " come first. | Two icon buttons with tooltips: "Unarchive" and "Delete" (aria labels "Unarchive ${{ title }}", "Delete ${{ title }}"). A context menu on the row has the same two actions. | none (thread record) | not a setting        | TH-17, TH-18 | In     | Add      | `S/ArchivedThreadsPanel.tsx:32-47`, `:240-317` |

- With threads, the page has one section for each Project. The title is the name of the Project (the name of its group when it has one). The section has the icon of the Project (`S/ArchivedThreadsPanel.tsx:349-373`).
- The rows mount in chunks as the person scrolls.
- Toasts: "Failed to unarchive thread", "Failed to delete thread", "Archived thread action failed".
- This page has no setting. It is a list with two actions.
- Cogwork change: GC-30. A delete of the last thread of a worktree folder asks "Delete the worktree too?". The delete button on this page follows that rule.

---
