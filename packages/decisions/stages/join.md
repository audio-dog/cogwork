# Stage 5: join the areas

Read [common.md](common.md) first, then [write.md](write.md) for the form of a line. The areas of a spec were written at the same time, each in its own Git worktree, and each through the stages enumerate, write, audit and fix. The session merged the branches into one branch. You make the result one consistent whole. The session gives you the areas that you join.

You can change each row that this work wrote: each reference row, each acceptance line, each assumption with an ID in a range of an area record. Do not change the `words`, the `reason`, the `proof` or the `answer` of a row that existed before; `bears` of a feature you can change.

## What to do

1. **One row for one behaviour.** Search the reference rows of all areas for the same control, the same label, the same source file and line. For each pair: open the source, then keep one row. Keep the row of the area that owns the feature of the behaviour; if the two rows differ, correct the kept row from the source. Change each `cites` and each `bears` from the removed ID to the kept ID, and remove the other row. When a reference row of one area and an assumption of a different area are about one thing, the rules of the sources (`common.md`) decide which it is.

2. **One assumption for one question.** Compare the assumptions of all areas. For two that are about the same question: keep one, with the features of both, and change each `cites` and `bears`. For two that take opposite choices: make one assumption that states the choice that the sources support best and the other choice, and change the lines of both areas so that each line agrees with the kept choice. Do not turn an assumption into a statement of fact: only a row, a rule of the sources or the maintainer decides it. List each assumption that you removed because a rule decides it.

3. **One line for one behaviour.** Find the lines that say the same step in two features (search the lines that cite the same row). A behaviour that sits between two features is written one time, in the feature of the act that the person does. Remove the second line, but only when each row in its `cites` still has a line of each feature that lists it.

4. **No two lines contradict.** A line of one area that contradicts a line, an assumption or a row of a different area: open the source and correct it.

5. **Each area is still closed.** Run the checks below. A row that now has no line of a feature that lists it gets the line, or comes out of that `bears` with a reason.

## Check

```sh
pnpm exec oxfmt docs/decisions docs/spec
pnpm decisions areas
pnpm decisions report --spec <spec>
```

You are done when `pnpm decisions area <slug> --stage write` exits with 0 for each area that you join, and the report has no section "The data of a row is wrong". `pnpm decisions area <slug> --stage audit` then shows each feature whose text you changed after its last audit round. That is expected: a new auditor reads those features again. List them in your report.

Commit in steps, one commit for each of the steps 1 to 5: `docs(spec): join the <name> areas, <step>`, body `Refs #<the spec ticket>`.

## Report

1. Counts for each step: pairs of rows joined (each pair and the ID that stays); assumptions joined; opposite assumptions made one (each, with the choice that stays and the evidence); lines removed as a second copy; contradictions corrected.
2. Each thing that you could not decide from the sources: the two IDs, the two sentences, and what the maintainer must answer.
3. The output of the checks, and the counts now: reference rows, acceptance lines, assumptions.
4. The features that you changed after their last audit round.
5. The open assumptions in classes, with the count and the IDs of each class: two rows contradict; a row and the prototype contradict; a thing that only Cogwork has; the acts with no Tool; each other open choice.
