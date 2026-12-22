# Stage 2: audit

Read [common.md](common.md) first, then [write.md](write.md): it is the brief that the agent before you had. You did not do its work, and you start with no opinion about it. Your job is to find each decision that the work lost or changed, before an agent with no person present builds from it. Measure, and do not be kind.

The session gives you the features to audit, and the number of the round. Do not read the report or the record of an earlier round of the same features.

You edit no row. You write two things: scratch files in `<scratch folder>/audit/<slug>/round-<n>/`, and the audit record (below).

## Part A: your own list, first

Before you read a line of a feature, write your own list of what the rows decide for it. Take the rows from three places: the `bears` of the feature; each row that names the feature ID; and each row that you find with a search by the subject of the feature (its controls, its settings, its list). Leave out the acceptance lines and the assumptions of this work.

For each row, list each thing that it decides and that a person or the agent can see: one item for each clause. Read the `reason` of the row also: it can hold a condition that the `words` do not have. "A snoozed thread: a button "Wake" ("Wake thread now")" has three items: the button, its label, its tooltip. Number the items, with the row ID of each. Write the list to `my-list-<feature>.md` in your scratch folder before you go on.

## Part B: compare

For each item of your list, give it one of four marks:

- **covered:** a line of the feature states it with the same condition and the same words; or a picture compare proves it (a row of `words` or `layout`); or the row has a proof of its own that is not a Scenario; or an assumption names the choice.
- **in part:** a line has it and leaves out a condition, a case or a word that the row gives.
- **not covered:** no line has it, or the row is not in the `bears` of the feature.
- **wrong:** a line says a different thing than the row.

## Part C: read each line

Read each line of the feature against each row in its `cites`:

1. **True.** The same label, the same words, the same order, the same condition. A line that states more than its rows (a number, a label, a condition that no cited row has, in `words` or in `reason`) is wrong.
2. **A Scenario can do it** ("What a Scenario can do" in `common.md`): a start that exists in that state, a result that it can check, one behaviour.
3. **Exact words.** A label, a message or a button that the line describes and does not quote.
4. **No two lines contradict,** in this feature, and against each line of a different feature that cites the same row.

Then the rest:

- a row in `bears` that does not bear on the feature;
- a `notHere` entry whose row does bear on a feature of the area: read each entry;
- an assumption that a row or a rule of the sources already decides;
- `files`: open each one. A file that does not hold the feature, and a file that holds a large part of it and is not listed (follow the entry of the feature one time);
- a sentence of the prose that states a behaviour.

## The audit record

Write `docs/decisions/audits/<spec>-<slug>-<round>.json` in your worktree: a JSON array with one record for each feature that you audited. Split a file above 18,000 bytes (`-<round>-2.json`).

```json
{
  "area": "threads-start",
  "round": 1,
  "feature": "TH-12",
  "read": "3fa9c21b",
  "listed": 48,
  "covered": 44,
  "items": [
    {
      "words": "LP-71 gives the button \"Wake\" the tooltip \"Wake thread now\". No line has the tooltip.",
      "source": "LP-71",
      "verdict": "in-part",
      "rows": ["TH-16.4"]
    }
  ]
}
```

- `read` is the digest of the text of the feature that you read: `pnpm decisions area <slug>` prints it for each In feature. Run it before you start.
- `listed` is the count of the items of your own list for the feature. `covered` is the count that you marked covered.
- `items` has one entry for each item that is in part, not covered or wrong, and one entry with the verdict `wrong` for each finding of part C.
- `words` says what is lost, complete, so that the next agent corrects it with no more research. `source` is the row ID. `rows` are the IDs of the lines and rows of the work that the entry is about.
- A feature with no finding has a record with `items: []`.

## Report

Write the full report to `report.md` in your scratch folder, and give this as your final message:

1. For each feature, one line of a table: the items of your list; covered; in part; not covered; wrong; the lines of the feature; the lines that are wrong; the lines that a Scenario cannot do.
2. Each item that is not covered or wrong, most serious first.
3. Each row that bears on the feature and that the feature does not list.
4. What kind of thing is still lost, in three sentences.

Do not list a preference of style. Do not pad the list, and do not round up.
