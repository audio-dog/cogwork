# The areas, the audits and the map check

The data files and the checks of an area. [AGENTS.md](AGENTS.md) gives the words and the rows.

This file is temporary. It goes with this package (AGENTS.md, "This package is temporary").

## An area

An area is a set of features that one agent completes, with the rows that it places and the sources
that it reads. [write-a-spec.md](write-a-spec.md) gives the stages of an area. The data of the areas goes
with this package.

- `docs/decisions/areas/*.json`: each file is a JSON array of area records. A record that grows above
  the limit of the commit hook continues in a second file with the same `slug`, `spec` and
  `assumptionIds`: the script reads the two as one record.
- `docs/decisions/audits/*.json`: each file is a JSON array of audit records. A record that grows above
  the limit continues in a second file with the same `area`, `round`, `feature`, `read`, `listed` and
  `covered`, and the next items: the script reads the two as one record, and takes an item that the two
  files have (the same `words` and `source`) one time.
- `docs/decisions/map/<ticket>.json`: a JSON array with one record of the map check.

| Key of an area          | Value                                                                                                 |
| ----------------------- | ----------------------------------------------------------------------------------------------------- |
| `slug`, `spec`, `about` | The name in file names and commands (it ends with a letter), `chat` or `workflows`, and one sentence. |
| `features`              | The IDs of its features, with each answer. Each feature is in one area.                               |
| `rows`                  | The IDs of the rows that no feature lists yet and that the area places.                               |
| `assumptionIds`         | `{ "prefix": "AS", "from": 101, "to": 199 }`: the IDs that the area gives to its assumptions.         |
| `reads`                 | The sources whose rows the area places, each one: a link of the `sources` of a row, with no line.     |
| `notHere`               | `{ "row", "reason" }`: a row that the check lists, and that bears on no feature of the area.          |
| `toOthers`              | `{ "row", "feature" }`: a row that bears on a feature of a different area, which then places it.      |

An audit record is one read of one feature by an agent that did not write it:
`{ "area", "round", "feature", "read", "listed", "covered", "items" }`. `read` is a digest of the text
of the feature at the time of the read: its lines, and each row that it lists.
`pnpm decisions area <slug>` prints it. The check of the stage `audit` does not compare it with the
text as it is now. An area with no In feature has one record for each round, with
no key `feature`: the read of its rows. Its `read` is a digest of the rows of `rows`, of the
assumptions in the range of the area, and of `toOthers` and `notHere`. An item is
`{ "words", "source", "verdict": "in-part" | "not-covered" | "wrong", "rows", "resolution" }`, and the
agent that fixes adds `resolution`: `{ "kind": "fixed", "rows" }` or `{ "kind": "rejected", "reason" }`.

`pnpm decisions areas` shows these gaps of the plan: a feature with no area or with two; a row that no
feature lists and that no area has; two areas that can make one ID. `pnpm decisions area` shows, to the
stage that `--stage` names:

- **link:** a row of a source of `reads` that no feature of the area lists and that `rows`, `toOthers`
  and `notHere` do not name; a row whose words name a feature of the area, and a row that a different
  area gives to a feature of the area, that the feature does not list and that `notHere` does not
  name. For a row that a different area gives, the `notHere` reason names the feature. A row that the
  area gives to a different area, and that the other area refuses, is a gap of the area again;
- **write:** a row in the `bears` of an In feature that a Scenario shows, with no acceptance line of
  that feature; a line with no source, with a row that its feature does not list, or with a form that
  no Scenario runs; each gap of `report --spec` for the rows of the area, but not an open assumption
  and not a view that `print` did not write yet;
- **audit:** an In feature with no audit round, and an area with no In feature with no round that
  read its rows; an item with no resolution; a record whose counts cannot be true, two records of one
  round that differ in `read`, `listed` or `covered`, and a record of a feature that is not an In
  feature of the area;
- **tickets:** a row of the area that no ticket serves; a ticket that names an ID that no row has, or
  whose body is too large for an issue; an open ticket of the area with no list "Blocked by", or with
  a blocker that has no `Gives:` text. `--drafts <folder>` reads the draft tickets (`*.md`) of a folder.

## The map check

A record of the map check is one read of one ticket of the map against the rows:
`{ "ticket", "read", "statements", "items" }`. `read` is the digest of the text of the ticket (its
body and its comments), which `pnpm decisions map <number>` shows. `statements` is the count of the
statements that the agents listed. An item is `{ "words", "rows", "none" }`: a statement that no row
held, with the rows that hold it now, or with an empty `rows` and the reason `none` why no row is
necessary.

`pnpm decisions map <number>` shows: a closed ticket of the map with no record; a record whose `read`
is not the digest of the ticket now; an item with no row and no reason; an item that names a row that
does not exist; a record of a ticket that the map does not have. An open ticket needs no record. When
it has one, the record must be current: write one for the spec ticket of the run, which holds the
input comments of the other tickets.
