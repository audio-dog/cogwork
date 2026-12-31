---
name: Granola to Issue
projects: each
triggers:
  - when: granola.note-generated
requires: [linear]
---

Extract every concrete commitment from the note. For each commitment, find related issues and decide whether it is new, duplicate, or related.
