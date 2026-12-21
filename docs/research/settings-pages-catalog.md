# Settings pages catalog

Date: 2026-12-18. Wayfinder ticket [#1739](https://github.com/audio-dog/cogwork/issues/1739). This branch is not for merge.

**Question:** What must the build make, so that the Settings pages are the same as the prototype that the maintainer accepted?

**State: final.** The maintainer reviewed the prototype in the running app in two rounds and accepted it on 2026-12-18. Six agents wrote the rows from the code. Five other agents then checked each part against the code, against the survey of t3code and against the decisions, and added what was missing.

**The primary source is the prototype:** branch `prototype/1739-settings-pages`, route `/settings-prototype`, files `apps/desktop/src/renderer/src/components/settings-prototype*` and `store/settings-prototype.ts`. The Settings icon of the chat home prototype (`/layout-prototype`) opens it. When a row and the code are different, the code is right, unless the row says that a decision wins.

## The parts of this file

The file is in parts, because one file has a size limit.

| Part                                                                                    | Holds                                                              | Rows             |
| --------------------------------------------------------------------------------------- | ------------------------------------------------------------------ | ---------------- |
| [settings-pages-catalog-sp-d1-to-sp-d17](./settings-pages-catalog-sp-d1-to-sp-d17.md)   | How to use the catalog; Decisions of the maintainer; Parts         | SP-D1 to SP-D17  |
| [settings-pages-catalog-sp-d19-to-sp-d21](./settings-pages-catalog-sp-d19-to-sp-d21.md) | Parts; The questions that were open; Other files of this prototype | SP-D19 to SP-D21 |
