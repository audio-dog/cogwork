# Prior art: TanStack Oracles (alpha)

Part of [Work items that waited with no Run: prior art](./work-items-that-waited-with-no-run-prior-art.md).

Read date: 2026-12-14. This file records facts. It is not a design for Cogwork. Each claim has a label
(`read in docs`, `read in source`, or `inference`) and its source. The classes C1 to C9 are in the
[prior art index](./work-items-that-waited-with-no-run-prior-art.md).

**What I read and what I did not read**

- I read the page https://tanstack.com/oracles/latest . It is a short landing page with the label "alpha", one description, and one prompt for a coding agent.
- I read the repository https://github.com/TanStack/oracles at commit `ef99779e3cee77c93fa87e4792f38e0084d294ac` (2026-12-11) through the GitHub API and raw files. The repository is public, has the MIT licence, and was created on 2026-11-02.
- I read in full: the root `README.md`, `packages/oracles/README.md`, `package.json`, `CHANGELOG.md`, `src/index.ts`, `skills/oracles-explore/SKILL.md`, and the documents `intro.md`, `overview.md`, `glossary.md`, `concepts/understanding-oracles.md`, `reference/writing-an-oracle.md`, `reference/gap-check-and-replay.md`, `project/roadmap.md`.
- I read in part: `docs/guide.md` and `src/oracle-property.ts` (the option types, the clock helper, the scheduler helper).
- I read the npm metadata of `@tanstack/oracles` and the blog post of the author about TanStack DB.
- I did not read: the skills `oracles-design`, `oracles-setup`, `oracles-review`, `oracles-evaluate-review`; `docs/model-styles.md`; `docs/oracle-checklist.md`; the `instruments` documents; the source of the `oracle-gaps` CLI; the `eslint-plugin-oracles` package; the `bug-search` package; the tests.
- I did not install or run the package.
- The two reference pages ("Writing an oracle", "Gap check and replay") are lists of topics. They do not contain a complete oracle that a person can run. The rendered page on tanstack.com has the same content.

**What it is.** TanStack Oracles is a test framework and a set of agent skills for JavaScript and TypeScript. A person decides the rules ("laws") for a behaviour. A coding agent writes an oracle: a small independent model that calculates the expected result, a generator of input sequences ("histories"), a driver that runs the real code, and a check that compares the two. A second tool (the gap check) changes copies of the code and reports each change that no law rejects.

**Facts**

- The npm package is `@tanstack/oracles`, version `0.0.7` (the `latest` tag). The npm record was created on 2026-12-03 and last changed on 2026-12-11. The author field is Kyle Mathews. `read in source` https://github.com/TanStack/oracles/blob/main/packages/oracles/package.json and https://www.npmjs.com/package/@tanstack/oracles
- Status: the site shows "alpha". The skill says "`@tanstack/oracles` is in preview". A README sentence refers to a time "before the first npm release", so the documents are not all up to date. `read in docs` https://tanstack.com/oracles/latest and `read in source` https://github.com/TanStack/oracles/blob/main/packages/oracles/skills/oracles-explore/SKILL.md and https://github.com/TanStack/oracles/blob/main/README.md
- "It combines property-based testing, model-based testing, fuzzing and mutation testing. You decide the rules; the agent builds checks that explore generated inputs and sequences of operations. Independent models judge the behavior, and deliberately introduced faults test whether the checks notice failures." `read in docs` https://github.com/TanStack/oracles/blob/main/README.md
- It needs Node 20 or later, `fast-check` ^4, and `vitest` ^4.1 or ^5 as peer dependencies. It has two commands: `oracle-gaps` and `oracle-replay`. `read in source` https://github.com/TanStack/oracles/blob/main/packages/oracles/package.json
- "JavaScript and TypeScript have the strongest integration today." A port of the full toolkit to other languages is "a top priority" and is not done. `read in docs` https://github.com/TanStack/oracles/blob/main/README.md
- Difference from other tests: a unit test records one answer. A property test checks a rule that a person writes for generated inputs. An oracle "supplies the answer for any input" with "a small, independent model that computes the expected result the simple way". It gives the same generated changes to the model and to the real code and compares "what a user would see after each one". `read in docs` https://github.com/TanStack/oracles/blob/main/packages/oracles/docs/intro.md
- Difference from a fuzzer: "it does not only wait for a crash: it compares every result with what the code promises". Difference from a proof: "it checks the real code by running it, across the histories it generates". `read in docs` https://github.com/TanStack/oracles/blob/main/packages/oracles/docs/intro.md
- API shape: `oracleProperty({ id, law, histories, resolve?, model, driver, check, calibrations?, owns, work?, timeout?, ... })`. `model(plan, trace)` returns the expected value. `driver(plan, observe)` runs the real code and calls `observe(checkpoint, value)`. `check(plan, observations, expected)` returns a `Verdict` (`pass`, or one made with `violation` or `differs`). `read in source` https://github.com/TanStack/oracles/blob/main/packages/oracles/src/oracle-property.ts
- The model "is pure" and never reads the outputs of production. The driver "returns nothing, so it cannot decide a verdict". "Only the check can fail a law." `read in docs` https://github.com/TanStack/oracles/blob/main/packages/oracles/docs/glossary.md
- A law has an authority: a document and section, or a decision with the name of the person and the date. "Production output is evidence, never authority." A law has one of three statuses: `adopted`, `observed`, `open`. Only an adopted law becomes an expected result. `read in docs` https://github.com/TanStack/oracles/blob/main/packages/oracles/docs/glossary.md
- Histories are generated (a fast-check arbitrary, with fixed seeds and a random campaign), constructed (built to enter a named state), fixed (for example a regression), or enumerated (each case in finite limits). A failing history is shrunk and printed with a replay command. `read in docs` https://github.com/TanStack/oracles/blob/main/packages/oracles/docs/glossary.md and https://github.com/TanStack/oracles/blob/main/packages/oracles/docs/reference/gap-check-and-replay.md
- A calibration is "A named wrong answer (a corrupted trace or a mutant driver) and the law that must reject it." It shows that the check can fail. `read in docs` https://github.com/TanStack/oracles/blob/main/packages/oracles/docs/glossary.md
- `owns` is a required list of production source paths or functions. The gap check makes mutants (small changes) of the owned code only. A mutant that no law rejects is a "gap". The project rule is: "There is no 'equivalent mutant' and no 'unobservable effect'." `read in source` https://github.com/TanStack/oracles/blob/main/packages/oracles/src/oracle-property.ts and `read in docs` https://github.com/TanStack/oracles/blob/main/packages/oracles/docs/glossary.md
- The gap check command is `oracle-gaps --package <dir> --source <src/file.ts>`. Exit code 0 "means the run completed; gaps may remain". `read in docs` https://github.com/TanStack/oracles/blob/main/packages/oracles/docs/reference/gap-check-and-replay.md
- For time, `useOracleClock` runs a history on a controlled clock (virtual timers and `Date`), and `withinTurns` counts event-loop turns and not milliseconds. For ordering, `scheduleFrom(choices)` is a schedule as plain data that replays exactly. `read in source` https://github.com/TanStack/oracles/blob/main/packages/oracles/src/oracle-property.ts
- The agent workflow is: probe the real public API, propose a potential oracle and its laws, get the approval of the developer, write the oracle, run it through the gap check, fix each confirmed defect only after the oracle fails on it, then close the gaps. `read in source` https://github.com/TanStack/oracles/blob/main/packages/oracles/skills/oracles-explore/SKILL.md
- The author reports that TanStack DB has "211 oracle test files across 15 packages", and that he often writes the model first in TLA+ and then translates it to a TypeScript oracle. `read in docs` (blog by the author) https://tanstack.com/blog/tanstack-db-1.0-rc1-going-all-in-on-oracles

**What it needs from the code under test**

- A public entry point that a driver can call in a Vitest test, and results that the driver can record as data. `read in docs` https://github.com/TanStack/oracles/blob/main/packages/oracles/docs/glossary.md
- A promise that a person or a document states, so that a law has an authority. `read in docs` https://github.com/TanStack/oracles/blob/main/packages/oracles/docs/glossary.md
- For asynchronous code, the driver must control the event itself: "Put an explicit hold and release at the event you need." `read in docs` https://github.com/TanStack/oracles/blob/main/packages/oracles/docs/guide.md
- Optional state probes in production code (`probing && globalThis.__oracleProbe?.(name, condition)`), which production builds remove. `read in docs` https://github.com/TanStack/oracles/blob/main/packages/oracles/docs/glossary.md
- A model that is simpler than the code. The skill says to avoid "an internal helper whose only law would restate its code". `read in source` https://github.com/TanStack/oracles/blob/main/packages/oracles/skills/oracles-explore/SKILL.md

**How a person finds a stuck unit of work**

- This tool does not examine a running system. It finds a defect before release, as a failing law with the smallest failing history and a replay command. `read in docs` https://github.com/TanStack/oracles/blob/main/packages/oracles/docs/reference/gap-check-and-replay.md
- It also finds "design questions: places where the docs, the code, and the tests disagree, or behavior that nobody decided". `read in docs` https://github.com/TanStack/oracles/blob/main/packages/oracles/docs/intro.md

**Limits**

- It is alpha software at version 0.0.7. Its npm record is 11 days older than this read date. `read in source` https://github.com/TanStack/oracles/blob/main/packages/oracles/package.json
- "A scheduler helps only within the boundaries it controls. A seed cannot schedule external I/O that the driver does not intercept." `read in docs` https://github.com/TanStack/oracles/blob/main/packages/oracles/docs/guide.md
- "Fault injection, recovery and guided exploration" is in the roadmap as "clearly labeled design work". The research topics are "not dated delivery commitments". `read in docs` https://github.com/TanStack/oracles/blob/main/packages/oracles/docs/project/roadmap.md
- An independent model "can still be mistaken and needs scrutiny". The blog gives an example in which the simulated subscriber of the oracle hid a production defect. `read in docs` https://github.com/TanStack/oracles/blob/main/packages/oracles/docs/concepts/understanding-oracles.md and https://tanstack.com/blog/tanstack-db-1.0-rc1-going-all-in-on-oracles
- A pass "means every law held on every input the oracle tried". It is a finite test and not a proof. `read in source` https://github.com/TanStack/oracles/blob/main/packages/oracles/skills/oracles-explore/SKILL.md
- `oracle-replay` "does not replay a Playwright test". `read in docs` https://github.com/TanStack/oracles/blob/main/packages/oracles/docs/reference/gap-check-and-replay.md
- A work bound does not judge a test that makes a real timer or holds I/O open. `read in source` https://github.com/TanStack/oracles/blob/main/packages/oracles/src/oracle-property.ts
- On Windows the gap check run "is not supervised" (no process groups). `read in docs` https://github.com/TanStack/oracles/blob/main/README.md
- The gap check has known inputs that it does not record (for example a read through a file descriptor), so a stored result can be out of date after such an edit. `read in docs` https://github.com/TanStack/oracles/blob/main/README.md
- It tests code in one test process. It does not test a real provider, a real sandbox, or an agent. `inference`

**Map to the classes** (`inference`)

| Class | Result       | Reason                                                                                                                                                                                               |
| ----- | ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| C1    | prevents     | A law with generated histories and a gap check finds a defect in owned engine logic before release, if an oracle owns that code.                                                                     |
| C2    | prevents     | A law at the admission boundary ("each Work item that matches gets a Run or a reason") fails when a change in a different module stops admission, if the driver runs the two modules in one process. |
| C3    | cannot touch | The real sandbox, the installer, and the agent CLI are external I/O, and fault injection is only roadmap work.                                                                                       |
| C4    | cannot touch | No model can calculate the intent of the text of an agent; the tool can only show that no one decided this behaviour.                                                                                |
| C5    | prevents     | A model of branch to worktree assignment with histories of Run starts and ends finds a double assignment in engine logic, but not a change that a different program makes in git.                    |
| C6    | prevents     | A history grammar that includes a base branch change makes the oracle compare the engine with the model after that change.                                                                           |
| C7    | cannot touch | A stop of the real process is a fault that the tool does not inject; only the expiry logic can run on the controlled clock.                                                                          |
| C8    | prevents     | Generated sequences that use the same key again, with a model that says "condition true and no Run, then admit", reject a dedupe that hides a second failure.                                        |
| C9    | cannot touch | The time behaviour of a real poll is external I/O that a seed and a controlled clock do not control.                                                                                                 |
