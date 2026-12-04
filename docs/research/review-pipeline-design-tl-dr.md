## TL;DR

1. **Ponytail is not a separate simplification pass.** It is an always-on ruleset injected at
   session start and active on every response — simplification happens *during* generation. Its
   `/ponytail-review` command is an on-demand, diff-scoped, **report-only** complexity review that
   explicitly excludes correctness, security, and performance and never applies fixes. Ponytail's
   benchmark claim is that a detailed upfront ruleset beats a *short* upfront prompt (which was
   erratic and dropped a safety guard), not that a post-hoc pass beats upfront instruction.
   cogwork's edit-making code-simplifier pass diverges from its inspiration on both counts.
2. **Focused vs consolidated reviewers: the primary evidence splits.** Decomposed per-criterion
   evaluation beats holistic judging in the research literature (Branch-Solve-Merge +26%
   human-agreement, ChatEval multi-persona referees). But Anthropic's own production experience is
   the counterweight: for their research evaluator they "experimented with multiple judges to
   evaluate each component, but found that a single LLM call with a single prompt … was the most
   consistent"; multi-agent systems burn ~15× chat tokens; and "most coding tasks involve fewer
   truly parallelizable tasks than research."
3. **Critique works when the feedback is external; upfront instruction wins when the knowledge
   fits in the prompt.** Intrinsic self-correction *degrades* reasoning (Huang et al.), and
   folding the feedback prompt's knowledge into the initial instruction beat self-correction in
   their tests. Trained external critics genuinely catch more bugs than human reviewers
   (CriticGPT) but nitpick and hallucinate bugs at much higher rates than humans — measured
   support for the "always finds something" worry. Fresh-context review is vendor-recommended;
   evidence that a *different model* reviews better than a fresh-context same model is thin.
4. **Bound the loop.** Anthropic lists max-iteration stopping conditions as standard agent
   design and scopes the evaluator-optimizer loop to tasks with clear criteria where iteration
   measurably helps. OpenAI's SDK ships `max_turns` → `MaxTurnsExceeded`, and its own LLM-as-judge
   example hard-caps rounds and instructs the judge: "do not go for perfection".
5. **Cheap models for mechanical checks, clean context for reviewers.** Both vendors document
   the cascade: route simple classification-shaped tasks to small models, keep judgment on strong
   models. CriticGPT shows specialization beats scale (a trained critic ≈ 30× pre-training
   compute of naive scale-up). Claude Code's guidance is unambiguous on context: a reviewer in a
   fresh subagent context "sees only the diff and the criteria you give it, not the reasoning that
   produced the change," and "a fresh context improves code review since Claude won't be biased
   toward code it just wrote."
6. **Risk-based selection has precedent as *scoping*, not as *skipping*.** Google's Tricorder and
   Semgrep run analysis on every change but scope it to the diff, dispatch analyzers by what the
   change touches, and enforce a <10% effective false-positive budget with removal of noisy
   analyzers. Anthropic's multi-agent post embeds explicit effort-scaling rules by task
   complexity. I found no primary source that gates *whether* a security review runs on a
   trust-boundary heuristic; the documented practice is always-run, diff-scoped, FP-budgeted.

---

# Question 1 — Ponytail: design and claims
