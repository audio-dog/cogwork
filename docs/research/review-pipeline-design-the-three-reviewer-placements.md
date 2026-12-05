## The three reviewer placements

- **Same model, same context (self-review).** The weakest configuration in the evidence. Huang et
  al. above; plus a measured bias mechanism:
  [Panickssery et al. (arXiv:2404.13076)](https://arxiv.org/abs/2404.13076) show LLM evaluators
  score their own outputs higher than humans judge them, and fine-tuning reveals "a linear
  correlation between self-recognition capability and the strength of self-preference bias."
  [G-Eval](https://arxiv.org/abs/2303.16634) likewise flags "the potential concern of LLM-based
  evaluators having a bias towards the LLM-generated texts."
- **Fresh-context reviewer (same or unspecified model).** This is what the vendor guidance
  recommends, in plain words.
  [Claude Code best practices](https://www.anthropic.com/engineering/claude-code-best-practices):
  "A fresh context improves code review since Claude won't be biased toward code it just wrote"
  (Writer/Reviewer sessions), and for the in-run version: "A reviewer running in a fresh subagent
  context sees only the diff and the criteria you give it, not the reasoning that produced the
  change, so it evaluates the result on its own terms" — with a bundled `/code-review` skill that
  does exactly this once, returning findings to the implementing session.
- **Different-model reviewer.** Evidence is thin. CriticGPT is a different (specially trained)
  model and works, but the comparison there is critic-vs-human, not critic-vs-fresh-same-model.
  The self-preference mechanism (Panickssery et al.) predicts a different model escapes the bias
  **(inference)** — but no primary source I found measures fresh-context-same-model against
  different-model on code review quality. Claude Code's docs treat cross-model subagents purely
  as a cost lever, not a quality one.

**The strongest external feedback is deterministic.** Both Huang et al. (external feedback works
where intrinsic critique fails) and Anthropic's coding-agent appendix ("Code solutions are
verifiable through automated tests; agents can iterate on solutions using test results as
feedback," [Building effective agents](https://www.anthropic.com/engineering/building-effective-agents))
put tests/typecheck — cogwork's existing hard gate — above LLM opinion as the fix-loop signal.

---

# Question 4 — Bounding the loop

**Anthropic, [Building effective agents](https://www.anthropic.com/engineering/building-effective-agents):**
two separate statements. On agents generally: "it's also common to include stopping conditions
(such as a maximum number of iterations) to maintain control." On the evaluator-optimizer
workflow specifically, it is scoped to tasks where "we have clear evaluation criteria, and when
iterative refinement provides measurable value" — the loop is opt-in per task class, not a
default, and the two fit signs are that articulated feedback demonstrably improves the output and
the LLM can produce such feedback.

**OpenAI Agents SDK:** the runner loop hard-fails on budget: "If we exceed the `max_turns`
passed, we raise a `MaxTurnsExceeded` exception"
([Running agents](https://openai.github.io/openai-agents-python/running_agents/)); `error_handlers`
can convert that into a controlled final output instead of a crash. The
[practical guide](https://cdn.openai.com/business-guides-and-resources/a-practical-guide-to-building-agents.pdf)
lists "reaching a maximum number of turns" among the normal exit conditions of any run loop.

**OpenAI's own LLM-as-judge pattern** ([`examples/agent_patterns/llm_as_a_judge.py`](https://github.com/openai/openai-agents-python/blob/main/examples/agent_patterns/llm_as_a_judge.py))
shows the concrete shape of a bounded evaluator loop: a structured verdict
(`pass | needs_improvement | fail`), loop-until-pass, an unconditional round cap in automation
(`max_rounds = 3` in auto mode, "stopping after limited rounds"), and — in the judge's own
instructions — "After 5 attempts, you can give it a pass if the story outline is good enough —
**do not go for perfection**." The [OpenAI Agents SDK orchestration docs](https://openai.github.io/openai-agents-python/multi_agent/)
describe the same pattern declaratively: "run the task agent to produce an output, then run an
evaluator agent to assess that output and provide feedback; stop when the evaluator says the
output passes the required criteria."

**Concrete single-bounded-fix-round pattern the sources support (composed, inference):** review
once → implementer fixes → deterministic gate re-runs (tests/typecheck, the external feedback
that works per Huang et al.) → ship, with re-review either skipped or limited to verifying the
named findings, and the judge instructed with an explicit pass bar and an anti-perfection clause.
No primary source recommends unbounded fix→re-review→re-gate cycling; every documented loop has
a cap or a pass-criteria exit, usually both.

---

# Question 5 — Review placement and model choice
