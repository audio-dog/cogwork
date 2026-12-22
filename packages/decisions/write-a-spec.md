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
  `inference`, `finding`, `prototype-item`, `reference-item` and `assumption` that no feature has in `bears`, whatever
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

## Why the steps are as they are

The first run of this procedure gave one agent one area, and tested the result. One pass of one agent
lost 8% to 31% of the behaviours of a feature. The losses had four causes: a file of the reference that
no agent read, a row of a different area that also decides a thing here, a behaviour that one agent
wrote and no second agent checked, and a choice that an agent made in silence. Each step below closes
one of them with a list that the script can test. The script does not judge a text. It tests that each
thing has an owner, and that a second agent read each text.

| The list is closed when                                                                                          | The command                                    |
| ---------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| Each row is in a spec, and each row that needs an acceptance line has one.                                       | `pnpm decisions report --spec <spec>`          |
| Each feature has one area. Each file of the reference has one area that reads it, or a pattern that excludes it. | `pnpm decisions areas`                         |
| Each file that an area reads gives a row of the area, or a reason. The area places each row that comes from it.  | `pnpm decisions area <slug> --stage enumerate` |
| Each row that a feature lists and that a Scenario shows has a line of that feature. Each line has a source.      | `pnpm decisions area <slug> --stage write`     |
| An auditor that made its own list first read the text of each In feature as it is now, and found nothing to fix. | `pnpm decisions area <slug> --stage audit`     |

AGENTS.md, "An area", gives the data files of the areas and of the audits.

## The rules of the sources

The maintainer set these rules, so that an agent does not ask the same question for each feature. An
agent applies them and writes no assumption for a case that they decide. [stages/common.md](stages/common.md)
gives them to each agent.

- **CD-06.** A row or the UI prototype states a behaviour, and the reference does a different thing:
  the row or the prototype wins.
- **CD-07.** The rows and the prototype leave a detail of an In feature open: Cogwork does it as the
  reference does.
- **CD-08.** A text that no row and no prototype gives has the words of the reference, with "Cogwork"
  for the name of the reference app.
- **CD-04.** A surface with no UI prototype is built from the UI of the reference.

An assumption stays for what the rules do not decide: two rows contradict, a row and the prototype
contradict, or only Cogwork has the thing.

## The agents

The session that runs the procedure plans the areas, starts the agents, merges the branches, and reads
each report. It runs on the strongest model. Each agent of a stage is a new agent with no view of the
session.

| Agent     | Model                                                                     | What the test showed                                                                                             |
| --------- | ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Enumerate | The strongest model.                                                      | Not tested on a cheaper model. A behaviour that this agent does not find costs each later stage.                 |
| Write     | The strongest model.                                                      | Not tested on a cheaper model.                                                                                   |
| Audit     | A cheaper model. Each round uses a different model than the round before. | Three models read the same four features. Each found 11 to 13 things, and two models shared only 2 to 4 of them. |
| Fix       | The strongest model.                                                      | It opens the source of each item. One item of an auditor in eight was wrong in part.                             |
| Join      | The strongest model.                                                      | It decides between the rows of two areas.                                                                        |

One audit round does not find each loss. In the test, a round found about one loss in three of those
that were there. So the rounds of step 5 continue until a round finds nothing to fix, and the session
does not read "no finding" of one auditor as "no loss".

## Steps

### 1. Check the start

The data files of [Build the data files of the decisions](https://github.com/audio-dog/cogwork/issues/1769)
are on `main`.

Done when `pnpm decisions report --spec <chat | workflows>` lists the rows of the spec, and has no
section "The data of a row is wrong".

### 2. Plan the areas

An **area** is a set of features that one agent completes in one session, with the rows that it places
and the files that it reads. Write one record for each area into `docs/decisions/areas`, and the roots
of the reference into `docs/decisions/reference`.

1. **The features.** About five In features in one area. Start from the prefix of the feature IDs, and
   split by surface: one area owns one surface (a list, a dialog, a page). A feature with the answer
   Later, Never or Out (map) goes with the In features of its subject.
2. **The rows.** Each row that no feature lists goes into `rows` of one area. An area with no feature
   places rows only: the rows of the storage, of the verification, of the deletion list.
3. **The IDs.** Each area gets a range for its reference rows and a range for its assumptions.
4. **The files.** `reads` of an area starts from the files that the feature inventory names for its
   features, and from the catalogs of the prototypes of its surface. Then `pnpm decisions areas` lists
   each file of the reference that no area reads. For each one: add it to the area whose features it
   serves, or exclude it with a pattern and a reason in the root. A reason for a product choice names
   its row (`RM-13: the mobile app is Out (map)`). A group of files that serves no feature and that no
   row cuts is a thing that the feature decisions did not see: list it for the maintainer, who gives it
   a feature row or cuts it.
5. **The order.** The areas whose rows the other areas cite complete their enumerate stage first: the
   Tools (the statement and the description of each Tool), the abilities of a Scenario, and the parts
   of the app shell (the menu, the window, the title bar).

The plan holds the two specs: a feature of the other spec goes into an area of that spec, which that
spec runs later. Write the list of areas into a comment on the spec ticket.

Done when `pnpm decisions areas` shows no gap in the plan.

### 3. Enumerate

Start one agent for each area, each in its own Git worktree on a branch from the spec branch. The
agents run at the same time. Give each agent [stages/common.md](stages/common.md),
[stages/enumerate.md](stages/enumerate.md), the slug of its area, and a scratch folder outside the
worktrees (`.scratch/spec-<ticket>` of the main checkout).

Done, for each area, when `pnpm decisions area <slug> --stage enumerate` exits with 0. Then merge each
branch into the spec branch. A merge conflict in a data file is two changes of `bears`: keep the two.

### 4. Write

Start one new agent for each area, on a branch from the merged spec branch, with
[stages/write.md](stages/write.md). It writes the acceptance lines (DC-08), the assumptions (DC-04) and
the spec file of the area. It does not run `pnpm decisions print`: `print` also writes the body of each
open build ticket on GitHub.

Done, for each area, when `pnpm decisions area <slug> --stage write` exits with 0.

### 5. Audit and fix, in rounds

A round is two agents for each area:

1. **An auditor** ([stages/audit.md](stages/audit.md)). It makes its own list of the behaviours of each
   feature from the sources, before it reads the work. Then it compares, and writes one audit record
   for each feature. It is a new agent each round. It never sees the report of an earlier round.
2. **A fixer** ([stages/fix.md](stages/fix.md)). It opens the source of each item, then fixes it or
   rejects it with what the source says, and writes the resolution into the record.

`pnpm decisions area <slug> --stage audit` then names each feature that needs a next round: a feature
with a fixed item, and a feature whose text changed after its last round. Run the next round for those
features only. Read each rejection: a fixer that rejects each item closes a round too.

Done, for each area, when `pnpm decisions area <slug> --stage audit` exits with 0.

### 6. Join the areas

Merge the branch of each area into the spec branch. Start one agent ([stages/join.md](stages/join.md))
for each group of areas that share a surface. It makes one row for one behaviour, one assumption for
one question, and one line for one behaviour. Then run rounds of step 5 for the features whose text it
changed.

Then write the spec-wide files of the table above. For the journeys, write rows of the kind `journey`
into `docs/decisions/rows/<spec>-journeys.json`. A journey is a path of a person through many features
to a result that the person wants. Its `features` are the feature IDs in the order of the path, and its
proof is `scenario`. Give the journeys of a spec one prefix that no other row has. Lay the rows out in
`rows` parts so that no file is above 20,000 bytes, and run `pnpm decisions print`.

Done when `pnpm decisions areas` shows each area of the spec as closed, and
`pnpm decisions report --spec <spec>` shows only the section "The assumption is open".

### 7. Get the answers of the maintainer

Open the pull request of the spec. Its body holds three lists:

- each open assumption, with its words, in classes: two rows contradict; a row and the prototype
  contradict; only Cogwork has the thing; the acts of a person with no Tool; each other open choice;
- the journeys, with their features;
- each row that bears on no feature, from "Where a row goes".

For each answer, set the `state` of an assumption to `accepted`, or to `rejected` with the proof
`{ "none": "rejected by the maintainer" }`, so that no ticket builds it. Remove the prose of a rejected
assumption. Change or remove an acceptance line, and change the journeys. An answer that changes a line
changes the text of its feature: run a round of step 5 for it. Then run `pnpm decisions print`.

Done when `pnpm decisions report --spec <spec>` exits 0, `pnpm decisions areas` shows each area as
closed, and the maintainer answered each item of the three lists.
