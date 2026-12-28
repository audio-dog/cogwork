# Decisions of the rework

Proves: DC-04, DC-06, DC-09

How a decision of the chat-first Cogwork is written, checked, and changed. The words row, spec, ticket
and journey are in [`packages/decisions/AGENTS.md`](../../packages/decisions/AGENTS.md). This file goes
with that package.

## A new statement in a spec

A new statement in a spec is a new row, marked as an assumption (the kind `assumption`, with the state
`open`). The maintainer accepts or rejects it.

The prose of a spec explains and connects the rows. It does not say "must". A statement in the prose is a
second copy that can disagree with the rows.

## Who writes and who checks the rows

1. One agent for each ticket builds its rows from the base table and each later change. Each row has links
   to its source comments.
2. A second agent, which did not write the rows, checks them against those comments.
3. The maintainer reviews only the rows in doubt.

After the files are on `main`, a change to a decision is a pull request to the files in
`docs/decisions/rows`.

## The journeys of a spec

Each spec holds a list of journeys as rows (the kind `journey`). An agent drafts the list and the
maintainer edits it. A proof for each feature does not show that the features work together. The list is
the maintainer's definition of "it works".
