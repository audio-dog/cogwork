# Write a spec

The procedure for the two spec tickets: [Write the chat spec](https://github.com/audio-dog/cogwork/issues/1537)
and [Write the Workflows spec](https://github.com/audio-dog/cogwork/issues/1538). It replaces `/to-spec`
for them. Read [AGENTS.md](AGENTS.md) first: it gives the words row, proof and printed view, the keys of
a row, the marks of a spec file, and the commands.

This file is temporary. It goes with this package (AGENTS.md, "This package is temporary"). The spec
folders that it makes stay as the record of what was decided.

## What a spec is

A spec is a folder of Markdown files: `docs/spec/chat` or `docs/spec/workflows`, one file for each area
(DC-05). A spec file names rows between marks, and `pnpm decisions print` writes their words there
(DC-02). The prose outside the marks explains and connects. It does not use "must", and it states no
decision: a statement that no row holds becomes a row of the kind `assumption` (DC-04).

| File               | Holds                                                                                                                                                                             |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `<area>.md`        | The **In** features of the area in a `features` part, its Later, Never and Out (map) features in an `out-of-scope` part, and its rules in a `rows` part.                          |
| `journeys.md`      | The journeys of the spec in a `rows` part (DC-09).                                                                                                                                |
| `deletion-list.md` | A link to `docs/spec/rework-deletion-list.md`, and the deletion rows of the spec in a `rows` part.                                                                                |
| `domain-model.md`  | The terms that the spec uses, with a link to the glossary or the ADR that defines each one. It does not copy a glossary. A new term is an assumption of the feature that uses it. |

The commit hook refuses a file of more than 20,000 bytes, and `print` writes the full words of each
row. Split a large file: `<area>-2.md`, `<spec>-<area>-2.json`. The script reads each file that is
directly in the folder.

A feature can be too large for one file. `print` writes each acceptance line and each row of its
`bears`. Keep the feature in its `features` part. Name its lines and rows in `rows` parts of the next
files (`<area>-2.md`). AGENTS.md, "A spec file", gives what `print` then writes. A row that two
features list can go into one `rows` part. The spec then holds its words one time. A deletion row in
`deletion-list.md` follows the same rule: its words are there, and its feature shows its ID.

The build order is not a file of the spec. The blocking edges of the ticket split give it, and the
maintainer approves them there ([split-into-tickets.md](split-into-tickets.md)).

## Where a row goes

- **The rows that a feature must list.** The `unlisted` flag reports each row of the kinds `decision`,
  `inference`, `finding`, `prototype-item` and `assumption` that no feature has in `bears`, whatever
  its state. So each such row is in the `bears` of each feature that it bears on. A row that bears on
  no feature goes into the `rows` part of the spec file of its area, and step 5 lists it for the
  maintainer. The flag does not report a row that a `rows` part names.
- **A deletion row** is in the `bears` of the feature whose build takes the job of the system, or
  removes its last user.
- **A `rule`** is a rule for each ticket, and `print` writes it into each build ticket. Place it once,
  in the spec that is written first. The report accepts it there for the two specs.
- **The temporary tools (DS-22 of [#1768](https://github.com/audio-dog/cogwork/issues/1768#issuecomment-7852699505)).**
  The deletion list of each spec names `packages/decisions`, the CI job `decisions`, and the parts of
  `packages/scenarios` that exist for the script. AGENTS.md, "This package is temporary", lists them.
  The last build ticket of the rework removes them.

## What the spec carries, and what it leaves to the ticket

The purpose of a spec is that no decision of the maintainer is lost on the way from its row to a build
ticket. A decision that no spec names gets no ticket, and no agent builds it. The spec is not a copy of
t3code. A feature has three things, and the script prints each one into its ticket:

| Thing                        | Where it is                                       | Who writes it                                              |
| ---------------------------- | ------------------------------------------------- | ---------------------------------------------------------- |
| The decisions                | The rows in the `bears` of the feature            | The area agent links them, and writes a line for each one  |
| What the feature is          | `does` of the feature row: the inventory sentence | It is in the data                                          |
| Where t3code has the feature | `files` of the feature row                        | The area agent names the files, and does not describe them |

[build-a-ticket.md](build-a-ticket.md) makes the agent that builds say, for each file, what it took.

Each step closes a loss with a list that the script can test:

| The list is closed when                                                                                     | The command                                                    |
| ----------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| Each row is in the spec.                                                                                    | `pnpm decisions report --spec <spec>`                          |
| Each feature has one area, and each row that no feature lists has one area.                                 | `pnpm decisions areas`                                         |
| The area placed each row of each source that it reads, and each row that names one of its features.         | `pnpm decisions area <slug> --stage link`                      |
| Each row that a feature lists and that a Scenario shows has a line of that feature. Each line has a source. | `pnpm decisions area <slug> --stage write`                     |
| An auditor that made its own list first read the text of each In feature as it is now, and found no loss.   | `pnpm decisions area <slug> --stage audit`                     |
| A ticket serves each row of the area. No ticket is too large for an issue.                                  | `pnpm decisions area <slug> --stage tickets --drafts <folder>` |

AGENTS.md, "An area", gives the data files of the areas and of the audits.

## The rules of the sources

The maintainer set these rules, so that an agent does not ask the same question for each feature. They
are rows of the kind `rule`, so `print` writes them into each build ticket.

- **CD-06.** A row or the UI prototype states a behaviour, and t3code does a different thing: the row or
  the prototype wins.
- **CD-07.** The rows and the prototype leave a detail of an In feature open: Cogwork does it as t3code
  does.
- **CD-08.** A text that no row and no prototype gives has the words of t3code, with "Cogwork" for the
  name of the app.
- **CD-04.** A surface with no UI prototype is built from the UI of t3code. Only for such a surface,
  the spec holds the controls, the words and the states of the t3code UI as acceptance lines.

An assumption stays for what the rules do not decide: two rows contradict, a row and the prototype
contradict, or only Cogwork has the thing.

## The agents

The session that runs the procedure plans the areas, starts the agents, merges the branches, and reads
each report. It runs on the strongest model. Each agent of a stage is a new agent with no view of the
session.

| Agent | Model                                                        | Why                                                                                        |
| ----- | ------------------------------------------------------------ | ------------------------------------------------------------------------------------------ |
| Write | A model below the strongest.                                 | The rows and the lines are both text in the repository.                                    |
| Audit | A different model than the writer, and a new one each round. | Three models read the same four features: two models shared only 2 to 4 of 11 to 13 finds. |
| Fix   | The model of the writer.                                     | It reads the row of each item before it changes a line.                                    |
| Join  | The strongest model.                                         | It decides between the rows of two areas.                                                  |

One audit round does not find each loss. So the rounds of step 4 continue until a round finds nothing
to fix.

## Steps

### 1. Check the start

The data files of [Build the data files of the decisions](https://github.com/audio-dog/cogwork/issues/1769)
are on `main`. Each feature row that the feature inventory has holds `does` and `files`.

**Each statement of each closed ticket of the map is a row.** The rows came from the tables of the
tickets. A decision in the prose of a ticket, in a later comment, in a document that a ticket points
to, or in a column that the import left out is in no row, and then no ticket builds it. One check
covers the two specs, and it runs again for a ticket that changed:

1. **Get the text** of each ticket that `pnpm decisions map <number of the map>` shows, with its
   comments, as one file for each ticket.
2. **List the statements.** One agent for each group of tickets of about 100,000 bytes
   ([stages/map-check.md](stages/map-check.md)). It lists each statement that the build or the spec
   has to respect, and marks each one that no row holds.
3. **Decide each statement that no row holds.** A second agent for each group, on a stronger model
   ([stages/map-triage.md](stages/map-triage.md)): a new row, a correction of a row, a question for the
   maintainer, a list to import, or the reason why no row is necessary. It also lists a statement that
   the first agent did not list. Give each agent a range of IDs of one new prefix.
4. **Compare the tables.** A script compares each cell of each table that has an ID column, in the
   documents that the rows cite, with the row of that ID. A column that no row has is a loss of the
   import: restore it by script. A second agent decides each other cell that differs.
5. **Join.** One agent on the strongest model makes one row for one statement, one correction for one
   row, and one question for one choice. A question becomes a row of the kind `assumption` with the
   state `open`: its words are the recommended answer, and its reason is the question.
6. **Import each list** that the agents named, one row for one entry, by script.
7. **Write one record for each ticket** into `docs/decisions/map/<ticket>.json`: `ticket`, `read` (the
   digest of the text, which `pnpm decisions map` shows), `statements` (how many the first agent
   listed), and `items`: each statement that no row held, with its `words`, and `rows` (the rows that
   hold it now) or `none` (the reason why no row is necessary).

In the first run of this check, 75 tickets had 4,069 statements. 495 were in no row, and the second
agents found 178 more. They became 404 new rows, 15 open questions and 132 corrections. About 400 rows
came from seven lists that only documents held. The column with the key, the default and the scope of
each setting was absent from 1,118 rows.

Done when `pnpm decisions map <number of the map>` exits with 0, and
`pnpm decisions report --spec <chat | workflows>` lists the rows of the spec and has no section "The
data of a row is wrong".

### 2. Plan the areas

An **area** is a set of features that one agent completes in one session, with the rows that it places
and the sources that it reads. Write one record for each area into `docs/decisions/areas`.

1. **The features.** About six In features in one area. An area record holds one entry for each row
   that the area does not take, and the commit hook permits 20,000 bytes: an area of 11 In features came
   to 19,600 bytes. Start from the prefix of the feature IDs, and
   split by surface: one area owns one surface (a list, a dialog, a page). A feature with the answer
   Later, Never or Out (map) goes with the In features of its subject.
2. **The rows.** Each row that no feature lists goes into `rows` of one area. An area with no feature
   places rows only: the rows of the storage, of the verification, of the deletion list.
3. **The IDs.** Each area gets a range for its assumptions.
4. **The sources.** `reads` of an area are the sources whose rows the area places, each one: the
   catalogs of the prototypes of its surface, and the comments of the grills on its subject. A source is
   a link in the `sources` of a row, with no line number. Two areas can read one source: each one
   places each of its rows, or says why not.

The plan holds the two specs: a feature of the other spec goes into an area of that spec, which that
spec runs later. Write the list of areas into a comment on the spec ticket.

Done when `pnpm decisions areas` shows no gap in the plan.

### 3. Link and write

Start one agent for each area, each in its own Git worktree on a branch from the spec branch. The
agents run at the same time. Give each agent [stages/common.md](stages/common.md),
[stages/write.md](stages/write.md), the slug of its area, and a scratch folder outside the worktrees
(`.scratch/spec-<ticket>` of the main checkout). It links the rows (DC-03), names the files of t3code,
and writes the acceptance lines (DC-08), the assumptions (DC-04) and the spec file of the area.

Done, for each area, when `pnpm decisions area <slug> --stage write` exits with 0.

### 4. Audit and fix, in rounds

A round is two agents for each area:

An area with no feature has no feature text to audit. Its one loss is a row in a `rows` part that the
builder of a feature needs: the row gets a ticket of its own, and the ticket of the feature does not
print it. So one auditor reads each row of the `rows` parts of such an area, searches the features that
need it, and lists each one that the record does not hand over
([stages/audit.md](stages/audit.md), "An area with no feature"). In the first such area, one auditor
found 22 rows of the subject that the area did not place, and 8 rows that each feature ticket needs.
The record of this audit has no key `feature`, and the stage `audit` asks for it.

1. **An auditor** ([stages/audit.md](stages/audit.md)). It makes its own list of what the rows decide for
   each feature, before it reads the lines. Then it compares, and writes one audit record for each
   feature. It is a new agent each round. It never sees the report of an earlier round.
2. **A fixer** ([stages/fix.md](stages/fix.md)). It reads the row of each item, then fixes the item or
   rejects it with what the row says, and writes the resolution into the record.

`pnpm decisions area <slug> --stage audit` then names each feature that needs a next round: a feature
with a fixed item, and a feature whose text changed after its last round. Run the next round for those
features only. Read each rejection: a fixer that rejects each item closes a round too.

Done, for each area, when `pnpm decisions area <slug> --stage audit` exits with 0.

### 5. Join the areas

Merge the branch of each area into the spec branch. A merge conflict in a data file is two changes of
`bears`: keep the two. Start one agent ([stages/join.md](stages/join.md)) for each group of areas that
share a surface. It links the rows that one area left for a different area, and makes one assumption
for one question and one line for one behaviour. Then run rounds of step 4 for the features whose text
it changed.

Then write the spec-wide files of the table above. For the journeys, write rows of the kind `journey`
into `docs/decisions/rows/<spec>-journeys.json`. A journey is a path of a person through many features
to a result that the person wants. Its `features` are the feature IDs in the order of the path, and its
proof is `scenario`. Give the journeys of a spec one prefix that no other row has. Lay the rows out in
`rows` parts so that no file is above 20,000 bytes, and run `pnpm decisions print --drafts <folder>`:
with `--drafts`, `print` writes the spec files and the draft tickets of the folder, and nothing on
GitHub.

Done when `pnpm decisions areas` shows each area of the spec at the stage `tickets`, and
`pnpm decisions report --spec <spec>` shows only the section "The assumption is open".

### 6. Get the answers of the maintainer

Open the pull request of the spec. Its body holds three lists:

- each open assumption, with its words, in classes: two rows contradict; a row and the prototype
  contradict; only Cogwork has the thing; each other open choice;
- the journeys, with their features;
- each row that bears on no feature, from "Where a row goes".

For each answer, set the `state` of an assumption to `accepted`, or to `rejected` with the proof
`{ "none": "rejected by the maintainer" }`, so that no ticket builds it. Remove the prose of a rejected
assumption. Change or remove an acceptance line, and change the journeys. An answer that changes a line
changes the text of its feature: run a round of step 4 for it. Then run `pnpm decisions print`.

Done when `pnpm decisions report --spec <spec>` exits 0, and the maintainer answered each item of the
three lists. [split-into-tickets.md](split-into-tickets.md) is the next procedure.
