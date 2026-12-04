## Anthropic — [Building effective agents](https://www.anthropic.com/engineering/building-effective-agents)

- **Bound iterations by default.** On agents generally: "The task often terminates upon
  completion, but it's also common to include stopping conditions (such as a maximum number
  of iterations) to maintain control."
- **The evaluator-optimizer workflow is conditional, not default.** "One LLM call generates
  a response while another provides evaluation and feedback in a loop … particularly
  effective when we have clear evaluation criteria, and when iterative refinement provides
  measurable value. The two signs of good fit are, first, that LLM responses can be
  demonstrably improved when a human articulates their feedback; and second, that the LLM
  can provide such feedback."
- **A separate pass beats a combined one when it's a distinct concern.** Under
  parallelization: "one model instance processes user queries while another screens them …
  tends to perform better than having the same LLM call handle both guardrails and the core
  response."
- **The overriding principle is minimalism**: "find the simplest solution possible, and only
  increase complexity when needed … you should consider adding complexity only when it
  demonstrably improves outcomes." A single pass is the default; a reviewer loop must earn
  its cost.
