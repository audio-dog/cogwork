---
name: Merge the approved
projects: each
triggers:
  - when: cogwork.run-ended
    workflow: Review
    where: { decision: approved }
---

Merge the pull request.
