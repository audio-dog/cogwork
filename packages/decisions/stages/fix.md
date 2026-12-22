# Stage 4: fix

Read [common.md](common.md) first, then [write.md](write.md) for the form of a line and of a spec file. An auditor wrote the audit record `docs/decisions/audits/<spec>-<slug>-<round>*.json` and the report `<scratch folder>/audit/<slug>/round-<n>/report.md`. You resolve each item of the record.

## What to do

1. Read the report and the record in full.
2. Do not apply an item blind. For each one, open the source that the auditor gives (the row, or the file of the reference at the line) and read the function. In the first run, one correction of an auditor in eight was wrong in part.
3. **The source supports the item:** write or change the reference row, the line or the assumption (`common.md` and `write.md` give the forms). A new line takes the next free number of its feature. A new reference row and a new assumption take the next free ID of the ranges of your area record. Put each new row into the `bears` of its feature. When you remove an assumption or a reference row, take its ID out of each `bears` list and each `cites` list. Then add to the item:

   ```json
   "resolution": { "kind": "fixed", "rows": ["TH-04.31", "RF-TH-1088"] }
   ```

   `rows` are the IDs that now hold the behaviour. For a line that you removed, `rows` is empty.

4. **The source does not support the item**, or a rule of the sources decides it in the other direction: change nothing, and add to the item:

   ```json
   "resolution": { "kind": "rejected", "reason": "<what the source says, with the file and the line or the row ID>" }
   ```

5. Do not change the `words`, the `source`, the `verdict`, the counts or `read` of the record.
6. Add each new behaviour to the enumeration file `<scratch folder>/enumeration/<slug>.md`, with the mark "(added by the audit, round <n>)".

## Check and commit

```sh
pnpm exec oxfmt docs/decisions docs/spec
pnpm decisions area <slug> --stage write
pnpm decisions area <slug> --stage audit
```

The stage `write` exits with 0. The stage `audit` shows no item with no resolution. It shows each feature with a fixed item, and each feature whose text you changed: a new auditor reads that feature again in the next round. Commit: `docs(spec): the corrections of audit round <n> of the <slug> area`.

## Report

1. Counts: the items of the record by verdict, how many you fixed, how many you rejected.
2. Each item that you rejected, with what the source says.
3. The output of the two checks.
4. The counts of the area now: reference rows, acceptance lines, assumptions.
5. The features that need a next round.
