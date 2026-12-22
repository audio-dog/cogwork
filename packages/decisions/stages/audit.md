# Stage 3: audit

Read [common.md](common.md) first, then [enumerate.md](enumerate.md) and [write.md](write.md): they are the instructions that the agents before you had. You did not do their work, and you start with no opinion about it. Your job is to find what they missed or got wrong, before agents with no person present build from it. Measure, and do not be kind.

The session gives you the features to audit, and the number of the round. Do not read the report or the record of an earlier round of the same features, and do not read the enumeration file before part B.

You edit no row. You write two things: scratch files in `<scratch folder>/audit/<slug>/round-<n>/`, and the audit record (below).

## Part A: your own list, first

Before you read a line, a reference row or an assumption of a feature, write your own list of each behaviour that the maintainer decided for the feature, from the sources that `enumerate.md` names: the rows that existed before this work (in the `bears` of the feature, and each row that names the feature or its subject; leave out the rows with an ID in the ranges of an area record), the inventory and the grill table, the user documents of the reference, the source of the feature read in full (the component, its menus and dialogs, the hooks and stores, and the server handler to its end), and the prototype component with its catalog. Take what `enumerate.md` lists: each control with its label, tooltip and key; each state, empty state and error with its exact words; each side effect; each refusal; each rule about when a thing does not happen; the reverse, a second use, the state after a restart; the sibling states, with the thread of a Run; each actor and each entry point; the keyboard path and the focus; each setting with its default; what the agent can do through a Tool, and the description of the Tool.

Number the items. Write the list to `my-list-<feature>.md` in your scratch folder before you go on.

## Part B: compare

For each item of your list, find what covers it in the work, and give it one of four marks:

- **covered:** a line states it with the same condition and the same words; or an assumption decides it or names it as a choice; or a reference row with the proof `module-test` holds it; or a row that existed before says that Cogwork does not have it.
- **in part:** a line has it and leaves out a condition, a case, an entry point or a word that your source gives.
- **not covered:** nothing has it.
- **wrong:** the work says a different thing than the source, and no rule of the sources (`common.md`) and no assumption supports the choice.

## Part C: read each line

Read each line of the feature, also the ones that your list did not lead you to:

1. **True.** Read the line against each row in its `cites`: the same label, the same words, the same order, the same condition. For each line with a link to the reference: open the file at the line, read the function, and check that the code does what the line says.
2. **A Scenario can do it** ("What a Scenario can do" in `common.md`): a start that exists in that state, a result that it can check, one behaviour.
3. **Exact words.** A label, a message or a button that the line describes and does not quote.
4. **No two lines contradict,** in this feature, and against each line of a different feature that cites the same row.
5. **Each state has a way out.** For each state that a line enters, a line says when it ends.

Then the rest: a row in `bears` that does not bear on the feature; a `notHere` entry whose row does bear on a feature of the area; a `noRow` file that holds a behaviour; an assumption that a row or a rule of the sources already decides; a sentence of the prose that states a behaviour.

Open the source yourself for each item that you mark "not covered" or "wrong", and for each false line. A finding that rests only on the read of a subagent is not a finding.

## The audit record

Write `docs/decisions/audits/<spec>-<slug>-<round>.json` in your worktree: a JSON array with one record for each feature that you audited. Split a file above 18,000 bytes (`-<round>-2.json`).

```json
{
  "area": "threads-start",
  "round": 1,
  "feature": "TH-04",
  "read": "3fa9c21b",
  "listed": 48,
  "covered": 44,
  "items": [
    {
      "words": "Escape in the title field leaves the edit and keeps the old title.",
      "source": "https://github.com/pingdotgg/t3code/blob/61ee644f16f36903f3091cf118d42aaf550bf101/apps/web/src/components/Sidebar.tsx#L512",
      "verdict": "not-covered",
      "rows": []
    }
  ]
}
```

- `read` is the digest of the text of the feature that you read: `pnpm decisions area <slug>` prints it for each In feature. Run it before you start. The check asks for a new round when the text changes after your round.
- `listed` is the count of the items of your own list for the feature. `covered` is the count that you marked covered.
- `items` has one entry for each item that is in part, not covered or wrong, and one entry with the verdict `wrong` for each line of part C that is false or that a Scenario cannot do.
- `words` is the behaviour as the source gives it, complete, so that the next agent writes the row with no more research. `source` is the link to the line of the reference, or a row ID with its sentence. `rows` are the IDs of the lines and rows of the work that the entry is about.
- A feature with no finding has a record with `items: []`.

## Report

Write the full report to `report.md` in your scratch folder, and give this as your final message:

1. For each feature, one line of a table: the items of your list; covered; in part; not covered; wrong; the lines of the feature; the lines that are false; the lines that a Scenario cannot do.
2. Each item that is not covered or wrong, and each false line, most serious first.
3. What kind of thing is still lost, in three sentences.

Do not list a preference of style. Do not pad the list, and do not round up. A finding is a thing that a builder would not build, or would build wrong, or that a test could not check.
