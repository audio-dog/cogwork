---
name: Report
projects: each
triggers:
  - when: schedule.every
    interval: 1h
    started-by: anyone
---

Write the report.
