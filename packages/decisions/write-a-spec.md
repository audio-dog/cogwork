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

## Steps

### 1. Check the start

The data files of [Build the data files of the decisions](https://github.com/audio-dog/cogwork/issues/1769)
are on `main`.

Done when `pnpm decisions report --spec <chat | workflows>` lists the rows of the spec, and has no
section "The data of a row is wrong".

### 2. Choose the areas

An **area** is a set of features that one agent completes in one session, with the rows that bear on
them. Start from the prefix of the feature IDs (`TH`, `CM`), and join two small prefixes or split a
large one. Put each row that the report lists into one area. Give each area a range of numbers for its
new IDs, so that two areas with one prefix do not make one ID twice.

Write the list of areas into a comment on the spec ticket: the features, the rows and the ID range of
each.

Done when each row that the report lists is in exactly one area.

### 3. Start one agent for each area

Each agent works in its own Git worktree, on a branch from the spec branch. The agents run at the same
time. Give each agent this file, its area from the comment of step 2, and the four tasks below.

1. **It links the rows (DC-03).** For each feature of the area, it puts the rows that bear on the
   feature into `bears`, as "Where a row goes" says.
2. **It writes the acceptance lines (DC-08).** For each **In** feature, it writes lines as rows of the
   kind `acceptance-line`, in a new file `docs/decisions/rows/<spec>-<area>.json`. A line has the form
   "A person does X. The window shows Y." Its ID is the ID of the feature and `.n` (`TH-27.1`), its
   `ticket` is the number of the spec ticket, and its proof is `scenario`. Its source is a row in
   `cites` (a decision of a grill, or a prototype row), or the behaviour of t3code as a link to the
   source file in `sources`. Each prototype row of behaviour or state is in the `cites` of one line or
   more (DC-15).
3. **It writes the assumptions (DC-04).** Each statement that the area needs and that no row holds
   becomes a row of the kind `assumption`, with `state: "open"`, an ID from the range of the area, and
   the proof that would show it built. It goes into the `bears` of the features that need it.
4. **It writes the prose.** It writes `docs/spec/<spec>/<area>.md`: a short start that says what the
   area is, the marks, and text between the features that connects them.

The agent does not run `pnpm decisions print`: `print` also writes the body of each open build ticket
on GitHub, from the rows of its own branch.

Done, for each agent, when `pnpm decisions report --spec <spec>` in its worktree shows a finding for a
row of its area only in "The assumption is open", and a finding for its area file only in "A printed
view does not agree with its rows". Its branch has a commit.

### 4. Join the areas and write the spec-wide files

Merge the branch of each area into the spec branch. A merge conflict in a data file is two changes of
`bears`: keep the two. Then write the spec-wide files of the table above. For the journeys, write rows
of the kind `journey` into `docs/decisions/rows/<spec>-journeys.json`. A journey is a path of a person
through many features to a result that the person wants. Its `features` are the feature IDs in the
order of the path, and its proof is `scenario`. Give the journeys of a spec one prefix that no other
row has.

Done when, after `pnpm decisions print`, `pnpm decisions report --spec <spec>` shows only the section
"The assumption is open".

### 5. Get the answers of the maintainer

Open the pull request of the spec. Its body holds four lists:

- each open assumption, with its words;
- each acceptance line with no source: its `cites` and its `sources` are empty;
- the journeys, with their features;
- each row that bears on no feature, from "Where a row goes".

For each answer, set the `state` of an assumption to `accepted`, or to `rejected` with the proof
`{ "none": "rejected by the maintainer" }`, so that no ticket builds it. Remove the prose of a rejected
assumption. Change or remove an acceptance line, and change the journeys. Then run
`pnpm decisions print`.

Done when `pnpm decisions report --spec <spec>` exits 0, and the maintainer answered each item of the
four lists.
