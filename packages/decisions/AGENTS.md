# Decisions — agent guide

This package follows each decision of the map from its row to a proof that passes on `main`
([DC-01 to DC-17](https://github.com/audio-dog/cogwork/issues/1714#issuecomment-7851319138)). A **row**
is one decision with its ID in the data files. The data files are the only place that holds the words
of a decision. A spec and a build ticket name the ID, and the script prints the words into them.

```sh
pnpm decisions report                      # each row, to the end of its chain, and each flag
pnpm decisions report --spec chat          # the completion test of a spec: chat or workflows
pnpm decisions report --pull-request 1234  # what the CI job `decisions` runs
pnpm decisions print                       # write the rows into the spec files and the open build tickets
```

| Exit | Meaning                                                               |
| ---- | --------------------------------------------------------------------- |
| 0    | No gap.                                                               |
| 1    | A gap. The report names each one.                                     |
| 2    | The script could not read a data file, the Scenarios, Git, or GitHub. |

`report --spec` reads only files. The other commands read GitHub through `gh`. Only `print` writes:
the spec files, and the body of each open issue that has a `Serves:` line.

## The data files

- `docs/decisions/rows/*.json`: each file is a JSON array of rows. The script reads each file of the
  folder, so a file name and the split into files are free. A file must pass the file token limit.
- `docs/decisions/results/*.json`: each file is a JSON array of results.
- A key that the schema does not have is an error. `src/row.ts` is the schema.

Each row has these keys:

| Key        | Value                                                                                                                      |
| ---------- | -------------------------------------------------------------------------------------------------------------------------- |
| `id`       | One format: `TH-27`, `SC-11a`, `LP-D4`, `SP-KB-Q1`. An acceptance line can take the ID of its feature and `.n`: `TH-27.1`. |
| `ticket`   | The number of the ticket that the row came from.                                                                           |
| `kind`     | `feature`, `decision`, `rule`, `inference`, `finding`, `prototype-item`, `acceptance-line`, `journey`, `assumption`.       |
| `system`   | `shared`, `chat`, or `afk`.                                                                                                |
| `words`    | The words of the decision.                                                                                                 |
| `reason`   | Optional.                                                                                                                  |
| `sources`  | The links to the source comments.                                                                                          |
| `proof`    | `scenario`, `harness-case`, `module-test`, `structure-check`, `document`, or `{ "none": "<the reason>" }`.                 |
| `formerId` | Optional. The old ID, when the row got a new one.                                                                          |

Some kinds have more keys:

| Kind              | Keys                                                                                            |
| ----------------- | ----------------------------------------------------------------------------------------------- |
| `feature`         | `answer`: `In`, `Later`, `Never`, or `Out (map)`. `bears`: the IDs of the rows that bear on it. |
| `acceptance-line` | `feature`: the ID of its feature. `cites`: the IDs of the rows that are its source.             |
| `journey`         | `features`: the IDs of its features.                                                            |
| `prototype-item`  | `aspect`: `behaviour`, `state`, `words`, or `layout`.                                           |
| `assumption`      | `state`: `open`, `accepted`, or `rejected`.                                                     |

A `rule` is a rule for each ticket: `print` writes each rule into each build ticket.

A result is `{ "kind": "live-run", "journey": "<ID>", "harness": "claude-code" | "codex" | "cursor",
"passed": true }` or `{ "kind": "picture-compare", "row": "<ID>", "agrees": true }`.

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

`print` writes a feature with its acceptance lines and with the rows in its `bears`. Do not edit the
text between two marks. Write prose outside the marks, and do not state a decision there: a new
statement is a new row of the kind `assumption`.

## A build ticket

A build ticket is an issue with one line that starts with `Serves:`.

```md
Serves: TH-27, CM-12
```

- The ticket serves each ID of the line, and each acceptance line of a feature of the line.
- `print` adds a part `<!-- decisions:serves -->` with those rows to the body of an open ticket.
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
- Playwright lists the tags and the annotations and starts no app. It does not list a step. Thus the
  Scenario fails when the declared steps and the steps that ran are not the same.

## What the report shows

For each row, the first broken link of this chain:

1. **In a spec.** The part that fits the answer of a feature names it, and an **In** feature has an
   acceptance line. A different row is in a part, or a feature in a part has it in `bears`.
2. **In a build ticket.** A `Serves:` line names it. The script reads the open and the closed issues.
3. **In a merged pull request** that closes that ticket.
4. **A proof** of the kind that the row names.

A row with a proof of `none` is done at link 1. `report --spec` stops each row at link 1.

The report also shows these flags: a wrong link or a second row with one ID in the data; a `Serves:`
line with no ID or with an ID that no row has; a row that no feature has in `bears` and that is not a
`rule`; a prototype row of behaviour or state that no acceptance line cites; a prototype row of words
or layout with no picture compare that agrees; an open assumption; a journey whose features are all
merged and that has no live run that passed on one of the three Harnesses; and a printed view that
does not agree with its rows.

## The code

- `src/report.ts` holds the chain and the flags as functions of data. `src/printed-view.ts` holds the
  marks and the text of a view. Change a rule there, with a test in `report.test.ts`.
- `src/checkout.ts` and `src/github.ts` read the files, the Scenarios, Git, and GitHub.
- The script compares IDs and text. It does not judge the meaning of a text, and it makes no model call.
