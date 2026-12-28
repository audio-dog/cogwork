---
name: Stacked implement
projects: each
triggers:
  - when: github.issue-has-label
    label: ready-for-agent
    filters:
      - github.blockers-have-open-pull-requests
      - github.issue-has-no-open-pull-request
works-in: worktree
---

Implement this issue on top of the open pull requests of its blockers. Use the Skill for a stack:
read the stack with `stack-state`, and publish with `publish-pull-request`.

Call `result` with the URL of the pull request, or with a failure and the reason.
