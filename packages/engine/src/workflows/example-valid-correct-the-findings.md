---
name: Correct the findings
projects: each
triggers:
  - when: cogwork.run-ended
    workflow: Review
    where: { verdict: changes-requested }
works-in: worktree
---

Read the result of the review in the Work context. Correct each finding, and push.
