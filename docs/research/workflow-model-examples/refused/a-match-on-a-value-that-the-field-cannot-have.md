---
name: Escalate
projects: each
triggers:
  - when: cogwork.run-ended
    workflow: Review
    where: { verdict: rejected }
---

Tell the person.
