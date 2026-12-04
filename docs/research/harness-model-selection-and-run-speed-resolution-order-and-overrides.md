## Resolution order and overrides

Claude Code resolves a subagent's model in this order
([Choose a model](https://code.claude.com/docs/en/sub-agents)):

1. The **per-invocation `model` parameter** Claude passes on the Agent tool call. It also
   sticks across resumes (v2.1.211+).
2. The definition's **`model` frontmatter**, where `inherit` selects the main conversation's
   model.
3. The **`CLAUDE_CODE_SUBAGENT_MODEL`** environment variable.
4. The **main conversation's model**.

Two wrinkles, both documented on the same page:

- A **family alias resolves to the main conversation's exact model** when the main model
  belongs to that family (including any `[1m]` suffix), so the subagent keeps the extended
  context window. An alias in `CLAUDE_CODE_SUBAGENT_MODEL` always resolves to the version
  the alias points to.
- The environment variable is only a *default*. To force one model onto every subagent, set
  **`CLAUDE_CODE_SUBAGENT_MODEL_FORCE=1`** as well (v2.1.257+;
  [Run every subagent on one model](https://code.claude.com/docs/en/sub-agents)). Before
  v2.1.251 the variable overrode everything including `model: inherit` — the
  [CHANGELOG](https://github.com/anthropics/claude-code/blob/main/CHANGELOG.md) records the
  flip: "Changed `CLAUDE_CODE_SUBAGENT_MODEL` to set the default subagent model rather than
  override everything."

Subagents can also be defined ad hoc with the `--agents` JSON flag, which accepts the same
`model` field ([sub-agents page](https://code.claude.com/docs/en/sub-agents)). The built-in
Explore agent inherits the main model (capped at Opus on the Claude API); a user-defined
subagent named `Explore` with `model: haiku` overrides it
([built-in subagents](https://code.claude.com/docs/en/sub-agents)).
