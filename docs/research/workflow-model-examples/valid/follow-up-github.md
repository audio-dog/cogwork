---
name: Follow-up
projects: each
triggers:
  - when: github.pull-request-checks-failed
  - when: github.pull-request-conflicts-with-base
  - when: github.new-review-comment-from-person
  - when: github.new-finding-from-bot
    bot: cursor[bot]
works-in: worktree
---

A check failed, the branch has a conflict, or a review comment arrived on this pull request.
Correct the cause, and push. Reply to each comment that you handled.

If the cause is outside this pull request, do not report success. Call `result` with a failure and
the reason.
