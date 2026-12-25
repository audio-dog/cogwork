# What each agent of an area must know

Cogwork is a desktop app in which a person talks to a coding agent (Claude Code, Codex or Cursor; each is a **Harness**) in a **thread**. The maintainer chose its features from the reference app **t3code**, and made about 5,000 planning decisions. Each decision is a **row** with an ID in `docs/decisions/rows/*.json`. A spec names rows and adds acceptance lines: the chat spec ([issue 1537](https://github.com/audio-dog/cogwork/issues/1537)) and the Workflows spec ([issue 1538](https://github.com/audio-dog/cogwork/issues/1538)). Later, each row goes into a build ticket, and an agent builds the ticket with no person present.

**The purpose of your work: no decision of the maintainer is lost on the way from its row to a ticket.** In earlier attempts, a decision that no spec named got no ticket, and no agent built it. So each row reaches each feature that it bears on, and each row that a person can see gets an acceptance line that states it in full.

Your work is not a copy of t3code. A ticket holds three things:

1. **The decisions:** each row that bears on the feature, with its words. The script prints them. You link them.
2. **What the feature is:** `does` of the feature row, the sentence of the feature inventory. It is there already.
3. **Where t3code has it:** `files` of the feature row. The agent that builds reads those files, and builds as they do where no row decides (CD-07). You name the files. You do not describe them.

An **area** is a set of features. Its record is in `docs/decisions/areas/*.json`. Keep each entry of `notHere` and `toOthers` on one line of the file: the commit hook permits 20,000 bytes, and `oxfmt` keeps the form. A record that grows above the limit continues in a second file, `<spec>-<slug>-2.json`: the same `slug`, `spec`, `about` and `assumptionIds`, and the next entries of the lists. The script reads the two as one record. Agents work on an area one after the other, each with its own brief in this folder: one writes, one audits, one fixes. The session that started you gives you your stage, the slug of your area, the path of your Git worktree, and the path of a scratch folder.

## Hard limits

- Work only in your worktree. Do not push. Do not open a pull request.
- Do not write to GitHub: no comment, no issue edit. Read with `gh` only.
- Do not run `pnpm decisions print` with no `--drafts`: it writes issue bodies on GitHub.
- Do not start a dev server or the app (`pnpm dev`, `electron-vite dev`, a Scenario).
- Do not change the `words`, the `reason`, the `proof` or the `answer` of a row that existed before this work. A row that looks wrong goes into your report. The keys of such a row that you change are `bears` and `files` of a feature of your area.
- Do not write into the `bears` of a feature of a different area, and do not change the record of a different area. A row that bears on a feature of a different area goes into `toOthers` of your area record ("`notHere` and `toOthers`" below).
- An assumption of your own area (an ID in `assumptionIds` of your area record) is work of this run, not a decision of the maintainer. You can correct it.

## Read first

1. `packages/decisions/AGENTS.md`: the keys of a row, the kinds, the marks of a spec file, an area record. `packages/decisions/src/row.ts` and `src/area.ts` are the schemas; a key that they do not have is an error.
2. Your area record. `features` are your features: the answer of each is in its row. `rows` are the rows that your area places and that no feature lists yet. `assumptionIds` is your range for new IDs. `reads` are the sources (a catalog, a comment of a grill) whose rows your area places, each one. You write `notHere` and `toOthers`.
3. `GLOSSARY-MAP.md` and the glossaries that it names. Use their terms. Do not make a new domain noun. **Project** replaces Workspace in new text (ADR 0049).

Find a row with `jq`, for example `jq -s 'add | map(select(.id=="CO-12"))' docs/decisions/rows/*.json`.

## The sources of truth

1. **The rows.** A row wins over each other source.
2. **The UI prototypes on `main`:** routes, components and stores named `*-prototype*` under `apps/desktop/src/renderer/src/`, their catalogs in `docs/research/*catalog*.md`, and `docs/spec/prototype-ui-parts-list*.md`. The rows of the kind `prototype-item` hold them.
3. **The feature inventory**, on the Git branch `origin/research/feature-inventory` (read with `git show origin/research/feature-inventory:<path>`): `docs/research/t3code-feature-inventory*.md` and `docs/research/feature-inventory-audit/*.md`. `does` and `files` of a feature row come from it.
4. **t3code** at `.repos/t3code` of the main checkout (read only). A link to it has the form `https://github.com/pingdotgg/t3code/blob/61ee644f16f36903f3091cf118d42aaf550bf101/<path>#L<line>`.

The maintainer set these rules (CD-04, CD-06, CD-07, CD-08). The script prints them into each ticket. Apply them, and write no assumption for a case that a rule decides.

- **A row or the prototype states a behaviour, and t3code does a different thing:** the row or the prototype wins (CD-06).
- **The rows and the prototype leave a detail open:** Cogwork does it as t3code does (CD-07). You write nothing for it: the ticket names the files.
- **A text that no row and no prototype gives:** the words of t3code, with "Cogwork" for the name of the app (CD-08).
- **A surface with no UI prototype** is built from the UI of t3code (CD-04). Only for such a surface, you write the controls, the words and the states of the t3code UI as acceptance lines ([write.md](write.md), task 4).
- An **assumption** is for what the rules do not decide: two rows contradict; a row and the prototype contradict; a row cuts a thing for a reason that is not true for this feature; a thing that only Cogwork has, and that no row states.

## Language

Write each `words` value and all prose in ASD-STE100 Simplified Technical English: short sentences, active voice, one meaning for each word. The reader is the maintainer and, later, an agent with no other context. No "must" in a line or in prose. A `reason` gives the source of the row. It does not tell the history of this work.

## The kinds of row that an area writes

A file of rows is a JSON array, below 18,000 bytes. `ticket` is the number of the spec ticket. `system` is the system of the feature.

**An acceptance line** is one step that a Scenario does in the built app. The file is `docs/decisions/rows/<spec>-<slug>-<n>.json`. The ID is the ID of the feature and `.n`.

```json
{
  "id": "TH-12.3",
  "ticket": 1537,
  "kind": "acceptance-line",
  "system": "chat",
  "words": "A person presses F2 on a thread row in the sidebar. The title of the row becomes a text field with the title in it, and the keyboard focus is in the field.",
  "sources": [],
  "proof": "scenario",
  "feature": "TH-12",
  "cites": ["LP-44"]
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

`proof` of an assumption is the proof that would show it built: `scenario`, `harness-case`, `module-test`, `structure-check` or `document`. Before you write an assumption, search the assumptions in your worktree for the same question. If one covers it, put that ID into the `bears` of your feature.

Each assumption is in the `bears` of each feature of your area that it bears on. Each row that a line cites is in the `bears` of the feature of the line. Add an ID at the end of a `bears` list; do not reorder a list.

## What a Scenario can do

A Scenario starts the built app on a new Data folder and drives its window. A line is a step of a Scenario, so its start and its result are things that a Scenario can reach and check.

The list below is what the build gives a Scenario, and not what `packages/scenarios` has today. The rows of the area `verification-proof` hold each ability (its section "What a Scenario can do"), and a ticket builds each one before the tickets that use it. When a line of your area needs a thing that is not in the list, say so in your report: it becomes a row of that area.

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

- A prototype row of behaviour or state that no Scenario can reach goes into one assumption of the feature with the proof `module-test`. The assumption names the row in a key `cites` (an array of row IDs). The check then asks no line for the row.
- For a prototype row about motion, write the line for the state after the motion, and cite the row.

A line about a row of a list names where the row is: the list, or the shelf, and if the shelf is open or closed. The start of a line is a control that exists in that state.

## `notHere` and `toOthers`

The check lists each row that comes from a source of `reads`, and each row whose words name a feature of your area, when no feature of your area has it in `bears`. Read the words of each one. Do not decide by its ID prefix: a row of the Workflows prototype can put a rule on a thread surface. Then link it, or add `{ "row": "<ID>", "reason": "<one sentence: what the row is about, and why no feature of the area needs it>" }` to `notHere` of your area record.

A row can bear on a feature of a different area: a row of your `rows`, a row of a source of `reads`, or a row that your feature lists and that a second feature also needs. For each such feature that does not list the row, add `{ "row": "<ID>", "feature": "<feature ID>" }` to `toOthers`. A row of `toOthers` is placed: it needs no `notHere` entry. The check of that area then lists the row, and its agent links it and writes the line. When the row does not bear on that feature, its agent adds or changes the `notHere` entry, and the reason names the feature: "Not TH-08: the row is about the motion of one row". A `notHere` reason that does not name the feature does not answer. A row of your `rows` that you give to a different area needs no `rows` part: a `rows` part brings no row into the ticket of a feature.

## Check, commit and report

`pnpm decisions area <slug> --stage <link | write | audit | tickets>` shows what your area lacks to complete the stage. Exit 0 is done. It reads only files.

Commit on your branch. The subject has the form `docs(spec): <what> of the <slug> area`, and the body has `Refs #<the spec ticket>`. The commit hooks pass only with no file above 20,000 bytes. Do not skip a hook. If a feature file `1523-features-*.json` grows above 18,000 bytes, move its last feature rows, whole and unchanged, into a new file with the next number.

Your final message is your report. It is all that the session sees. Label each claim: ran, read in source, or inference.
