# Stage 2: write

Read [common.md](common.md) first. You are the second agent of your area. The first agent wrote the reference rows and some assumptions, and the file `<scratch folder>/enumeration/<slug>.md`, which lists each behaviour of each feature and where it went. Read that file in full. Your worktree holds the enumerate stage of each area: the session merged them.

When you find a behaviour that the enumeration does not have, add it: write the reference row or the assumption yourself, and add a row to the enumeration file with the mark "(added by the writer)".

## Task 1: take the handoffs

`pnpm decisions area <slug> --stage enumerate` lists each row that a different area hands to a feature of your area. For each one: open its source, put the row into the `bears` of the feature, and write its line in task 2. If the row does not bear on the feature, add it to `notHere` with the reason.

## Task 2: write the acceptance lines

For each In feature of your area, write the lines (the form is in `common.md`).

**Which rows get a line.** Each of these, when it is in the `bears` of the feature, is in the `cites` of one line or more **of that feature**:

- each reference row with the proof `none`;
- each prototype row with the aspect `behaviour` or `state`;
- each decision, inference or assumption with the proof `scenario`;
- each other row that decides a thing that a person does or sees.

A row with the aspect `words` or `layout` needs no line, but cite it where the line shows its words. A row about internals (storage, a protocol, a module) has its own proof and needs no line. A row that needs no line of this feature and does not bear on it comes out of its `bears`.

**The form of a line.**

- "A person does X. <The part of the window> shows Y." The first sentence can state what is true before the step: "A person clicks "Send" in a thread whose agent works." Name the part: the row, the menu, the dialog, the toast, the banner, the composer.
- For a thing that the agent does: "The agent calls the Tool `<name>` with <input>. <The part> shows Y." For a thing that happens with no act: "<The event>. <The part> shows Y."
- **One behaviour in one line.** Two results that a test checks one after the other are two lines.
- **Exact words.** Each label, menu item, tooltip, title, message, toast, dialog text and button name is in quotation marks, as the row or the reference gives it. Do not describe a text ("a toast that says that…").
- **A start and a result that a Scenario can reach** ("What a Scenario can do" in `common.md`). The start is a control that exists in that state: do not click a button that the row state does not show. Give the numbers that a test needs: "for 8 days", "at 16:30", "a title of 60 characters".
- `cites` has each row that is the source of the line. `sources` has a link to the reference only when a part of the line comes from the reference and from no row.

**For each feature, before you go to the next one, go through this list** and write the lines that are missing:

1. Each control: where it is, its label, when it shows, hides, or is disabled.
2. The main act and its result.
3. Each other way to do the same act: the menu, the key, the command palette, the drag, the Tool. Each side effect of the act holds for each way, with a line for each.
4. The reverse act.
5. A second use of the same act.
6. Each refusal, with its exact words, for each way to do the act.
7. Each side effect.
8. Each sibling state of the thing, with the thread of a Run.
9. The empty state and the loading state. A thing that does not show ("the row has no controls on hover") is a line too.
10. The result after a restart of the app.
11. The keyboard path and the place of the focus after the act.
12. Each setting that changes the behaviour: its default, and the behaviour with each value.
13. What the agent can do through a Tool, and the description of the Tool that the agent reads.

**What is not a line of your feature.**

- A step that needs a Workflow, a Trigger or a Park belongs to an automation feature (`AU-`) of the Workflows spec: write a handoff. A thread of a Run is data that exists before the step, so a line of a chat feature can start from it.
- A behaviour that sits between two features is written one time, in the feature of the act that the person does. If the other feature is in a different area, write a handoff.

## Task 3: write the assumptions

Write one more assumption for each of these, after you searched the assumptions in your worktree:

- two rows contradict: name the two, and assume the one that the newer source supports;
- a row says "the build must decide", "the spec must say", "not decided" or "open", and the reference and the prototype do not have the thing;
- a term that no glossary has, and that the lines need.

Do not write an assumption for a case that the rules of the sources decide (`common.md`), or for a choice that belongs to the agent that builds (a file name, a module shape, a key name in a settings file that no person types). An assumption that only says again what a row says is noise.

## Task 4: write the spec files

Write `docs/spec/<spec>/<slug>.md`, and `<slug>-2.md` and more when the area is large.

- A short start: what the area is, in three to six sentences.
- One part for each In feature, with one or two sentences before it that say what the feature is for:

  ```md
  <!-- decisions:features CO-02 -->
  <!-- decisions:end -->
  ```

- One part for the features that are not In: `<!-- decisions:out-of-scope CO-05, CO-06 -->` and the end mark.
- `rows` parts for the rows of `rows` in your area record that bear on no feature, with one line of reason in your report. A row whose words are "Replaced by X." goes into a `rows` part too, in a group at the end of the file.
- Leave each part empty between its two marks. Do not think about the size of a file: a later step lays the rows out.
- The prose states no decision and no behaviour. A sentence that says what the app does belongs in a row.

## Check and commit

```sh
pnpm exec oxfmt docs/decisions docs/spec
pnpm decisions area <slug> --stage write
```

You are done when it exits with 0. Commit: `docs(spec): the lines of the <slug> area`.

## Report

1. Counts for each feature: reference rows, prototype rows of behaviour or state, acceptance lines, assumptions.
2. The output of the check.
3. Each assumption that you wrote: the ID and its words.
4. Each behaviour that you added to the enumeration.
5. Each row that bears on no feature, with the reason. Each row that you took out of a `bears`, with the reason.
6. Each handoff that you took, and each handoff that you wrote.
7. Each row that looks wrong, old, or in contradiction with a different row.
8. For each feature, each item of the list of 13 for which you wrote no line, and why.
9. What was not clear in the briefs, and what you decided.
