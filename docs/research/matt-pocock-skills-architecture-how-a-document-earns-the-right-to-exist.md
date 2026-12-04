## 6. How a document earns the right to exist

Every document type in the collection carries an explicit bar. Collected:

**ADR: the three-part bar** ([`ADR-FORMAT.md`](https://github.com/mattpocock/skills/blob/6654f6b/skills/engineering/domain-modeling/ADR-FORMAT.md)):

> 1. **Hard to reverse**: the cost of changing your mind later is meaningful
> 2. **Surprising without context**: a future reader will look at the code and wonder "why on earth
>    did they do it this way?"
> 3. **The result of a real trade-off**: there were genuine alternatives and you picked one for
>    specific reasons
>
> If a decision is easy to reverse, skip it: you'll just reverse it. If it's not surprising, nobody
> will wonder why. If there was no real alternative, there's nothing to record beyond "we did the
> obvious thing."

…with a seven-item "What qualifies" list (architectural shape, integration patterns, lock-in
technology choices, boundary and scope decisions, deliberate deviations, constraints not visible in
the code, non-obvious rejected alternatives) and the note that "The explicit no-s are as valuable as
the yes-s."

**ADR format bar: one paragraph is enough.** "That's it. An ADR can be a single paragraph. The value
is in recording *that* a decision was made and *why*, not in filling out sections."

**`CONTEXT.md`: a project-specificity test**
([`CONTEXT-FORMAT.md`](https://github.com/mattpocock/skills/blob/6654f6b/skills/engineering/domain-modeling/CONTEXT-FORMAT.md)):

> **Only include terms specific to this project's context.** General programming concepts (timeouts,
> error types, utility patterns) don't belong even if the project uses them extensively. Before
> adding a term, ask: is this a concept unique to this context, or a general programming concept?
> Only the former belongs.

…plus a purity rule from the skill itself: "`CONTEXT.md` should be totally devoid of implementation
details. Do not treat `CONTEXT.md` as a spec, a scratch pad, or a repository for implementation
decisions. It is a glossary and nothing else."

**`.out-of-scope/`: durability, and a hard exclusion**
([`OUT-OF-SCOPE.md`](https://github.com/mattpocock/skills/blob/6654f6b/skills/engineering/triage/OUT-OF-SCOPE.md)):

> The reason should be durable. Avoid referencing temporary circumstances ("we're too busy right
> now"); those aren't real rejections, they're deferrals.

> Do **not** write here when something is closed as `wontfix` because it's **already implemented**.
> That's a built feature, not a rejected one; recording it would poison the dedup checks with false
> rejections.

**Learning records: an evidence bar and an explicit non-qualifying list.** Four qualifying triggers
(demonstrated understanding, disclosed prior knowledge, corrected misconception, mission shift), then:

> - Material that was merely covered. Coverage is not learning. Wait for evidence.
> - Anything already captured tersely in [[GLOSSARY.md]] as a term definition. Don't duplicate.
> - Session-by-session activity logs. Learning records are not a journal: they are decision-grade
>   insights.

**Wayfinder ticket versus fog: a statability test.**

> **Fog or ticket?** The test is whether you can state the question precisely now, _not_ whether you
> can answer it now.

…and a third bucket, **Out of scope**, separated on a different axis: "Scope, not sharpness, lands it
here."

**ADR offer discipline** (`improve-codebase-architecture`): "Only offer when the reason would actually
be needed by a future explorer to avoid re-suggesting the same thing; skip ephemeral reasons ('not
worth it right now') and self-evident ones."

**Any agent-facing document: the no-op test** (`writing-for-agents`):

> Hunt **no-ops** sentence by sentence: an instruction the model already obeys by default pays load
> to say nothing. The test (does it change behaviour versus the default?) is model-relative, not
> reader-relative: two people disagreeing about a no-op disagree about the default, and settle it by
> running the document, not by debate.

…and the named decay mode:

> Without a pruning discipline the default fate is **sediment**: stale layers that settle because
> adding feels safe and removing feels risky, until you must core down through them to find what is
> still live.

**Docs pages: a "Done when" checklist.** `.agents/writing-docs.md` ends with fifteen checkable
conditions, including an honesty bar on invented content: "the count stays honest to the evidence. A
well-discussed skill earns six; an obscure one earns one or two, or none at all. Padding a thin skill
out to match a rich one is how the section fills with questions nobody has."

**Meta-bar for existence itself** (`retro`): "Docs: use docs as references files, pointed to by other
files. **Look for existing docs before writing new ones.**"

---
