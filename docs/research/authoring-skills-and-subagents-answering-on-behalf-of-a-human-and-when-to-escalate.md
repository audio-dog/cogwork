## 5. Answering on behalf of a human, and when to escalate

### Persona / principles corpus — no first-party guidance for the specific case

**Documentation gap.** There is no Anthropic first-party guidance on prompting a model to answer *as a specific
named human* from a written persona or principles corpus. Nothing in the Claude Code, Agent SDK, or prompt
engineering docs addresses proxying an individual. Treat any such design as unsupported by documentation.

The adjacent, genuinely first-party material is generic role/character prompting:

- [Give Claude a role](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices#give-claude-a-role):
  "Setting a role in the system prompt focuses Claude's behavior and tone for your use case. Even a single
  sentence makes a difference."
- [Keep Claude in character](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/increase-consistency):
  "Use system prompts to set the role... When setting up the character, provide detailed information about the
  personality, background, and any specific traits or quirks. This helps the model better emulate and
  generalize the character's traits." And: "Prepare Claude for possible scenarios: Provide a list of common
  scenarios and expected responses in your prompts. This 'trains' Claude to handle diverse situations without
  breaking character."
- Same page, [use retrieval for contextual consistency](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/increase-consistency):
  ground responses in a fixed information set and have the model cite which entry it used. This is the closest
  documented analogue to answering from a principles corpus — it is a retrieval-grounding technique, not a
  persona technique.
- [Constrain with examples](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/increase-consistency):
  "Provide examples of your desired output. This is more effective than abstract instructions."

### When to escalate to a human — documented

- Opus 5 task scoping ([prompting Claude Opus 5](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-opus-5)):
  "Make routine judgment calls yourself, and check in only when different readings of the request would lead to
  materially different work. If the request seems mistaken or a better approach exists, say so in a sentence
  and continue with the task as asked."
- Reversibility test ([balancing autonomy and safety](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices#balancing-autonomy-and-safety)):
  "You are encouraged to take local, reversible actions like editing files or running tests, but for actions
  that are hard to reverse, affect shared systems, or could be destructive, ask the user before proceeding."
- Agent design ([Building effective agents](https://www.anthropic.com/engineering/building-effective-agents)):
  agents can "pause for human feedback at checkpoints or when encountering blockers"; "it's also common to
  include stopping conditions (such as a maximum number of iterations) to maintain control"; "human review
  remains crucial for ensuring solutions align with broader system requirements."
- Interview pattern ([Let Claude interview you](https://code.claude.com/docs/en/best-practices#let-claude-interview-you)):
  the documented recipe is "Interview me in detail using the AskUserQuestion tool... Keep interviewing until
  we've covered everything, then write a complete spec to SPEC.md." Then start a fresh session to execute.
- `AskUserQuestion` mechanics: "each `AskUserQuestion` call supports 1-4 questions with 2-4 options each"
  ([SDK limitations](https://code.claude.com/docs/en/agent-sdk/user-input#limitations)). Questions stay open
  until answered unless `askUserQuestionTimeout` is set to `60s`/`5m`/`10m`; on timeout it "submits any options
  you'd already selected and tells Claude you may be away from your keyboard"
  ([AskUserQuestion behavior](https://code.claude.com/docs/en/tools-reference#askuserquestion-tool-behavior)).
  Clarifying questions are "especially common in plan mode."
- Delegation damping, if the skill should *not* fan out: the documented prompt is "Delegate to a subagent only
  for large tasks that are genuinely independent and parallelizable... Do not delegate work you can finish
  yourself in a handful of tool calls, and do not use subagents to verify or double-check your own work."
  Deterministic caps are `CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH` (default 3), `CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS`
  (default 20), and the SDK's `max_budget_usd`
  ([cap subagent depth, concurrency, and spend](https://code.claude.com/docs/en/agent-sdk/subagents#cap-subagent-depth-concurrency-and-spend)).
- Delegation prompt quality ([multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system)):
  "Each subagent needs an objective, an output format, guidance on the tools and sources to use, and clear task
  boundaries."
