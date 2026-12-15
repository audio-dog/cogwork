---
name: Verify a pull request
projects: [cogwork]
triggers:
  - when: github.new-pull-request
  - when: github.new-commit
works-in: worktree
time-limit: 1h
runs-per-item: 20
result:
  type: object
  required: [passed]
  properties:
    passed: { type: boolean }
    evidence: { type: string }
---

Verify this pull request in the real app. Read the ticket that the pull request closes, and find
its Scenario. Build the app, and run `pnpm scenarios:prove` for that Scenario. It starts the app on
its own Data folder.

Post one comment on the pull request with the result and the evidence. Call `result` with
`passed` and the path of the evidence.
