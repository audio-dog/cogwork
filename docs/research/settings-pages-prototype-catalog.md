# Catalog of the Settings pages prototype

Date: 2026-12-17. Wayfinder ticket [#1739](https://github.com/audio-dog/cogwork/issues/1739). This branch is not for merge.

**Question:** What must the build make, so that the Settings pages are the same as the prototype?

**State: first pass.** The maintainer did not review the prototype. A row is a list of what must exist, not an accepted design.

The prototype is the primary source: branch `prototype/1739-settings-pages`, files `apps/desktop/src/renderer/src/components/settings-prototype*` and `store/settings-prototype.ts`, route `/settings-prototype`. The Settings icon of the layout prototype (`/layout-prototype`) opens it. The Scenario `packages/scenarios/src/settings-prototype.scenario.mjs` opens each page in the built app and saves a picture of each one.

The search params hold the place: `page`, `project` (`prj_cogwork`, `prj_docs`, `prj_billing`), `jump` (the id of a row), `problem` (A, B, C: the display of a problem) and `words` (A, B, C: the words for the two levels and the four sources). The prototype bar shows only in a dev build.

## How to read a row

- **ID:** `SP-n`. A build ticket cites it together with the feature IDs: `Serves: ST-01, SP-31`. An `SP-Qn` row is a question for the maintainer.
- **Sys:** C is chat only, S is shared, A is the AFK system.
- **Serves:** the feature ID of the feature decisions, or a decision ID (SET, PF, HA, GC, PM).
- **Source:** the t3code file that the item copies. "Cogwork" means that t3code does not have it.
- **State:** W works in the prototype. S is shown only.

## Parts

| Part | IDs |
| --- | --- |
| [The frame: shell, search, Project selector, row, source mark, resets, problems, words](./settings-pages-prototype-catalog-frame.md) | SP-1 to SP-74 |
| [The frame: differences from t3code, and questions](./settings-pages-prototype-catalog-frame-decisions.md) | SP-75 to SP-94, SP-Q1 to SP-Q15 |
| [General, Chat, Diffs & pull requests](./settings-pages-prototype-catalog-core.md) | SP-100 to SP-110, SP-148 to SP-177, SP-Q100 to SP-Q107 |
| [Appearance](./settings-pages-prototype-catalog-core-appearance.md) | SP-111 to SP-147 |
| [Threads](./settings-pages-prototype-catalog-threads.md) | SP-200 to SP-243, SP-Q200 to SP-Q209 |
| [Projects](./settings-pages-prototype-catalog-projects.md) | SP-250 to SP-297 |
| [Archive, and the notes for Projects and Archive](./settings-pages-prototype-catalog-projects-archive.md) | SP-698 to SP-727, SP-Q220 to SP-Q236 |
| [Source control & issues, Worktrees, About](./settings-pages-prototype-catalog-source-control.md) | SP-300 to SP-360, SP-Q300 to SP-Q312 |
| [Harnesses](./settings-pages-prototype-catalog-harnesses.md) | SP-400 to SP-487 |
| [Harnesses: differences, left out, questions](./settings-pages-prototype-catalog-harnesses-notes.md) | SP-488 to SP-499, SP-800 to SP-812, SP-Q400 to SP-Q414 |
| [Keybindings](./settings-pages-prototype-catalog-keybindings.md) | SP-500 to SP-559, SP-Q500 to SP-Q512 |
| [Keybindings: the App commands](./settings-pages-prototype-catalog-keybindings-commands.md) | no IDs |
| [Tools](./settings-pages-prototype-catalog-tools.md) | SP-600 to SP-643, SP-Q320 to SP-Q329 |

The survey of t3code that the pages come from is in `settings-pages-prototype-survey-*.md`: each row of t3code with its feature ID and the proposal Add, Defer or Reject.
