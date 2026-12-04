## 2. The doc-writing convention

### 2.1 Catalogue of every document type the collection knows how to write

| Document                                                                                                                | Owner (creates)                          | Readers                                                                                                                                             | On disk                                                                         | Eager or lazy                                                                          | Update trigger                                                                                                                    |
| ----------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `CONTEXT.md` (glossary)                                                                                                 | `domain-modeling`                        | `domain.md` consumers: `to-spec`, `to-tickets`, `triage`, `tdd`, `diagnosing-bugs`, `improve-codebase-architecture`, `codebase-design`, `wait-what` | repo root, or per-context under `src/<context>/`                                | **lazy**: "create one when the first term is resolved"                                 | a term is resolved, sharpened, or a new concept named. Updated **inline**, never batched                                          |
| `CONTEXT-MAP.md`                                                                                                        | `domain-modeling`                        | same set; `wait-what` follows it to the right `CONTEXT.md`                                                                                          | repo root                                                                       | lazy, only for multi-context repos                                                     | a context is added or a relationship changes                                                                                      |
| ADRs `docs/adr/NNNN-slug.md`                                                                                            | `domain-modeling`                        | `to-spec`, `to-tickets`, `triage`, `tdd`, `diagnosing-bugs`, `improve-codebase-architecture`                                                        | `docs/adr/`, plus `src/<context>/docs/adr/` in multi-context repos              | **lazy**: "Create the `docs/adr/` directory lazily: only when the first ADR is needed" | a decision clears the three-part bar (§6). Supersession by `Status` frontmatter                                                   |
| `docs/agents/issue-tracker.md`                                                                                          | `setup-matt-pocock-skills`               | `to-tickets`, `to-spec`, `triage`, `code-review`, `wayfinder`                                                                                       | `docs/agents/`                                                                  | **eager**, once per repo                                                               | re-run setup, or hand-edit ("Mention they can edit `docs/agents/*.md` directly later")                                            |
| `docs/agents/triage-labels.md`                                                                                          | `setup-matt-pocock-skills`               | `triage`                                                                                                                                            | `docs/agents/`                                                                  | eager, **and only if `triage` is installed**                                           | hand-edit the right-hand column                                                                                                   |
| `docs/agents/domain.md`                                                                                                 | `setup-matt-pocock-skills`               | every engineering skill, as the consumer rules for the two above                                                                                    | `docs/agents/`                                                                  | eager                                                                                  | re-run setup                                                                                                                      |
| `## Agent skills` block                                                                                                 | `setup-matt-pocock-skills`               | every agent, always loaded                                                                                                                          | `CLAUDE.md` or `AGENTS.md`                                                      | eager                                                                                  | "If an `## Agent skills` block already exists in the chosen file, update its contents in-place rather than appending a duplicate" |
| Spec                                                                                                                    | `to-spec`                                | `implement`, `code-review` (Spec axis)                                                                                                              | the configured issue tracker (a GitHub issue, or `.scratch/<feature>/spec.md`)  | on demand                                                                              | none stated: written once, superseded by the next spec                                                                            |
| Tickets                                                                                                                 | `to-tickets`                             | `implement`, `wayfinder`                                                                                                                            | tracker issues, or `.scratch/<feature-slug>/issues/<NN>-<slug>.md`              | on demand                                                                              | none stated                                                                                                                       |
| Agent brief (comment)                                                                                                   | `triage`                                 | AFK implement agents                                                                                                                                | a comment on the issue/PR                                                       | on `ready-for-agent`                                                                   | rewritten on re-triage                                                                                                            |
| `.out-of-scope/<concept>.md`                                                                                            | `triage`                                 | `triage` itself, every subsequent run                                                                                                               | `.out-of-scope/` at repo root                                                   | lazy, on the first rejection of that concept                                           | **appended** on every repeat request; **deleted** if the maintainer reconsiders                                                   |
| Research notes                                                                                                          | `research`                               | whoever asked; fed into `grill-with-docs`                                                                                                           | "where the repo already keeps such notes; match the existing convention"        | on demand                                                                              | none stated                                                                                                                       |
| Wayfinder map                                                                                                           | `wayfinder`                              | every session on that map                                                                                                                           | one tracker issue labelled `wayfinder:map`                                      | on charting                                                                            | **every ticket resolution** appends to Decisions-so-far and clears graduated fog                                                  |
| Handoff doc                                                                                                             | `handoff`                                | the next agent                                                                                                                                      | "the temporary directory of the user's OS - not the current workspace"          | on demand                                                                              | never: single-use                                                                                                                 |
| Architecture report                                                                                                     | `improve-codebase-architecture`          | the human, once                                                                                                                                     | `<tmpdir>/architecture-review-<timestamp>.html`, "so nothing lands in the repo" | on demand                                                                              | never: fresh file per run                                                                                                         |
| Questionnaire                                                                                                           | `to-questionnaire`                       | a human recipient                                                                                                                                   | `to-questionnaire-<slug>.md` in the cwd                                         | on demand                                                                              | never                                                                                                                             |
| Wizard script                                                                                                           | `wizard`                                 | a human, once                                                                                                                                       | scratch or `scripts/`                                                           | on demand                                                                              | "ephemeral by default … Commit it only when the user wants a repeatable setup path"                                               |
| Prototype                                                                                                               | `prototype`                              | the spec, later                                                                                                                                     | a `prototype/<name>` branch out of main, linked from the issue                  | on demand                                                                              | never: kept as a **primary source**, not maintained                                                                               |
| Teaching workspace (`MISSION.md`, `learning-records/`, `RESOURCES.md`, `NOTES.md`, `reference/`, `lessons/`, `assets/`) | `teach`                                  | `teach`, next session                                                                                                                               | the cwd as a stateful workspace                                                 | lazy per file                                                                          | mission change writes a learning record; supersession marks the old record                                                        |
| Docs page `docs/<bucket>/<skill>.md`                                                                                    | the repo's own `.agents/writing-docs.md` | humans on aihero.dev                                                                                                                                | `docs/engineering/`, `docs/productivity/`                                       | eager per promoted skill                                                               | "Act whenever a promoted skill is added, renamed, or has its behaviour changed"                                                   |

### 2.2 The pattern for keeping a doc alive

Four distinct mechanisms, and they are worth naming separately because we need all four.

**(a) Read-on-every-run, by a pointer the consumers share.** The reason `CONTEXT.md` does not rot is
that `docs/agents/domain.md` tells every engineering skill to read it before exploring, and to use
its words:

> When your output names a domain concept (in an issue title, a refactor proposal, a hypothesis, a
> test name), use the term as defined in `CONTEXT.md`. Don't drift to synonyms the glossary
> explicitly avoids.
>
> If the concept you need isn't in the glossary yet, that's a signal: either you're inventing
> language the project doesn't use (reconsider) or there's a real gap (note it for
> `/domain-modeling`).
> ([`setup-matt-pocock-skills/domain.md`](https://github.com/mattpocock/skills/blob/6654f6b/skills/engineering/setup-matt-pocock-skills/domain.md))

A doc nothing reads is a doc nothing maintains. Liveness comes from being **load-bearing on every
run**, not from a review cadence.

**(b) Write-inline, never batched.** `domain-modeling`:

> When a term is resolved, update `CONTEXT.md` right there. Don't batch these up: capture them as
> they happen.

`improve-codebase-architecture` restates it as a set of trigger questions inside its grilling loop:

> - **Naming a deepened module after a concept not in `CONTEXT.md`?** Add the term to `CONTEXT.md`.
>   Create the file lazily if it doesn't exist.
> - **Sharpening a fuzzy term during the conversation?** Update `CONTEXT.md` right there.
> - **User rejects the candidate with a load-bearing reason?** Offer an ADR…

**(c) Contradiction is surfaced, not silently overridden.** Also from `domain.md`:

> If your output contradicts an existing ADR, surface it explicitly rather than silently overriding:
>
> > _Contradicts ADR-0007 (event-sourced orders), but worth reopening because…_

`improve-codebase-architecture` adds the discipline of not crying wolf: "only surface it when the
friction is real enough to warrant revisiting the ADR. … Don't list every theoretical refactor an ADR
forbids."

**(d) Append-and-supersede rather than rewrite.** Three worked examples:

- `.out-of-scope/` is "One file per **concept**, not per issue", accumulating a `## Prior requests`
  list; on reconsideration "Delete the `.out-of-scope/` file", and old issues are left alone because
  "they're historical records".
- Learning records mark `Status: superseded by LR-NNNN` rather than being deleted, because "The
  history of how understanding evolved is itself useful signal."
- The wayfinder map is "an **index**, not a store … a decision lives in exactly one place, its
  ticket, so the map never restates it, only gists it and links."

The counter-pattern is equally explicit. Docs the collection deliberately **abandons** go to the OS
temp dir (`handoff`, the architecture HTML report) or to an out-of-main branch (`prototype`). Where
a doc is single-use, the skill says where it goes _so it never lands in the repo_.

### 2.3 The anti-duplication rule

Two skills state it in the same words. `handoff`:

> Do not duplicate content already captured in other artifacts (specs, plans, ADRs, issues, commits,
> diffs). Reference them by path or URL instead.

`implement-spec`:

> Communication to and from subagents should be sparse. Communicate primarily through **context
> pointers**: to the spec, tickets, research notes, and previous commits.

And `writing-for-agents` gives it a name and a test:

> The **environment** is a source of truth too (`package.json` scripts, config files, the directory
> layout, `--help` output), and a document that restates it is a **cache**: a copy of a lookup,
> earning its load only when the lookup is expensive. Cache what the agent cannot find by looking:
> the unwritten convention, the reason behind a choice, the gotcha no config confesses.

**Copy this.** That last sentence is the single best test for what belongs in a product-context doc:
the unwritten trajectory, the reason behind a choice, the gotcha. Not anything an agent could derive
by reading the code.

---
