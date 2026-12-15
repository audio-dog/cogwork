---
name: Triage
projects: each
triggers:
  - when: github.issue-has-label
    label: needs-triage
transitions:
  - when: { role: ready-for-agent }
    hand-off: implement
---

Decide what this issue needs.
