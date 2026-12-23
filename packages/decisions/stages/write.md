# Stage 1: link and write

Read [common.md](common.md) first. You are the first agent of your area. You do five tasks for each feature of your area.

## Task 1: link the rows

A row bears on a feature when the agent that builds the feature needs the row to build it correctly. Put each such row into the `bears` of the feature. Find the rows in five ways:

1. **`rows` of your area record:** the rows that no feature lists yet. Read each one, and link it to each feature of your area that it bears on. A row of `rows` that bears on no feature stays for task 5.
2. **The sources of `reads`:** `pnpm decisions area <slug> --stage link` lists each row of those sources that no feature of your area lists. Link it, hand it to a feature of a different area with `toOthers`, or add it to `notHere` with a reason.
3. **A row that names your feature:** the same check lists each row whose words name a feature ID of your area. Link it, or add it to `notHere`.
4. **A row of a different area that decides a thing here.** Search the rows by the subject of each control of the feature: the label of the button, the name of the setting, the name of the list (`jq` with `test`). A Git setting can change what "Delete" does. A row of the Runs page can put a word on a thread row.

5. **The twin of a feature.** After the four searches, go through the rows from the other side. For each row in the `bears` of a feature of your area, ask if a second feature needs it: the same act by a different actor (a person, the agent through a Tool, an automatic rule), the reverse act, the act next to it (archive and delete, settle and snooze), and the same part in a second view. In the first run, most of the rows that an audit still found were of this kind: a rule on Settle that the automatic settlement also needs, a rule on Archive that Delete also needs.

A row that bears on a feature of a different area, which that feature does not list, goes into `toOthers` of your area record (`common.md`).

## Task 2: make `files` complete

`files` of a feature are the files of t3code that the agent who builds reads. The inventory gave the files where the feature starts. For each In feature:

1. Open each file of `files`. Remove a file that does not hold the feature.
2. Follow the feature from its entry: the component, its menus and dialogs, the hook or the store that it calls, the server handler that does the work. Add each file that holds a part of the feature. A feature has 3 to 12 files in most cases.
3. Do not write what the files do. Do not add a test file, a type file with no logic, or a file that only passes the call on.

A feature that t3code does not have (only Cogwork has it) has no `files`.

## Task 3: write the acceptance lines for the rows

For each In feature, write the lines (the form is in `common.md`). A line states what a row decides. It does not state what t3code does.

**Which rows get a line.** Each of these, when it is in the `bears` of the feature, is in the `cites` of one line or more **of that feature**:

- each prototype row with the aspect `behaviour` or `state`;
- each decision, inference or assumption with the proof `scenario`;
- each other row that decides a thing that a person does or sees in this feature.

A row can decide more than one thing. Read each clause of the row, and write a line for each clause that a person can see: each control, each label, each state, each refusal, each number.

A row with the aspect `words` or `layout` needs no line: a picture compare proves it. Cite it where a line shows its words. A row about internals (storage, a protocol, a module) has its own proof and needs no line. A row that does not bear on the feature comes out of its `bears`.

**The main act.** Each In feature has one line or more for its main act, also when no row states it. The source of such a line is `does` of the feature: put the link of the feature inventory into `sources`.

**The form of a line.**

- "A person does X. <The part of the window> shows Y." The first sentence can state what is true before the step. Name the part: the row, the menu, the dialog, the toast, the banner, the composer.
- For a thing that the agent does: "The agent calls the Tool `<name>` with <input>. <The part> shows Y." For a thing that happens with no act: "<The event>. <The part> shows Y."
- **One behaviour in one line.** Two results that a test checks one after the other are two lines.
- **Exact words.** Each label, menu item, tooltip, title, message and button name is in quotation marks, as the row gives it. Do not describe a text ("a toast that says that…").
- **A start and a result that a Scenario can reach** ("What a Scenario can do" in `common.md`). Give the numbers that a test needs: "for 8 days", "at 16:30".
- **The special case that the row names.** When a row names a case on purpose (a limit, an empty value, the same value two times, one message of one line), the line uses that case. A line with the usual case passes also with the defect that the row prevents.
- **The same words as the row.** Do not add a condition, a number or a label that the row does not have. When the line needs one and no row gives it, the rules of the sources decide (`common.md`): then the line does not state it, and the agent who builds takes it from t3code.
- `cites` has each row that is the source of the line.

**What is not a line of your feature.**

- A step that needs a Workflow, a Trigger or a Park belongs to an automation feature (`AU-`) of the Workflows spec. A thread of a Run is data that exists before the step, so a line of a chat feature can start from it.
- A behaviour that sits between two features: write it one time, in the feature of the act that the person does.

## Task 4: a surface with no UI prototype (CD-04)

A feature whose surface has no prototype row and no prototype component gets its UI from t3code. Only for such a feature, write one line for each control, each label and each state of its t3code UI: what shows, with its exact words, and what a click or a key does in the window. Put the link to the line of the t3code source into `sources`. Do not write lines for the logic of the server. Name each such feature in your report.

## Task 5: the assumptions and the spec file

Write an assumption for each of these, after you searched the assumptions in your worktree:

- two rows contradict: name the two, and assume the one that the newer source supports;
- a row and the prototype contradict;
- a row says "the build decides", "the spec says", "not decided" or "open", and t3code does not have the thing;
- a thing that only Cogwork has, that the feature needs, and that no row states.

Do not write an assumption for a case that the rules of the sources decide, or for a choice that belongs to the agent who builds (a file name, a module shape).

Write `docs/spec/<spec>/<slug>.md`:

- A short start: what the area is, in three to six sentences.
- One part for each In feature, with one or two sentences before it that say what the feature is for:

  ```md
  <!-- decisions:features TH-12 -->
  <!-- decisions:end -->
  ```

- One part for the features that are not In: `<!-- decisions:out-of-scope TH-05, TH-06 -->` and the end mark.
- `rows` parts for the rows of `rows` in your area record that bear on no feature of any area, with one line of reason in your report.
- Leave each part empty between its two marks. The prose states no decision and no behaviour.

## An area with no feature

An area with no feature places rows: the rows of the storage, of the proof, of the deletion list. Tasks 2 to 4 do not apply. For each row of `rows` in your record, and for each row that the link check lists:

1. **It bears on a feature** (the agent that builds the feature needs it): add it to `toOthers` with that feature. Search the features by the subject of the row, in each area and outside the areas.
2. **It bears on no feature** (a rule of how the product is built, tested or stored; a fact of a tool): it stays in `rows`, and a `rows` part of your spec file names it. A row can be in `rows` and in `toOthers`: then it is in your `rows` part, and the feature lists it later.
3. **It is not the work of this area:** `notHere`, with the reason.

You can take a row that is in no `rows` and in no source of `reads` when its subject is the subject of your area and no feature lists it: add it to `rows`, and name it in your report, because the plan of the areas did not give it to you.

The spec file has one section for each subject, with a short prose and a `rows` part. Split it into `<slug>-2.md` and so on, so that each file with its printed text is below 20,000 bytes: an area with no feature commits its files with the printed text. Where the rows do not decide a thing that a builder needs (an ability of a test tool, a limit, a name), write an assumption (task 5).

The report of such an area gives: the count of rows in `rows` parts, each `toOthers` entry that you are not sure of, each `notHere` entry, each row that you took from outside your record, and each assumption.

## Check and commit

```sh
pnpm exec oxfmt <each data file and each spec file that you changed>
pnpm decisions area <slug> --stage write
```

You are done when it exits with 0. Commit: `docs(spec): the links and the lines of the <slug> area`.

## Report

1. Counts for each feature: rows in `bears`, files, acceptance lines, assumptions.
2. The output of the check.
3. Each assumption: the ID and its words.
4. The count of the entries of `toOthers`, and each one that you were not sure of.
5. Each row that bears on no feature, with the reason. Each `notHere` entry that you were not sure of.
6. Each feature of task 4.
7. Each row that looks wrong, old, or in contradiction with a different row (the two IDs and the two sentences).
8. What was not clear in the briefs, and what you decided.
