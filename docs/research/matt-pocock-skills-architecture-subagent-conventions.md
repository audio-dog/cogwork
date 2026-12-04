## 4. Subagent conventions

**There is no `.claude/agents/` directory in the repo.** Every `agents/` folder under `skills/` holds
exactly one file, `openai.yaml`, which is Codex UI metadata, not a subagent definition:

```yaml
interface:
  display_name: "Research"
  short_description: "Research from high-trust sources"
```

…plus, for user-invoked skills, `policy.allow_implicit_invocation: false`. The repo states the
pairing rule: "Keep the two in sync: a skill is user-invoked in both harnesses or neither."

So the collection defines **no persistent subagent files**. Every subagent is constructed inline by
the parent skill at spawn time. That is itself the repo-agnosticism strategy: there is no file that
could hard-code a repo fact.

### 4.1 How material is handed over

Both mechanisms are used, and the choice is deliberate and stated.

**Paste it in, when the subagent cannot otherwise reach it.** `code-review`:

> **Standards sub-agent prompt** should include:
>
> - The full diff command and commit list.
> - The list of standards-source files you found in step 3, **plus the smell baseline from step 3
>   pasted in full** (the sub-agent has no other access to it).

The parenthetical is the reasoning: the smell baseline lives in the parent's `SKILL.md`, which the
subagent will not load, so it must travel in the prompt. By contrast the standards-source files are
handed over as *a list of paths*, because the subagent can open those itself.

**Name what to read, when it is on disk.** `DESIGN-IT-TWICE.md`:

> Prompt each sub-agent with a separate technical brief (file paths, coupling details, dependency
> category from [DEEPENING.md](DEEPENING.md), what sits behind the seam). The brief is independent of
> the user-facing problem-space explanation in Step 1. …
>
> Include both [SKILL.md](SKILL.md) vocabulary and CONTEXT.md vocabulary in the brief so each
> sub-agent names things consistently with the architecture language and the project's domain
> language.

**Tell it to call a skill.** `wayfinder` hands its research subagents no material at all, only an
instruction: "spin up a subagent that calls the Skill tool with 'research' to resolve it in
parallel". The subagent then re-derives everything it needs, including where to save its notes.

### 4.2 Stated reasoning for using a subagent at all

Three distinct reasons appear:

- **Context isolation.** `code-review`: "Both axes run as **parallel sub-agents** so they don't
  pollute each other's context, then this skill aggregates their findings." And the aggregation rule
  guards it: "Do **not** merge or rerank findings, because the two axes are deliberately separate."
- **Not blocking the human.** `grilling`: "When a frontier question needs a fact from the environment
  … dispatch a sub-agent to find it; don't ask the user for anything you could look up yourself.
  Don't block on it: a running exploration is an unsettled prerequisite, so only the questions
  downstream of it wait for the sub-agent to report; ask the rest of the frontier now."
- **Hiding post-completion steps across a real boundary.** `writing-for-agents`:
  "Hiding only works across a real context boundary (a hand-off or a subagent dispatch; an inline
  call leaves the later steps in context and clears nothing)."

`ask-matt`'s phase-boundary tree adds the selection rule: a subagent is the right answer when "the
task can be done AFK … scoped tightly enough to run with you away from the keyboard, no steering".

### 4.3 The rule most relevant to us

`wayfinder`'s HITL/AFK split names, and forbids, exactly the failure mode an `understudy` risks:

> Every ticket is either **HITL** (human in the loop, worked _with_ a human who speaks for
> themselves) or **AFK**, driven by the agent alone. A HITL ticket only resolves through that live
> exchange; the agent never stands in for the human's side of it (**a grilling agent that answers its
> own questions has broken this**).

Our `griller`/`understudy` pair is a deliberate, eyes-open violation of that rule, which is precisely
why the understudy's answers must be **cited to the written record**. That is the design constraint
`docs/agents/technical-disposition.md` already encodes ("Cite what you resolve from … An answer that
no source entails is not wrong, but it is a weaker kind of answer and must be marked as one"). The
product-context doc's job is to widen the set of questions the understudy can honestly cite.

---
