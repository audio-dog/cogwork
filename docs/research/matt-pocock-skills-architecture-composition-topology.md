## 1. Composition topology

### 1.1 Buckets and promotion

Skills live in bucket folders, and the bucket decides distribution, not behaviour
([`CLAUDE.md`](https://github.com/mattpocock/skills/blob/6654f6b/CLAUDE.md)):

> `engineering/`: daily code work
> `productivity/`: daily non-code workflow tools
> `misc/`: kept around but rarely used, not promoted
> `in-progress/`: beta: public on purpose, feedback wanted, not shipped in the plugin
> `deprecated/`: no longer used

Only `engineering/` and `productivity/` are **promoted**: they ship in the plugin, appear in the
top-level `README.md`, and get a human-facing docs page. That is a three-place invariant the repo's
own `CLAUDE.md` states and enforces by review, not by script.

### 1.2 The one axis that actually structures the graph

The composition graph is not "core versus composite". It is **invocation**, from
[`.agents/invocation.md`](https://github.com/mattpocock/skills/blob/6654f6b/.agents/invocation.md):

> Every `SKILL.md` in this repo is a skill. The one axis that splits them is **invocation**, who can
> reach it:
>
> - **User-invoked**: reachable **only by the human typing its name**. …
> - **Model-invoked**: reachable by **model or user**. …
>
> Each harness excludes a user-invoked skill from the model's reach in its own way, so nothing but
> the human can fire it: no other skill can. A user-invoked skill may invoke model-invoked skills,
> but it can never reach another user-invoked skill.

That invariant _is_ the dependency graph's type system. Leaves must be model-invoked to be
reachable; orchestrators are user-invoked because a human starts them.

The stated test for staying model-invoked:

> The test for whether a skill should stay model-invoked: _could the model usefully reach for this
> autonomously?_ (Reuse is the reason to extract a skill, not the test.)

### 1.3 The invocation mechanism

There is exactly one operative mechanism, and it is prose naming a tool:

> Dependencies are expressed as an explicit instruction to **call the Skill tool** with the named
> skill (`Call the Skill tool with "grilling"`), not deep `../other-skill/FILE.md` cross-references,
> and not a bare `/skill`-style mention left for the model to interpret. Naming the tool is what
> gets it fired: most harnesses expose skill invocation as a tool the model calls, and spelling that
> out gets a higher hit rate than dropping a `/name` into prose and hoping it's read as a command.
> Dropping the leading `/` also keeps this harness-neutral rather than less…
> ([`.agents/invocation.md`](https://github.com/mattpocock/skills/blob/6654f6b/.agents/invocation.md))

Three corollaries the repo states explicitly:

- **One skill per call.** "A step that needs two skills is two calls, not one call with two names:
  say so (`Call the Skill tool twice, for "grilling" and "domain-modeling"`)."
- **Shared reference lives inside its owning skill.** "Shared reference docs live inside the skill
  that owns them; other skills reach that material by calling the Skill tool with it, not by linking
  across folders."
- **Router prose is exempt.** "Router prose that just names skills for a human to pick from
  (`ask-matt`, bucket `README.md`s) isn't invoking anything, so it keeps `/skill`-style names as
  plain labels."

And a hard carve-out, added after the convention shipped and broke six call sites
([`.changeset/user-invoked-skill-invocation.md`](https://github.com/mattpocock/skills/blob/6654f6b/.changeset/user-invoked-skill-invocation.md)):

> This whole convention only holds when the named skill is **model-invoked**. … When a step's
> precondition is a user-invoked skill (e.g. `setup-matt-pocock-skills`), phrase it as an instruction
> for the human to act on: "tell the user to run `/setup-matt-pocock-skills`", never as a Skill tool
> call.

Within a skill folder, the second mechanism is a plain relative **file include** by markdown link
(`[ADR-FORMAT.md](./ADR-FORMAT.md)`), used only for a skill's own sibling files. The third is a
**subagent spawn**, described in prose (§4).

### 1.4 The actual graph

Every edge in the shipped set, from `grep -rn "Skill tool" skills`:

| Caller                                   | Callee                                           | Mechanism                                                      |
| ---------------------------------------- | ------------------------------------------------ | -------------------------------------------------------------- |
| `grill-with-docs`                        | `grilling`, `domain-modeling`                    | Skill tool ×2 (its entire body)                                |
| `grill-me`                               | `grilling`                                       | Skill tool                                                     |
| `triage`                                 | `grilling`, `domain-modeling`                    | Skill tool ×2, step 4                                          |
| `wayfinder`                              | `grilling`, `domain-modeling`                    | Skill tool ×2, at destination-naming and as default resolution |
| `wayfinder`                              | `research`                                       | Skill tool, inside a spawned subagent                          |
| `wayfinder`                              | `prototype`                                      | Skill tool, for `wayfinder:prototype` tickets                  |
| `improve-codebase-architecture`          | `codebase-design`, `grilling`, `domain-modeling` | Skill tool, three separate steps                               |
| `tdd`                                    | `codebase-design`                                | Skill tool, when interface shape is in question                |
| `retro` (in-progress)                    | `writing-for-agents`                             | Skill tool, step 1                                             |
| `setup-ts-deep-modules` (in-progress)    | `codebase-design`                                | Skill tool                                                     |
| `implement`                              | `tdd`, `code-review`                             | **bare `/tdd`, `/code-review` prose** (not yet migrated)       |
| `code-review`                            | Standards + Spec reviewers                       | subagent spawn, prompts built inline                           |
| `codebase-design` → `DESIGN-IT-TWICE.md` | 3+ interface designers                           | subagent spawn, briefs built inline                            |
| `improve-codebase-architecture`          | codebase walker                                  | subagent spawn                                                 |
| `grilling`                               | fact-finder                                      | subagent spawn, ad hoc per question                            |

**Leaves (model-invoked primitives, called by others, call nobody):**
`grilling`, `domain-modeling`, `codebase-design`, `research`, `prototype`, `writing-for-agents`,
`wizard`, `resolving-merge-conflicts`, `diagnosing-bugs`.

**Orchestrators (user-invoked, compose leaves):**
`grill-with-docs` (the thinnest possible composite: two Skill tool calls and nothing else),
`grill-me`, `triage`, `wayfinder`, `improve-codebase-architecture`, `implement`, `to-spec`,
`to-tickets`.

**Router (names skills, fires none):** `ask-matt`.
**Precondition (user-invoked, called by nobody, only named to the human):** `setup-matt-pocock-skills`.

`ask-matt` describes the whole thing as one main flow plus on-ramps
([`ask-matt/SKILL.md`](https://github.com/mattpocock/skills/blob/6654f6b/skills/engineering/ask-matt/SKILL.md)):
`grill-with-docs → to-spec → to-tickets → implement → code-review`, with `triage`,
`diagnosing-bugs`, and `wayfinder` merging on, and:

> Two model-invoked references that run _beneath_ the other skills, each the single source of truth
> for its vocabulary.

`CLAUDE.md` makes keeping the router honest a maintenance obligation:

> whenever you add, rename, remove, or change how a user-reachable skill fits the flows, re-read
> `ask-matt`'s `SKILL.md` and update it so the map stays accurate: a new skill it never mentions, or
> a stale one it still routes to, is a router that lies.

**Copy this.** The thin-composite shape (`grill-with-docs` is literally one line) is the cheapest way
to give a human a memorable entry point over primitives, at zero context cost. Our `/grill-afk` is
the same object: an orchestrator over primitives, and its subagents should reach shared material by
name, not by path.

---
