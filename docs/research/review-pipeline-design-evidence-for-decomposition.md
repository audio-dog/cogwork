## Evidence for decomposition

**Anthropic, [Building effective agents](https://www.anthropic.com/engineering/building-effective-agents)**
(parallelization/sectioning): "For complex tasks with multiple considerations, LLMs generally
perform better when each consideration is handled by a separate LLM call, allowing focused
attention on each specific aspect." Its worked example of the voting variant is literally this
stage: "Reviewing a piece of code for vulnerabilities, where several different prompts review and
flag the code if they find a problem." The same post's routing section warns that "optimizing for
one kind of input can hurt performance on other inputs" — the argument against one rubric-stuffed
prompt.

**Claude Code [subagents docs](https://code.claude.com/docs/en/sub-agents)**: subagents exist to
"specialize behavior with focused system prompts for specific domains" and run "in its own
context window," returning only the summary — the mechanism cogwork already uses.

**OpenAI [Agents SDK orchestration docs](https://openai.github.io/openai-agents-python/multi_agent/)**:
"Have specialized agents that excel in one task, rather than having a general purpose agent that
is expected to be good at anything." The
[practical guide](https://cdn.openai.com/business-guides-and-resources/a-practical-guide-to-building-agents.pdf)
gives the split criteria: split when "prompts contain many conditional statements (multiple
if-then-else branches), and prompt templates get difficult to scale," or when tools overlap.

**Decomposed evaluation literature.**
[Branch-Solve-Merge (arXiv:2310.15123)](https://arxiv.org/abs/2310.15123) decomposes LLM response
evaluation into per-criterion branches solved independently and merged; it "improves LLM-human
agreement … by up to absolute 26%" over zero-shot and self-consistency baselines and reduces
position bias by up to 50% — but note the branches are parallel *calls of one model program*, not
independent persona agents. [ChatEval (arXiv:2308.07201)](https://arxiv.org/abs/2308.07201) is
the closest to cogwork's persona fan-out: a "multi-agent referee team" where each agent gets a
distinct persona, which "aligns better with human preferences compared with single-agent-based
approaches," and its ablations "demonstrate the necessity of diverse role prompts" — same prompt
for every agent loses the benefit. [G-Eval (arXiv:2303.16634)](https://arxiv.org/abs/2303.16634)
shows a related smaller move: making one judge expand explicit evaluation criteria into
chain-of-thought evaluation steps improves human correlation over bare scoring.
