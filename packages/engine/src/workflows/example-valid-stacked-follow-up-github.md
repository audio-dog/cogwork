---
name: Stacked follow-up
projects: each
triggers:
  - when: github.pull-request-checks-failed
  - when: github.pull-request-conflicts-with-base
  - when: github.pull-request-behind-merged-pull-request
  - when: github.new-review-comment-from-person
  - when: github.new-finding-from-bot
    bot: cursor[bot]
works-in: worktree
---

Correct this pull request, which is in a stack. Use the Skill for a stack. When the pull request
below this one merged, change the base with `restack-pull-request`. Publish with
`publish-pull-request`, and reply to each comment that you handled.
