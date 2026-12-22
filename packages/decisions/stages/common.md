# What each agent of an area must know

Cogwork is a desktop app in which a person talks to a coding agent (Claude Code, Codex or Cursor; each is a **Harness**) in a **thread**. The maintainer chose its features from the reference app **t3code**, and made about 5,000 planning decisions. Each decision is a **row** with an ID in `docs/decisions/rows/*.json`. A spec names rows and adds acceptance lines: the chat spec ([issue 1537](https://github.com/audio-dog/cogwork/issues/1537)) and the Workflows spec ([issue 1538](https://github.com/audio-dog/cogwork/issues/1538)). Later, agents that build with no person present get tickets that are cut from the spec. **No agent builds a thing that the spec does not hold.** The purpose of your work is that nothing is lost: each behaviour that the maintainer decided, each behaviour of the reference that Cogwork takes, each word, state, error and key.

An **area** is a set of features with the files that hold their behaviour. Its record is in `docs/decisions/areas/*.json`. Agents work on an area one after the other, each with its own brief in this folder: one enumerates, one writes, one audits, one fixes. The session that started you gives you your stage, the slug of your area, the path of your Git worktree, and the path of a scratch folder.

## Hard limits

- Work only in your worktree. Do not push. Do not open a pull request.
- Do not write to GitHub: no comment, no issue edit. Read with `gh` only.
- Do not run `pnpm decisions print`: it also writes issue bodies on GitHub.
- Do not start a dev server or the app (`pnpm dev`, `electron-vite dev`, a Scenario).
- Do not change the `words`, the `reason`, the `proof` or the `answer` of a row that existed before this work. A row that looks wrong goes into your report. The only key of such a row that you change is `bears` of a feature of your area.
- Do not write into the `bears` of a feature of a different area, and do not change the record of a different area. "The borders between the areas" below gives what you do in its place.
- A reference row or an assumption of your own area (an ID in the ranges of your area record) is work of this run, not a decision of the maintainer. When the source shows that its words or its reason are wrong, correct them, and list each correction in your report.

## Read first

1. `packages/decisions/AGENTS.md`: the keys of a row, the kinds, the marks of a spec file, an area record. `packages/decisions/src/row.ts` and `src/area.ts` are the schemas; a key that they do not have is an error.
2. Your area record. `features` are your features: the answer of each is in its row. `rows` are the rows that your area places and that no feature lists yet. `referenceIds` and `assumptionIds` are your ranges for new IDs. `reads` are the files that hold the behaviour of your features. You write `noRow`, `notHere` and `handoffs`.
3. `GLOSSARY-MAP.md` and the glossaries that it names. Use their terms. Do not make a new domain noun. **Project** replaces Workspace in new text (ADR 0049).

Find a row with `jq`, for example `jq -s 'add | map(select(.id=="CO-12"))' docs/decisions/rows/*.json`.

## The sources of truth

1. **The rows.** A row wins over each other source.
2. **The UI prototypes on `main`:** routes, components and stores named `*-prototype*` under `apps/desktop/src/renderer/src/`, their catalogs in `docs/research/*catalog*.md`, and `docs/spec/prototype-ui-parts-list*.md`.
3. **What the maintainer decided for each feature.** On the Git branch `origin/research/feature-inventory` (read with `git show origin/research/feature-inventory:<path>`): `docs/research/t3code-feature-inventory*.md`, `docs/research/feature-inventory-audit/*.md`, `docs/research/t3code-feature-inventory-notes.md`, and `docs/research/feature-decisions*.md`. The table of the grill that decided each feature: `gh api repos/audio-dog/cogwork/issues/comments/7597054697 --jq .body`, and the other comments of issue 1523.
4. **The reference.** `docs/decisions/reference/*.json` names each root: its name, the start of its links, and its checkout. A file in `reads` has the form `<root>:<path>`. t3code is at `.repos/t3code` of the main checkout (read only). A link to it has the form `<url of the root><path>#L<line>`. Open the file and read the function before you cite a line: a link to the wrong line is an error.

The maintainer set these rules for the sources (CD-04, CD-06, CD-07, CD-08). Apply them. Do not write an assumption for a case that a rule decides.

- **A row or the prototype states a behaviour, and the reference does a different thing:** the row or the prototype wins (CD-06). Write the line from the row. So open the prototype and its catalog before you write a reference row for a surface that has a prototype.
- **The rows and the prototype leave a detail of an In feature open:** Cogwork does it as the reference does (CD-07). Write a reference row.
- **A text that no row and no prototype gives** (a fault message, a tooltip, an empty state): the words of the reference, with "Cogwork" for the name of the reference app (CD-08).
- **A surface with no UI prototype** is built from the UI of the reference (CD-04). For such a surface the reference is the only source of the UI detail.
- An **assumption** is for what the rules do not decide: two rows contradict; a row and the prototype contradict; a row cuts a thing for a reason that is not true for this feature; a thing that only Cogwork has, and that no row and no prototype states.

## Language

Write each `words` value and all prose in ASD-STE100 Simplified Technical English: short sentences, active voice, one meaning for each word. The reader is the maintainer and, later, an agent with no other context. No "must" in a line or in prose. A `reason` gives the source of the row. It does not tell the history of this work.

## The kinds of row that an area writes

A file of rows is a JSON array, below 18,000 bytes. `ticket` is the number of the spec ticket. `system` is the system of the feature.

**A reference row** holds one behaviour of the reference that Cogwork takes and that no other row holds. The file is `docs/decisions/rows/<spec>-<slug>-reference-<n>.json`. The ID comes from `referenceIds`. Its `sources` has one link or more to a line of the reference that you opened.

```json
{
  "id": "RF-CO-1001",
  "ticket": 1537,
  "kind": "reference-item",
  "system": "chat",
  "words": "A paste of more than 20,000 characters into the composer becomes an attachment with the name \"Pasted text\", and the text does not go into the composer.",
  "reason": "The inventory row CO-02: \"a large paste becomes an attachment\". Read in source: `handlePaste`.",
  "sources": [
    "https://github.com/pingdotgg/t3code/blob/61ee644f16f36903f3091cf118d42aaf550bf101/apps/web/src/components/chat/Composer.tsx#L412"
  ],
  "proof": { "none": "an acceptance line cites it" }
}
```

A behaviour of the reference that no Scenario can reach is a reference row with the proof `module-test`, with its exact words. No acceptance line cites it. "What a Scenario can do" below gives which behaviour that is.

**An acceptance line** is one step that a Scenario does in the built app. The file is `docs/decisions/rows/<spec>-<slug>-<n>.json`. The ID is the ID of the feature and `.n`.

```json
{
  "id": "CO-02.3",
  "ticket": 1537,
  "kind": "acceptance-line",
  "system": "chat",
  "words": "A person pastes a text of 20,001 characters into the composer. The composer shows an attachment chip with the name \"Pasted text\", and the text field stays empty.",
  "sources": [],
  "proof": "scenario",
  "feature": "CO-02",
  "cites": ["RF-CO-1001"]
}
```

**An assumption** is a statement that the area needs, that no row holds, and that the rules above do not decide. The maintainer accepts or rejects each one. The file is `docs/decisions/rows/<spec>-<slug>-assumptions-<n>.json`. The ID comes from `assumptionIds`.

```json
{
  "id": "AS-301",
  "ticket": 1537,
  "kind": "assumption",
  "system": "chat",
  "words": "<the context in one sentence, with the IDs of the rows>. <the statement that the spec assumes>. The other choice: <the other choice>.",
  "reason": "<why this choice: the row that it follows, or the prototype>",
  "sources": [],
  "proof": "scenario",
  "state": "open"
}
```

`proof` of an assumption is the proof that would show it built: `scenario`, `harness-case`, `module-test`, `structure-check` or `document`. Before you write an assumption, search the assumptions in your worktree for the same question (`jq -s 'add | map(select(.kind=="assumption"))'`). If one covers it, put that ID into the `bears` of your feature, and write no second one.

Each reference row and each assumption is in the `bears` of each feature of your area that it bears on. Each row that a line cites is in the `bears` of the feature of the line. Add an ID at the end of a `bears` list; do not reorder a list.

## What a Scenario can do

A Scenario starts the built app on a new Data folder and drives its window. A line is a step of a Scenario, so its start and its result are things that a Scenario can reach and check.

A line can start from:

- an act of a person in the window: a click, a key, a text, a drag, a change of the window size;
- a turn of the fake Harness: it replays a Recording, so it can give a reply, a tool call, an approval request, a question, a plan, background work, a Subagent, an error of the Harness, a usage limit;
- a turn of the fake Harness that the Scenario holds at a marked message, so that the thread works, or a Tool call is open, until the Scenario lets the turn continue;
- data that exists before the step: threads, Projects, Runs, settings files in the Data folder, a file that a person edits by hand;
- the fake GitHub: a pull request that opens, merges or closes, a check, a comment;
- a file, a folder or a Git state in a Project folder on the disk;
- the clock: the Scenario moves the time of the instance forward;
- a restart of the app on the same Data folder.

A line can end in:

- a thing in the window: a part, a text, a state, the place of the focus;
- a file or a folder on the disk that the Scenario reads;
- a thing that the fake GitHub or the fake Harness got from Cogwork.

A line cannot start from a fault inside Cogwork ("Cogwork cannot store it", "the daemon does not answer"), from a second window, or from a state inside Cogwork that lasts for an instant between a click and its result ("Saving…", a button that is disabled during the call). It cannot end in a motion or in a time that a picture does not show.

- Such a behaviour of the reference is a reference row with the proof `module-test`.
- Such a behaviour of a prototype row that existed before this work goes into one assumption of the feature with the proof `module-test`. The assumption names the row in a key `cites` (an array of row IDs). The check then asks no line for the row.
- For a prototype row about motion, write the line for the state after the motion, and cite the row.

A line about a row of a list names where the row is: the list, or the shelf, and if the shelf is open or closed. A line that enters a state names the act that enters it, traced in the source from the act of the person to the state, and not only the code that draws the state.

## The borders between the areas

Other areas run at the same time, each in its own worktree. You do not see their new rows until the session merges the branches.

- **A file of the reference has one area that reads it.** Each reference row of your area has a link to a line of a file of your `reads`. You can read a file of a different area to follow a call. Do not write a row from it: that area writes the row and hands it to your feature. Name each such file in your report.
- **A handoff.** You found a behaviour in your files, and it belongs to a feature of a different area. Write the reference row with your ID, and add `{ "row": "<ID>", "to": "<feature ID>" }` to `handoffs` of your area record. The area of that feature lists the row and writes the line. The check of your area then asks nothing more for the row.
- **`notHere`.** A row that existed before this work comes from a file that you read (a catalog, a document), and it bears on no feature of your area. Add `{ "row": "<ID>", "reason": "<one sentence: what the row is about, and why no feature of the area needs it>" }`. Decide for each row: a row of a different prototype that puts a rule on a surface of your features bears on your feature.
- **`noRow`.** A file that you read holds no behaviour that a person or an agent can see. Add `{ "file": "<root>:<path>", "reason": "<what the file is>" }`.

## Check, commit and report

`pnpm decisions area <slug> --stage <enumerate | write | audit>` shows what your area lacks to complete the stage. Exit 0 is done. It reads only files. `pnpm decisions areas` shows the plan and the stage of each area.

Commit on your branch. The subject has the form `docs(spec): <what> of the <slug> area`, and the body has `Refs #<the spec ticket>`. The commit hooks pass only with no file above 20,000 bytes. Do not skip a hook. If a feature file `1523-features-*.json` grows above 18,000 bytes, move its last feature rows, whole and unchanged, into a new file with the next number.

Your final message is your report. It is all that the session sees. Label each claim: ran, read in source, or inference.
