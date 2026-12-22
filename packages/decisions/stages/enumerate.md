# Stage 1: enumerate

Read [common.md](common.md) first. You are the first agent of your area. You write no acceptance line and no spec file. Your work is the list that the next agents write from: **each behaviour that the maintainer decided for each feature of your area.** A behaviour that you do not find is lost.

## Task 1: read each file of `reads`, in full

`reads` is the closed list of the files that hold the behaviour of your area: the source of the reference, its user documents, the catalogs of the prototypes. Read each one in full. A file that you did not read in full is a line in your report.

- A file gives one row or more of your area, or it gets an entry in `noRow`.
- Each row that existed before this work and that comes from a file of `reads` (its `sources` has the file) is in the `bears` of a feature of your area, or it gets an entry in `notHere`. Read the words of each one. Do not decide by its ID prefix: a row of the Workflows prototype can put a rule on a thread surface.

## Task 2: for each In feature, read its sources

Work on one feature at a time. For each feature, read all of these:

1. The feature row and each row in its `bears`.
2. Each row anywhere in `docs/decisions/rows` that names the feature ID. Then search the rows by the subject of each control of the feature (the label of the button, the name of the setting, the name of the list), with `jq` and `test`. A row of a different area can decide a thing here: a Git setting can change what "Delete" does.
3. The inventory: the row of the feature in `t3code-feature-inventory-*.md`, the bullets about it in `feature-inventory-audit/*.md` (also under "Changed rows"), the notes, `feature-decisions*.md`, and its row in the table of the grill. Read each clause of each cell. A small clause ("one X can be exempt", "and Y") is a behaviour.
4. The user documents of the reference: each sentence about the feature, also in a table.
5. The source of the feature in the reference: the component, its menus and dialogs, the hook or store that it calls, and the server handler that does the work. Follow the calls to their end, also out of your `reads`.
6. The prototype component and its catalog, when a prototype has the surface. Read it before the reference: where the two differ, the prototype wins (CD-06).

From the source take, for each control and each handler:

- each control, its label, its tooltip, its key, and when it shows, hides or is disabled, with the words of the disabled reason;
- each state, each empty state, each loading state, each error state, with the exact words of each message, toast, dialog and button;
- each **side effect** of an action: what else changes (a second field that the handler clears, a list that the thing leaves, a process that stops);
- each **refusal**: a case in which the action does not happen, and what shows then;
- each **rule about when a thing does not happen** by itself (a guard in an automatic rule, an exempt case);
- the **reverse** action, a **second** use of the same action, and the state after a **restart**;
- the behaviour for each **sibling state** of the thing. For a thread: pinned, snoozed, settled, archived, unread, with no Project, the thread of a Run, a side chat, a Subagent thread. The thread of a Run is a thread: include it for each feature, also where the reference has no Runs;
- each **actor** and each **entry point**: the same act from the button, the menu, the key, the command palette, the drag, and from the agent through a Tool. A side effect of the act holds for each one, or a row says that it does not;
- each keyboard path, and what the focus does after the action;
- each **setting** that changes the behaviour, with its default (rule R1 of the feature decisions: when a behaviour is In, its setting is In);
- what the **agent** can do through a Tool for each thing that a person can do (rule R2), and the text that the agent reads as the description of the Tool. Compare with the `TO-` rows and with the tools of the reference.

## Task 3: decide where each behaviour goes

For each behaviour that you found, exactly one of these:

- **A row holds it.** Note the row ID. If the row is not in the `bears` of the feature, add it.
- **No row holds it, and it is in scope:** write a **reference row** (the form is in `common.md`). One behaviour in one row. Give the exact words of each label and message in quotation marks. Before you write "Cogwork has no …" from the reference, search the rows by the subject: a Cogwork row can give the thing.
- **No Scenario can reach it** ("What a Scenario can do"): a reference row with the proof `module-test`.
- **A row cuts it, and the row says so** (the row names the thing and says that Cogwork does not have it, or the feature that owns it has the answer Later, Never or Out): no row. Note the cut and the row that cuts it.
- **The rules of the sources do not decide it** (`common.md`, "The sources of truth"): an **assumption**.
- **It belongs to a feature of a different area:** a handoff (`common.md`, "The borders between the areas").

For rule R2, write for each feature either reference rows for what the agent can do through a Tool, or **one assumption** that lists the acts of a person in this feature for which Cogwork has no Tool.

Do not write a reference row for: a behaviour of a feature that is not In; a thing of the reference that the feature decisions put out of scope; an internal detail that a person and an agent cannot see.

## Task 4: check each reference row against the source

After you wrote the rows of a feature, open each link of each reference row again, and read the function. The row states what the code does: the same label, the same words, the same condition, the act that leads to it. Correct a row that states more or less than the code. A second agent checked this in the first run, and found one reference row in three wrong or incomplete.

## Task 5: link the rows of `rows`

For each ID in `rows` of your area record: read the row, then put its ID into the `bears` of each feature of your area that it bears on. A row bears on a feature when the agent that builds the feature needs the row to build it correctly. A row that bears on no feature of your area and on a feature of a different area is a line in your report. A row that bears on no feature stays for the write stage, which names it in a `rows` part.

## Write the enumeration file

Write `<scratch folder>/enumeration/<slug>.md` (not in the repo). For each feature, one table with a row for **each** behaviour that you found, also the ones that a row already holds:

`| # | behaviour (one sentence) | source (file and line, inventory cell, or row ID) | where it goes: row <ID> / RF <ID> / AS <ID> / cut by <ID> / handoff to <feature> |`

## Check and commit

```sh
pnpm exec oxfmt docs/decisions
pnpm decisions area <slug> --stage enumerate
```

You are done when it exits with 0. Then commit: `docs(spec): the reference rows of the <slug> area`.

## Report

1. For each feature: the count of behaviours found, and how many went to an existing row, a reference row, an assumption, a cut, a handoff.
2. The output of the check.
3. Each assumption: the ID and its words.
4. Each cut: the behaviour, and the row that cuts it with its sentence.
5. Each handoff, and each row of `rows` that bears on a feature of a different area.
6. Each row that looks wrong, old, or in contradiction with a different row (the two IDs and the two sentences).
7. Each file that you did not read in full, and why. Each file outside your `reads` that you read.
8. What was not clear in the briefs, and what you decided.
