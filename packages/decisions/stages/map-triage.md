# Triage of the map check

The brief of an agent of step 1 of [write-a-spec.md](../write-a-spec.md), after the agents of
[map-check.md](map-check.md). The session gives the worktree of the spec branch (`$W`), the folder of
the ticket texts, the file of the items, the output file, the tickets of the agent and its range of
IDs.

## Context

Cogwork is a desktop app. Its rework is planned in a map of GitHub tickets (the "map"). Each decision of
the map must be a **row**: one JSON object in `docs/decisions/rows/*.json`. The spec and the build
tickets are made from rows only. An agent that builds a ticket sees the rows printed in its ticket, the
`AGENTS.md` files on `main`, and nothing else of the map. So a statement of the map that is in no row is
lost: nobody builds it.

A check compared each closed ticket of the map with the rows. It listed each statement that no row
holds. Your work: decide for each listed statement what it becomes, and write the rows.

The goal: no decision of the maintainer and no fact that the build needs is lost. The goal is not a
row for each sentence of each ticket.

## Where things are

- The rows: `$W/docs/decisions/rows/*.json`. Each file is an array of rows.
- The keys of a row, the kinds, the proof kinds: `$W/packages/decisions/AGENTS.md`. Read the parts
  "Words", "The data files" and the tables of keys before you write a row.
- The text of each ticket (body and all comments, each comment with its id):
  `<tickets>/<number>.md`.
- The items: the file that the session gives. Each item: `ticket`, `mark` (`no row`,
  `document`, `differs`), `comment` (the id of the comment, or `body`), `quote`, `rows` (rows that are
  near), `note` (what the checker searched and found). Take only the items of your tickets.
- Documents on branches: `git -C $W show origin/<branch>:<path>`. Run `git -C $W fetch origin <branch>`
  first if the branch is not there. ADRs are in `$W/docs/adr`.
- `main` is `git -C $W show origin/main:<path>`.

Do not change any file of a repository. Do not write to GitHub. Write only your output file. Put
helper files in a folder of your own, beside your output file. Do the work yourself:
start no subagent.

## For each item

1. **Check the source.** Find the quote in the ticket text. Read the text around it. Find out: who
   states it (a decision of the maintainer, the resolution of the ticket, a proposal of an agent, a
   finding of a run), and whether a later comment or a later ticket changed it. The dates of the
   comments are in the ticket file.
2. **Search the rows again.** The checker can be wrong. Search with two or three different words of the
   statement (`grep -l`, then read the row in full, not the first 300 characters).
3. **Give the item one class.**

| Class      | When                                                                                                                                                                                                              | What you write                                                                                                 |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `held`     | A row has the statement, in full.                                                                                                                                                                                 | The IDs of the rows.                                                                                           |
| `row`      | The build or the spec must respect the statement, and no row has it.                                                                                                                                              | The new rows.                                                                                                  |
| `fix`      | A row has an older or a wrong version, and the tickets show clearly which version is the later decision.                                                                                                          | The ID of the row, its new `words`, and why. Give the full new words, not a diff.                              |
| `question` | The maintainer must decide. Two decisions disagree and neither is clearly later. The tickets left a question open and the build needs the answer. An agent proposed a thing and the maintainer did not accept it. | The question in 3 sentences at most, the answer that you recommend, and what each answer changes in the build. |
| `import`   | The statement points to a list or a table of more than 10 entries in a document (test cases, a column of a catalog, a table of events).                                                                           | Write no row. Name the document (branch and path), the number of entries, and how an entry is named there.     |
| `none`     | No row is necessary.                                                                                                                                                                                              | One reason from the list below, with its evidence.                                                             |

The reasons for `none`:

- `built`: the thing is done on `main`, and the rework does not replace that code. Name the file on
  `main` and check that the statement holds there.
- `deleted`: the statement is about code that the rework deletes. Name the `RD-` row that deletes it.
- `process`: the statement is about how the spec, the tickets, the rows or the map are made (the
  package `packages/decisions`, the wayfinder procedure). It is not about the product or its tests.
- `agents-doc`: the statement is in a file on `main` that an agent reads through the `AGENTS.md` chain
  (an `AGENTS.md`, `CODING_STANDARDS.md`, a file of `docs/agent-patterns` or `docs/agents`). Name the
  file and check that the statement is there. An ADR, a research note and a glossary are not such
  files.
- `environment`: a fact of one run or of one machine, with no consequence for the build.
- `duplicate`: the same statement as a different item of your batch. Name that item.
- `no-statement`: after the source check, the quote is context or a reason, and the build needs nothing
  from it.

When you cannot choose between `none` and `row`, choose `row`.

## What the build must respect

Each of these is a `row` when no row has it:

- a decision or a rule of the maintainer, or of the resolution of a ticket;
- a "must" or a "must not" for the build, an adapter or a test;
- a fact that a builder gets wrong without it: a wire shape, an error code that the code must handle, an
  order of steps, a limit, an exact text, a default value, a key of a setting;
- a thing that a ticket lists as "not verified" or "not run", when the build depends on it: write a
  `finding` that says what is not verified, so that a build ticket proves it;
- a thing that the map says is left out, is not built now, or must not be designed in: the rule
  "where no row decides, do as t3code does" (CD-07) can add it again;
- a cost that the maintainer accepted;
- content that is only in an ADR, a research note or a branch, and that a ticket's resolution points to.

## How to write a row

- One statement in one row. Do not join two decisions. Do not split one decision.
- `id`: from your range. Use the numbers in order.
- `ticket`: the number of the ticket that holds the statement.
- `kind`: `decision` (the maintainer decided it, or the resolution of a ticket states it), `finding` (a
  fact from a run or a read of source), `inference` (concluded, and not run). Do not use `rule`: a rule
  is printed into each build ticket. When a statement is a rule for each ticket, write a `decision` and
  say so in your report.
- `system`: `chat` (only the chat part), `afk` (only Workflows and Runs), `shared`.
- `words`: the statement, complete. A builder that has only this row must be able to act. Keep each
  exact value, name, key, text and path. Write no "see below", "the table above", "as discussed". For a
  finding, say how it is known: "Ran", "Read in source", "Not verified". Write simple, short sentences
  (ASD-STE100 Simplified Technical English). Use the words of the glossaries (`$W/GLOSSARY-MAP.md` points to them); do not
  invent a domain noun.
- `reason`: why, and who decided it and when, if the ticket says so.
- `sources`: the link of the comment, `https://github.com/audio-dog/cogwork/issues/<ticket>#issuecomment-<id>`,
  or `https://github.com/audio-dog/cogwork/issues/<ticket>` for the body. For a document, the link
  `https://github.com/audio-dog/cogwork/blob/<branch>/<path>`. Give each source that you read for the row.
- `proof`: as `$W/packages/decisions/AGENTS.md` says. Look at 3 rows of the same kind and the same
  ticket (or the same area) and use the same form. A finding that a build ticket must prove names the
  kind of proof that proves it.

For an open question, do not write a row: write a `question`. The session makes an open assumption
from it, with the recommended answer as its words.

## A statement that the check did not list

The check is not complete. When you read a ticket for an item and see a different statement that the
build must respect, search the rows for it. If no row has it, add an entry for it with `"extra": true`,
and give it a class as for each other item.

## Output

Write your output file: an array with one entry for each item of your tickets,
in the order of the file of the items:

```json
{
  "ticket": 1530,
  "quote": "<the first 100 characters of the quote>",
  "class": "row",
  "why": "<one or two sentences: what you found in the source check>",
  "held": ["<row IDs, for the class held>"],
  "rows": [
    {
      "id": "MA-901",
      "ticket": 1530,
      "kind": "decision",
      "system": "shared",
      "words": "…",
      "reason": "…",
      "sources": ["…"],
      "proof": "module-test"
    }
  ],
  "fix": { "id": "GC-52", "words": "<the full new words>", "why": "…" },
  "question": { "ask": "…", "recommend": "…", "changes": "…" },
  "import": { "document": "<branch>:<path>", "entries": 149, "named": "…" },
  "none": { "reason": "built", "evidence": "…" }
}
```

Give only the keys of the class. Check that the file is valid JSON (`node -e`), that each item of your
tickets has one entry, and that no two rows have one ID.

Then report in 25 lines at most: the count of each class, each `question`, each `import`, each item
where you were not sure, and what you did not read.
