# Check the rows against the tickets of the map

The brief of an agent of step 1 of [write-a-spec.md](../write-a-spec.md). The session gives the worktree
of the spec branch, the folder of the ticket texts, the output folder, and the tickets of the agent.

Cogwork plans a large rework on a map of tickets. Each closed ticket of the map decided things. Each
decision is supposed to be a **row** in `docs/decisions/rows/*.json` of the worktree. A spec and then build tickets are made from the rows only. **A decision that is in a ticket and in no row is never built.** Your job is to find each one.

You get a list of tickets. The text of ticket N (its body and each comment, in order of time) is the file `<tickets>/N.md`. A comment starts with a line `<!-- COMMENT <id> <time> -->`.

Read-only: change no file of a repository, and write nothing to GitHub. You can read with `gh`. Write only your output files.

## What a row is

Read `packages/decisions/AGENTS.md` in the worktree, the section "The data files". A row has `id`, `ticket`, `kind`, `words`, `reason`, `sources`. Find a row by ID: `jq -s 'add | map(select(.id=="CM-12"))' docs/decisions/rows/*.json`. Search the words: `jq -s -r 'add | map(select((.words + " " + (.reason // "")) | test("auto-settle"; "i"))) | .[] | "\(.id): \(.words[0:200])"' docs/decisions/rows/*.json`. The key `ticket` of a row is not always the ticket that decided it, so search all rows.

## What to do, for each ticket of your list

1. Read the file of the ticket in full. Find the comments that hold its result: the resolution, each later comment that changes it ("changed", "correction", "replaces", "the maintainer decided"), and each "Input for …" or "Input from …" comment.
2. List each **statement that the build or the spec has to respect**:
   - a decision of the maintainer, with or without an ID;
   - a rule, a limit, a name, a text, a default value;
   - a fact that an agent found and that a later decision or the build depends on (ran, read in source, read in docs);
   - a change of an earlier decision;
   - an instruction to the spec or to the build ("the spec gives…", "the build ticket…", "must");
   - a question that the ticket leaves open for a later ticket or for the spec.
     Do not list: how the ticket was worked, status, thanks, a plan of the ticket itself, a thing that a later comment of the same ticket takes back, and text that only explains a decision that you already listed.
3. For each statement, find the row that holds it. When the statement has an ID, read that row. When it has none, search the rows by its key words (two or three searches with different words). Then give it one mark:
   - **held:** a row states it. The words can differ; the meaning is the same.
   - **differs:** a row states the thing, and its words say a different value, name or rule than the latest statement of the ticket. Quote the two.
   - **no row:** no row states it.
   - **document:** the statement is in a document of the repository that the ticket names (give the path), and no row states it. Use this only when you opened the document.
4. A ticket whose result is a document or code (a research note, a prototype, a script) can have few statements. Then list what its resolution says was found or decided, and mark each the same way. A prototype ticket: each "what the prototype showed" that changes how the feature is built.

Be exact about "no row": before you give this mark, search with the nouns of the statement, with a synonym, and with any ID or file name near it. A wrong "no row" costs the maintainer time.

## Output

For each ticket, write `<output>/N.json`:

```json
{
  "ticket": 1525,
  "statements": 41,
  "held": 38,
  "items": [
    {
      "mark": "no row",
      "comment": "7607521082",
      "quote": "<the statement, in the words of the ticket, 300 characters at most>",
      "rows": ["CM-12"],
      "note": "<what you searched, and the nearest row with what it lacks>"
    }
  ]
}
```

`items` has one entry for each statement that is not held. `rows` are the nearest rows (empty when none).

Your final message: one line for each ticket (ticket, statements, held, differs, no row, document), then each item that is "no row" or "differs" with its quote in short. Then: which tickets you did not read in full, and why. Do not pad, and do not round up.
