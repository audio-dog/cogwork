# The states of a UI prototype

A UI prototype is a throwaway route of the desktop renderer that the maintainer accepted by sight
(`docs/spec/rework-deletion-list-prototypes-1.md`). A state is one arrangement of its window that
its catalog names: a page, an open menu, a dialog, an error banner. A prototype Scenario
(`src/prototype-states-*.scenario.mjs`) opens each state of one part of a prototype and saves a picture
with the ID of the state as its name. The reviewer of a built screen compares the picture of the
built screen with the picture of the prototype in the same state (DC-15 of
[#1714](https://github.com/audio-dog/cogwork/issues/1714#issuecomment-7851319138)).

```sh
pnpm scenarios:states                                                         # build the app, run all prototype Scenarios
pnpm --filter @cogwork/scenarios prototype-states src/prototype-states-settings-tools.scenario.mjs   # one file, no build
```

- `pnpm scenarios` does not run the prototype Scenarios: they take about 12 minutes. The CI workflow
  "Prototype States" runs them on one commit when a person or an agent starts it, and it uploads the
  pictures: `gh workflow run prototype-states.yml -f commit=<full SHA>`. No pull request starts it.
- The pictures are in `packages/scenarios/test-results/<Scenario>/<state ID>.png`. Each run erases that
  folder; give a run its own folder with `--output=<folder>`.
- One entry of a prototype Scenario is one state:
  - `id`: the name of the picture. The Scenario of the built screen saves its picture with the same name.
  - `rows`: the catalog rows that the state shows.
  - `place`: the address of the state, which is the route and the search params of the prototype. The
    route files list the params (`apps/desktop/src/renderer/src/routes/*-prototype.tsx`).
  - `reach`: the acts of a person that the place does not hold, such as the click that opens a menu.
- To look at one state, open an instance (`pnpm scenarios:open`), write the place to the hash of the
  window (`location.hash = "/settings-prototype?page=tools"`, then reload), and do the acts of `reach`.
- The harness (`src/prototype-states.mjs`) makes a picture the same on each run: it reloads the window
  for each state, sets the clock to 16 December 2026, 10:00 UTC, puts the pointer in a corner, and stops
  each animation. The clock of an instance starts at the same time. The colour scheme, reduced motion, the
  scroll bar, the locale, the time zone and the platform are those of each instance ([AGENTS.md](AGENTS.md)).
- `docs/spec/prototype-states-with-no-picture.md` lists the states that a catalog names and that have
  no picture, with the reason.
- Two runs give pictures that are different in some pixels at round corners and shadows. Compare two
  pictures with a small tolerance, not byte for byte.
