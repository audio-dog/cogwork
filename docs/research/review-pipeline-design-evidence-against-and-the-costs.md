## Evidence against, and the costs

**Anthropic's own production judge is consolidated.** In
[How we built our multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system):
"We experimented with multiple judges to evaluate each component, but found that a single LLM
call with a single prompt outputting scores from 0.0-1.0 and a pass-fail grade was the most
consistent and aligned with human judgements" — a five-criterion rubric (factual accuracy,
citation accuracy, completeness, source quality, tool efficiency) in _one_ call. This is the most
directly comparable production data point and it contradicts the fan-out default.

**Fan-out cost is measured.** The same post: agents use ~4× more tokens than chat, and
"multi-agent systems use about 15× more tokens than chats"; they are only economical "where the
value of the task is high enough to pay for the increased performance," and — pointedly — "most
coding tasks involve fewer truly parallelizable tasks than research."

**Duplication and gaps are the documented failure mode of fan-out.** Same post: "Without detailed
task descriptions, agents duplicate work, leave gaps, or fail to find necessary information."
Overlapping reviewer charters (simplifier vs complexity-skeptic) are exactly this shape
**(inference)**.

**Debate-style multi-agent gains may be an inference-cost artifact.**
[Du et al. (arXiv:2305.14325)](https://arxiv.org/abs/2305.14325) report multiagent debate improves
reasoning and factuality, but
[Huang et al. (arXiv:2310.01798)](https://arxiv.org/abs/2310.01798) re-tested it cost-matched:
"its efficacy is no better than self-consistency when considering an equivalent number of
responses."

**Adversarial critics measurably over-report.**
[CriticGPT (arXiv:2407.00215)](https://arxiv.org/abs/2407.00215) quantifies the "always finds
something" effect: "the rate of nitpicks and hallucinated bugs is much higher for models than for
humans," and "the probability of catching a bug increases with the number of claims that a
critique makes … models which hallucinate bugs more often are also more likely to catch
human-inserted and previously detected bugs." Recall and false positives rise together; a persona
prompted to always attack sits at the noisy end of that curve. OpenAI's own
[LLM-as-judge example](https://github.com/openai/openai-agents-python/blob/main/examples/agent_patterns/llm_as_a_judge.py)
even _instructs_ the judge to "Never give it a pass on the first try" — forced findings are a
prompt choice, and an avoidable one.
