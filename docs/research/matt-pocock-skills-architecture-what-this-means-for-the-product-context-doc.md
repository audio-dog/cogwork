## 8. What this means for the product-context doc

Concretely, in the collection's idiom:

1. **Make it a `docs/agents/` doc with an `AGENTS.md` pointer.** This repo's `AGENTS.md` already has
   the `## Agent skills` block with four sub-blocks; `### Technical disposition` is already the
   fourth. A product-context doc is either a fifth sub-block or a section inside the disposition doc.
   Follow the block's existing shape: one line of summary, then `See docs/agents/<name>.md`.

2. **Refer to it by role, not by path, from the consuming skills.** `/grill-afk` and its `understudy`
   should say "the repo's product context, which should have been provided to you" and let the
   `AGENTS.md` pointer resolve it, exactly as `wayfinder` does for the issue tracker. That is the
   whole of the repo-agnosticism mechanism.

3. **Decide hard or soft, then write the pointer to match** (ADR-0001). An understudy without product
   context gives fuzzier answers, not wrong ones, so it is a **soft** dependency: vague prose, no
   setup nag, and **proceed silently** when the doc is absent.

4. **Create it lazily and update it inline.** No eager scaffold. The doc comes into existence when the
   first durable product fact is settled, and every subsequent grilling session that settles one
   appends to it in the same turn. That is `domain-modeling`'s discipline verbatim, and it is the
   only liveness mechanism in the collection that demonstrably works.

5. **Give it a bar, and write the bar into the doc.** Model it on the ADR triple. A candidate line
   earns its place when it is (a) durable rather than a deferral (`.out-of-scope/`'s test), (b) not
   derivable by reading the code (`writing-for-agents`'s cache test), and (c) load-bearing on a
   technical call the understudy would otherwise have to escalate. Add the non-qualifying list too:
   the learning-record format shows how much work an explicit "what does _not_ qualify" section does.

6. **Keep the boundary with `CONTEXT.md` and ADRs sharp.** `CONTEXT.md` is a glossary and nothing
   else; ADRs are settled reversals-that-would-hurt. Product context is the third thing: **trajectory
   and priorities**, the material neither of those two is allowed to hold. Say so in the doc, or it
   will silently absorb both.

7. **Hand it to the understudy by name, not by paste.** `code-review`'s rule is the discriminator: paste
   only what the subagent cannot otherwise reach. The understudy has `Read`, so name the doc and let
   it read. That also keeps the spawn prompt free of repo-specific content, which is what makes
   `/grill-afk` portable to another repo.

8. **Fix the local invocation drift first.** If `/grill-afk` composes `grilling` or `domain-modeling`,
   write those edges as `Call the Skill tool with "grilling"`, not `/grilling`. Upstream changed this
   precisely because the slash form "does not reliably cause it to load", and our installed copies are
   all still on the old form.

**Where the collection is silent, and we must decide ourselves:** it has no product/roadmap document
type, no schema or drift check for `docs/agents/*.md`, no mechanism for a skill to discover a config
doc it was not told about, and no convention for a document read by a subagent that answers _as_ a
human. Those four are ours to invent, not to copy.

---
