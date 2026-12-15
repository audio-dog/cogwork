---
name: After the deploy
projects: each
triggers:
  - when: cogwork.run-ended
    workflow: Deploy
---

Check the deploy.
