## 5. Frontmatter and description conventions

### 5.1 Fields actually in use

Across all 37 `SKILL.md` files, exactly four keys appear:

| Field                            | Used by                                         | Notes                                                                                                                        |
| -------------------------------- | ----------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `name`                           | all                                             | matches the folder name                                                                                                      |
| `description`                    | all                                             | see below; quoted only when it contains a `:` (there is a changeset, `fix-yaml-frontmatter-colons.md`, for exactly that bug) |
| `disable-model-invocation: true` | all user-invoked skills (22 of 37)              | never set to `false`; omitted for model-invoked                                                                              |
| `argument-hint`                  | `handoff`, `claude-handoff`, `teach`, `loop-me` | e.g. `argument-hint: "What would you like to learn about?"`                                                                  |

**No `tools:`, no `allowed-tools:`, no `skills:`, no `model:`, no `license`, no `version`.**
Dependencies are prose, not frontmatter. The collection is silent on tool restriction entirely.

### 5.2 The description convention

The description's job is defined by invocation mode
([`SKILL-MECHANICS.md`](https://github.com/mattpocock/skills/blob/6654f6b/skills/productivity/writing-for-agents/SKILL-MECHANICS.md)):

> - A **model-invoked** skill keeps a `description`, so the agent can fire it autonomously … The
>   description is the skill's top-level context pointer, forced to stay loaded at all times:
>   permanent context load in exchange for discoverability. … Mechanics: omit
>   `disable-model-invocation`, and write a model-facing description carrying the trigger branches…
> - A **user-invoked** skill strips the description from the agent's reach … Zero context load, but
>   it spends cognitive load: you are the index that must remember it exists. Mechanics: set
>   `disable-model-invocation: true`; the `description` becomes human-facing: a one-line summary,
>   trigger lists stripped.

The observable convention, from `writing-for-agents`'s **context pointer** section:

> A pointer does two jobs: state what the material is, and list the **branches** that should trigger
> reaching it (a branch is a distinct case the document handles, so different runs take different
> paths through it). Every word of an always-loaded pointer costs on every turn, so it earns even
> harder pruning than the body:
>
> - **Front-load the leading word**: the pointer is where it does its triggering work.
> - **One trigger per branch.** Synonyms that rename a single branch are one branch written twice;
>   collapse them and keep only genuinely distinct branches.
> - **Cut identity the body already carries.**

You can see the rule applied and then re-applied. Model-invoked descriptions are `<what it does>.
Use when <branch>, <branch>, or <branch>.`:

> `diagnosing-bugs`: Diagnosis loop for hard bugs and performance regressions. Use when the user says
> "diagnose"/"debug this", or reports something broken/throwing/failing/slow.

And `domain-modeling`'s description was deliberately rewritten toward concrete artefacts
([`.changeset/domain-modeling-trigger-context-adr.md`](https://github.com/mattpocock/skills/blob/6654f6b/.changeset/domain-modeling-trigger-context-adr.md)):

> trigger on discussing codebase terminology and on writing or editing a CONTEXT.md or an ADR
> directly, replacing the narrower "pin down domain terminology or a ubiquitous language" / "record
> an architectural decision" phrasing. Also drops the "another skill needs to maintain the domain
> model" caveat, since that's the invoking skill's job to state explicitly, not this description's.

Note the last clause: **the caller states the dependency, not the callee's description.** Our locally
installed `domain-modeling` still carries the old, superseded phrasing (§7).

User-invoked descriptions are bare one-liners with no triggers at all: `wait-what`: "Stop. That last
message did not land: re-pitch it."

### 5.3 Related writing levers worth naming

`writing-for-agents` is the collection's densest document and three of its levers bear directly on a
context doc:

- **The two loads.** "**Context load** is the cost of always-loaded material … **Cognitive load** is
  the cost on the human: which documents exist and when to reach for each. The human is the index."
- **Leading words.** "A **leading word** is a compact concept already living in the model's
  pretraining that the agent thinks with while running the document (_lesson_, _fog of war_, _tracer
  bullets_). … a made-up word recruits no priors: you pay in definition tokens what a pretrained word
  gives free; reach for an existing word first."
- **Negation is a failure mode.** "steering by prohibition drags the forbidden behaviour into context
  and makes it _more_ available … Prompt the **positive**."
- **Completion criteria have clarity and demand.** "'Every modified model accounted for' forces
  thorough work where 'produce a change list' does not."

---
