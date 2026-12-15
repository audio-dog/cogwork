---
name: Morning summary
triggers:
  - when: schedule.daily
    at: "09:00"
    weekdays: [1, 2, 3, 4, 5]
sends-to: thread-01JEXAMPLE
new-session: true
---

Summarize the pull requests that wait for my review.
