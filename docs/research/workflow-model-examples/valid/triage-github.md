---
name: Triage
projects: each
triggers:
  - when: github.issue-has-label
    label: needs-triage
  - when: github.new-comment-from-person
    label: needs-info
works-in: project
---

Decide what this issue needs. Read the issue and the code. Do not change a file.

- If an agent can do the work, write a comment with the plan. Add the label `ready-for-agent`.
- If you need an answer from the reporter, ask one question in a comment. Add the label `needs-info`.
- If a person must decide, write the reason in a comment. Add the label `ready-for-human`.
- If the work must not be done, write the reason in a comment, and close the issue.

In each case, remove the label `needs-triage`. Use `gh`. Do not post a comment that repeats one
that is there. If you cannot decide, call `result` with a failure and the reason.
