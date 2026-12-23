# Decisions — agent guide

The map is the plan for the chat-first Cogwork: [issue 1510](https://github.com/audio-dog/cogwork/issues/1510).
Each decision of the map has an ID. This package follows each decision to a proof that passes on
`main`. The design is [DC-01 to DC-17](https://github.com/audio-dog/cogwork/issues/1714#issuecomment-7851319138).

## This package is temporary

It exists only for the rework to the chat-first Cogwork. It goes when the chat spec and the Workflows
spec are fully built: `pnpm decisions report` shows no gap, and each journey passed its live runs
(DC-10). It is not a part of the product, and no product code imports it.

The change that removes it removes these things together:

- `packages/decisions`, the script `decisions` of the root `package.json`, and its entry in `knip.json`;
- the job `decisions` of `.github/workflows/pull-request.yml`;
- the section "Decisions" of the root `AGENTS.md`, and the lines on rows in `packages/scenarios/AGENTS.md`;
- the fixture `ranSteps` and `declared-steps.ts` of `packages/scenarios`, which exist for the script;
- the entry of the decisions that `pnpm scenarios:live` writes: `resultEntryOf` and `withResultEntry`
  of `packages/scenarios/src/live-run.ts`, the call in `live.mjs`, and `tags` of `ReportTest` in
  `proof.ts` and of the report of `prove-reporter.mjs`.

The data files of `docs/decisions` and the spec folders `docs/spec/chat` and `docs/spec/workflows` stay.
They are the record of what was decided. The maintainer decided this. The marks in the spec files
stay as they are: with no script, the text between them does not change again.

Before that change, a person with the admin role takes `decisions` out of the required checks of the
ruleset `main`. A required check that no job reports blocks each pull request.

## The words

These words are for this work. They are not terms of the product glossaries.

- **Row:** one decision with its ID, in a data file. The data files are the only place that holds the
  words of a decision.
- **Proof:** the thing that shows that a row is built: a Scenario, a test, or a document.
- **Build ticket:** an issue that names the rows that it builds, in a line that starts with `Serves:`.
- **Printed view:** the text that the script writes from the rows into a spec file or into a build
  ticket. No person and no agent edits it.
- **Gap:** a link of a row that is not there. The report shows the first gap of each row.

```sh
pnpm decisions report                      # each row, to the end of its chain, and each flag
pnpm decisions report --spec chat          # the completion test of a spec: chat or workflows
pnpm decisions report --pull-request 1234  # what the CI job `decisions` runs
pnpm decisions print                       # write the rows into the spec files and the open build tickets
pnpm decisions report --drafts <folder>    # the cover of draft tickets (*.md), before they are issues
pnpm decisions print --drafts <folder>     # write the spec files and the draft tickets, and nothing on GitHub
pnpm decisions areas                       # the plan of the areas, and the stage at which each area stops
pnpm decisions area <slug> --stage write   # what one area lacks to complete a stage: link, write, audit, tickets
```

| Exit | Meaning                                                               |
| ---- | --------------------------------------------------------------------- |
| 0    | No gap.                                                               |
| 1    | A gap. The report names each one. A wrong argument also exits with 1. |
| 2    | The script could not read a data file, the Scenarios, Git, or GitHub. |

`report --spec`, `areas` and `area` read only files and Git. The other commands read GitHub through `gh`. Only `print` writes:
the spec files, and the body of each open issue that has a `Serves:` line.

## The data files

- `docs/decisions/rows/*.json`: each file is a JSON array of rows. The script reads each `.json` file
  that is directly in the folder. The file names and the split into files are free. The commit hook
  refuses a file of more than 20,000 bytes (`scripts/check-file-tokens.mjs`).
- With no data file, each report says "0 row(s): no gap".
- `docs/decisions/results/*.json`: each file is a JSON array of results.
- A key that the schema does not have is an error. `src/row.ts` is the schema.

Each row has these keys:

| Key        | Value                                                                                                                                  |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `id`       | One format: `TH-27`, `SC-11a`, `LP-D4`, `SP-KB-Q1`. An acceptance line can take the ID of its feature and `.n`: `TH-27.1`.             |
| `ticket`   | The number of the ticket that the row came from.                                                                                       |
| `kind`     | `feature`, `decision`, `rule`, `inference`, `finding`, `prototype-item`, `reference-item`, `acceptance-line`, `journey`, `assumption`. |
| `system`   | `shared`, `chat`, or `afk`.                                                                                                            |
| `words`    | The words of the decision.                                                                                                             |
| `reason`   | Optional.                                                                                                                              |
| `sources`  | The links to the source comments.                                                                                                      |
| `proof`    | `scenario`, `harness-case`, `module-test`, `structure-check`, `document`, or `{ "none": "<the reason>" }`.                             |
| `formerId` | Optional. The old ID, when the row got a new one.                                                                                      |

Some kinds have more keys:

| Kind              | Keys                                                                                            |
| ----------------- | ----------------------------------------------------------------------------------------------- |
| `feature`         | `answer`: `In`, `Later`, `Never`, or `Out (map)`. `bears`: the IDs of the rows that bear on it. |
| `acceptance-line` | `feature`: the ID of its feature. `cites`: the IDs of the rows that are its source.             |
| `journey`         | `features`: the IDs of its features, one or more.                                               |
| `prototype-item`  | `aspect`: `behaviour`, `state`, `words`, or `layout`.                                           |
| `assumption`      | `state`: `open`, `accepted`, or `rejected`. Optional `cites`: see below.                        |

A feature can also have `does`, what the feature does in t3code (from the feature inventory), and
`files`, the files of t3code that hold it, as paths in `.repos/t3code`.

A behaviour that no Scenario can reach has no acceptance line: a fault inside Cogwork, a state that
lasts for an instant. An assumption whose proof is not `scenario` holds it, with its exact words, and
names in `cites` the prototype rows and the reference rows that it covers. The report then asks no
acceptance line for those rows.

A `rule` is a rule for each ticket: `print` writes it into each build ticket. A rule in the `bears` of
a feature is only in the tickets of that feature.

A `reference-item` is one behaviour of t3code that Cogwork takes and that no other row holds: a
control, a state, an error, a key, or a thing that does not happen. Its `sources` are links to the
t3code source or to the feature inventory. An acceptance line cites it, as for a prototype row of
behaviour. A reference row that names a proof of its own needs no acceptance line: `module-test` for a
behaviour that no Scenario can reach.

The proof of an **In** feature is not `none`. The proof of each other feature is `none`. The proof of
an acceptance line and of a journey is `scenario`.

A result has one of two forms:

- A live run is a run of a journey on a real Harness, with a real model call:
  `{ "kind": "live-run", "journey": "<ID>", "harness": "claude-code" | "codex" | "cursor", "passed": true, "commit": "<SHA>", "date": "<ISO timestamp>", "cliVersion": "<the output of --version>", "authentication": "ramp-router" }`. `authentication` is optional; with `ramp-router` the pass counts for Claude Code only until 2027-01-01.
  `pnpm scenarios:live` writes it into `<journey ID>.json`. See "The result" in `packages/scenarios/AGENTS.md`.
- A picture compare is the result of a reviewer that compares a picture of the built screen with the
  prototype: `{ "kind": "picture-compare", "row": "<ID>", "agrees": true }`.

## An area

An area is a set of features that one agent completes, with the rows that it places and the sources
that it reads. [write-a-spec.md](write-a-spec.md) gives the stages of an area. The data of the areas goes
with this package.

- `docs/decisions/areas/*.json`: each file is a JSON array of area records.
- `docs/decisions/audits/*.json`: each file is a JSON array of audit records.

| Key of an area          | Value                                                                                                 |
| ----------------------- | ----------------------------------------------------------------------------------------------------- |
| `slug`, `spec`, `about` | The name in file names and commands (it ends with a letter), `chat` or `workflows`, and one sentence. |
| `features`              | The IDs of its features, with each answer. Each feature is in one area.                               |
| `rows`                  | The IDs of the rows that no feature lists yet and that the area places.                               |
| `assumptionIds`         | `{ "prefix": "AS", "from": 101, "to": 199 }`: the IDs that the area gives to its assumptions.         |
| `reads`                 | The sources whose rows the area places, each one: a link of the `sources` of a row, with no line.     |
| `notHere`               | `{ "row", "reason" }`: a row that the check lists, and that bears on no feature of the area.          |
| `toOthers`              | `{ "row", "feature" }`: a row that bears on a feature of a different area, which then places it.      |

An audit record is one read of one feature by an agent that did not write it:
`{ "area", "round", "feature", "read", "listed", "covered", "items" }`. `read` is a digest of the text
of the feature at the time of the read: its lines, and each row that it lists.
`pnpm decisions area <slug>` prints it. An item is
`{ "words", "source", "verdict": "in-part" | "not-covered" | "wrong", "rows", "resolution" }`, and the
agent that fixes adds `resolution`: `{ "kind": "fixed", "rows" }` or `{ "kind": "rejected", "reason" }`.

`pnpm decisions areas` shows these gaps of the plan: a feature with no area or with two; a row that no
feature lists and that no area has; two areas that can make one ID. `pnpm decisions area` shows, to the
stage that `--stage` names:

- **link:** a row of a source of `reads`, a row whose words name a feature of the area, and a row that
  a different area gives to a feature of the area, that no feature of the area lists and that `notHere`
  does not name. For a row that a different area gives, the `notHere` reason names the feature;
- **write:** a row in the `bears` of an In feature that a Scenario shows, with no acceptance line of
  that feature; a line with no source, with a row that its feature does not list, or with a form that
  no Scenario runs; each gap of `report --spec` for the rows of the area, but not an open assumption
  and not a view that `print` did not write yet;
- **audit:** an In feature with no audit round; an item with no resolution; a feature whose newest
  round had an item to fix, or read a text that changed after it; a record whose counts cannot be true,
  two records of one round, and a record of a feature that is not an In feature of the area;
- **tickets:** a row of the area that no ticket serves; a ticket that names an ID that no row has, or
  whose body is too large for an issue. `--drafts <folder>` reads the draft tickets (`*.md`) of a folder.

## A spec file

A spec is a folder of Markdown files: `docs/spec/chat` and `docs/spec/workflows`. An **In** feature of
the automation area (the IDs that start with `AU-`) belongs to the Workflows spec. Each other feature
belongs to the chat spec.

A spec file names rows between two marks, and `print` writes the rows between them:

```md
<!-- decisions:features TH-27, TH-28 -->
<!-- decisions:end -->
```

| Part           | Holds                                                                |
| -------------- | -------------------------------------------------------------------- |
| `features`     | The **In** features of the spec.                                     |
| `out-of-scope` | The features with the answer Later, Never, or Out (map).             |
| `rows`         | Each other row: a journey, a rule, a decision that no feature lists. |

A `rows` part can also name an acceptance line or a row of the `bears` of a feature. `print` then
writes the words of that row in the `rows` part. Under each feature of the same spec, it writes one
line for the file of the part, with a link and the IDs. Use this for a large feature. Keep the
feature in one file. Name its rows in `rows` parts of the next files.

`print` writes a feature with what it does in t3code, its files of t3code, its acceptance lines and the
rows in its `bears`. It writes only the ID
of a row that a `rows` part of the spec names. Do not edit the
text between two marks. Write prose outside the marks, and do not state a decision there: a new
statement is a new row of the kind `assumption`.

## A build ticket

A build ticket is an issue with a line that starts with `Serves:`.

```md
Serves: TH-27, CM-12
```

- The ticket serves each ID of the line. For a feature of the line, it also serves each acceptance
  line of the feature and each row in its `bears`.
- `print` adds a part `<!-- decisions:serves -->` with those rows to the body of an open ticket. A
  ticket that names lines and not their feature gets the feature also, with its files of t3code, as "A
  part of". A line or a row of a feature that a different ticket names gets one line with that ticket.
- The script also reads `**Serves:** TH-27` and `- Serves: TH-27`. It does not read a line in a code
  fence.
- An issue with no `Serves:` line is not a build ticket. A pull request that closes no build ticket
  passes the CI job.

## How a proof names its row

The row names the kind of its proof. The proof names the row. The script reads the names and runs no
proof: the jobs `test` and `scenarios` of CI run each proof.

| Proof             | Where                                                 | The name of the row                                     |
| ----------------- | ----------------------------------------------------- | ------------------------------------------------------- |
| `scenario`        | `packages/scenarios/src/*.scenario.mjs`               | A tag `@TH-27`, or a declared step. See below.          |
| `harness-case`    | `packages/harness-testing/src/**/*.ts`                | `[TS-12]` in the title of the case.                     |
| `module-test`     | `*.test.ts` and `*.test.tsx` in `apps` and `packages` | `[CM-12]` or `[CM-12, CM-13]` in the title of the test. |
| `structure-check` | `configs/lint/tests/*.test.mjs`                       | `[CS-20]` in the title of the test.                     |
| `document`        | `docs/**/*.md`                                        | A line `Proves: SP-01, SP-08`.                          |

A Scenario names a row in two ways:

```js
test(
  "A person renames a thread",
  { tag: ["@TH-27"], annotation: [{ type: "step", description: "TH-27.1" }] },
  async ({ cogwork }) => {
    await cogwork.step("TH-27.1", async () => {
      await expect(cogwork.window.getByText("New name")).toBeVisible();
    });
  },
);
```

- A tag names a row that the whole Scenario proves: a feature or a journey.
- An annotation of the type `step` names a row that one step shows. `cogwork.step` runs the step and
  saves a picture with the ID as its label. Each acceptance line must be a step.
- Playwright lists the tags and the annotations and starts no app. It does not list a step. Thus a
  Scenario fails when its declared steps and the steps that ran are not the same.
- The script does not read a Scenario with `test.skip` or `test.fixme`. A Scenario that names a row
  and calls `test.skip()` in its body fails.

The script does not read a test title on a line with `.skip`, `.todo` or `.fixme`, or in a comment.

## What the report shows

For each row, the first broken link of this chain:

1. **In a spec.** The part that fits the answer of a feature names it, and an **In** feature has an
   acceptance line. A different row is in a part, or a feature in a part has it in `bears`.
2. **In a build ticket.** A ticket serves it. The script reads the open and the closed issues.
3. **In a merged pull request** that closes that ticket.
4. **A proof** of the kind that the row names.

A row with a proof of `none` has no link 4. A row that no build makes is done at link 1: a feature
that is not In, a rule, a rejected assumption, a row whose words start with "Replaced by".
`report --spec` stops each row at link 1.

The report also shows these flags:

- the data: a link to a row that does not exist, two rows with one ID, a proof that the kind does not permit;
- a `Serves:` line with no ID, or with an ID that no row has;
- a build ticket whose body, with its printed part, has more than 65,536 characters;
- a row that no feature has in `bears`, that no `rows` part names, and that is not a `rule`;
- a prototype row of behaviour or state, or a reference row, that no acceptance line cites;
- a prototype row of words or layout with no picture compare that agrees;
- the two flags above do not report a row whose words start with "Replaced by";
- an assumption that is open;
- a journey whose features are all merged, with no live run that passed on one of the three Harnesses
  on a commit whose history holds each merged pull request of each ticket that serves a feature of
  the journey (`git rev-list`, so a commit that Git does not know is an error);
- a printed view that does not agree with its rows.

`report --pull-request` shows less: the served rows with no proof, the two flags of a `Serves:` line
and of a printed view, the flags of the data, and each file in `files` of a served feature that the
body of the pull request does not name. A merged pull request counts only when its base is
`main`.

## The procedures

- [write-a-spec.md](write-a-spec.md): the spec tickets, `/to-spec` is not used. [stages/](stages/common.md)
  holds the brief of each agent of an area.
- [split-into-tickets.md](split-into-tickets.md): the ticket split, with the rules that `/to-tickets` lacks.
- [build-a-ticket.md](build-a-ticket.md): the proof and the live run of a build ticket.

## The code

- `src/report.ts` holds the chain and the flags as functions of data. `src/printed-view.ts` holds the
  marks and the text of a view. Change a rule there, with a test in `report.test.ts`.
- `src/area.ts` holds the schemas of an area and an audit. `src/area-plan.ts` and
  `src/area-check.ts` hold the checks of `areas` and `area`, with tests in `area-check.test.ts`.
- `src/checkout.ts` and `src/github.ts` read the files, the Scenarios, Git, and GitHub.
- The script compares IDs and text. It does not judge the meaning of a text, and it makes no model call.
