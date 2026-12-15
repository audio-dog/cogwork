---
name: Implement
projects: each
triggers:
  - when: github.issue-has-label
    label: ready-for-agent
    filters:
      - github.issue-not-blocked
      - github.issue-has-no-open-pull-request
works-in: worktree
result:
  type: object
  required: [pull-request]
  properties:
    pull-request: { type: string }
    remaining-work: { type: string }
---

Implement this issue on the branch of this worktree. Run the checks of the Project before you
push. Push the branch, and open a pull request with `gh pr create`. The pull request body says
`Closes` and the issue.

If a part of the work is not in this pull request, file one issue for it with `gh issue create`
and the label `needs-triage`.

Call `result` with the URL of the pull request. If you cannot open a pull request, call `result`
with a failure and the reason.
