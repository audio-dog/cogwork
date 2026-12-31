---
name: Morning summary
triggers:
  - when: schedule.daily
    at: "09:00"
sends-to: thread-01JEXAMPLE
account: claude
---

Summarize the pull requests that wait for my review.
