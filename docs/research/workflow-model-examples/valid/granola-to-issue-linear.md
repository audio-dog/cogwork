---
name: Granola to Issue
projects: each
triggers:
  - when: granola.note-generated
requires: [linear]
---

Read the meeting note. Find each commitment to do engineering work. For each one, search Linear:

- If no issue has it, create an issue with the label `needs-triage`, in the team of the Project
  that the commitment is about.
- If an issue has it, write one comment on that issue with what the meeting added.

A wrong issue costs more trust than a missed one. If you are not sure, make no issue. Call
`result` with the list of the issues that you made or changed.
