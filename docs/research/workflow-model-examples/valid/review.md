---
name: Review
projects: each
triggers:
  - when: cogwork.run-ended
    workflow: Implement
harness: codex
works-in: worktree
result:
  type: object
  required: [verdict]
  properties:
    verdict: { enum: [approved, changes-requested] }
    findings: { type: array, items: { type: string } }
---

A different agent implemented this issue. Its result is in the Work context. Review the diff of
the pull request against the issue. Do not change a file.

Call `result` with your verdict and your findings.
