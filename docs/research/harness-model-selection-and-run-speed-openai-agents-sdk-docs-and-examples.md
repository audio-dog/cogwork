## OpenAI — Agents SDK docs and examples

- **The evaluator loop is a first-class documented pattern, written as a bounded `while`:**
  "In each iteration of a `while` loop, run the task agent to produce an output, then run an
  evaluator agent to assess that output and provide feedback; stop when the evaluator says
  the output passes the required criteria"
  ([Agent orchestration](https://openai.github.io/openai-agents-python/multi_agent/)).
- **Hard turn limits are built into the runtime.** The runner loop raises
  `MaxTurnsExceeded` "when the agent's run exceeds the `max_turns` limit", and
  `error_handlers={"max_turns": …}` lets you return a controlled final output instead of an
  exception ([Running agents](https://openai.github.io/openai-agents-python/running_agents/)).
- **OpenAI's own judge example caps both sides of the loop.** In
  [`examples/agent_patterns/llm_as_a_judge.py`](https://github.com/openai/openai-agents-python/blob/main/examples/agent_patterns/llm_as_a_judge.py)
  the evaluator's instructions read "Never give it a pass on the first try. After 5
  attempts, you can give it a pass if the story outline is good enough - do not go for
  perfection", and the unattended ("auto mode") variant additionally hard-stops after 3
  rounds.
- **When a separate reviewer is worth it**: the orchestration page's tactics are to "have
  specialized agents that excel in one task, rather than having a general purpose agent",
  and to let an agent "introspect and improve. For example, run it in a loop, and let it
  critique itself" — i.e. self-critique in-loop is the cheap option, and a dedicated
  evaluator agent is the structured option when pass/fail criteria are explicit
  ([Agent orchestration](https://openai.github.io/openai-agents-python/multi_agent/)).

**Combined reading for cogwork (inference):** both vendors treat a reviewer loop as a
workflow you opt into when criteria are checkable, and both insist on an explicit iteration
cap with a "good enough" exit rather than convergence-to-perfection. A single generate pass
plus one bounded review pass matches both vendors' guidance; unbounded generate–review
cycles match neither.
