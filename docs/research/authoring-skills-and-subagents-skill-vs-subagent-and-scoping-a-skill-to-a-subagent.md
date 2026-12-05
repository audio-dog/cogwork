## 4. Skill vs subagent, and scoping a skill to a subagent

### When to use which

[Skill vs Subagent](https://code.claude.com/docs/en/features-overview#compare-similar-features): "**Skills**
are reusable content you can load into any context. **Subagents** are isolated workers that run separately from
your main conversation." Use a subagent "when you need context isolation or when your context window is getting
full."

[Choose between subagents and main conversation](https://code.claude.com/docs/en/sub-agents#choose-between-subagents-and-main-conversation)
says to use the **main conversation** when "the task needs frequent back-and-forth or iterative refinement" and
adds: "Consider Skills instead when you want reusable prompts or workflows that run in the main conversation
context rather than isolated subagent context." That is the direct doctrinal support for keeping an interview
loop on the main thread.

The Anthropic blog frames it as visibility: "Use a subagent when a side task like deep search, a log analysis
pass, or a dependency audit would clutter your main conversation with intermediate results you won't reference
again"
([Steering Claude Code](https://claude.com/blog/steering-claude-code-skills-hooks-rules-subagents-and-more)).

### Yes, a skill can be scoped to a subagent — in both directions

[Run skills in a subagent](https://code.claude.com/docs/en/skills#run-skills-in-a-subagent) documents the pair:

| Approach                     | System prompt            | Task                        | Also loads                                          |
| ---------------------------- | ------------------------ | --------------------------- | --------------------------------------------------- |
| Skill with `context: fork`   | From agent type          | SKILL.md content            | CLAUDE.md, except when the agent is Explore or Plan |
| Subagent with `skills` field | Subagent's markdown body | Claude's delegation message | Preloaded skills + CLAUDE.md                        |

`context: fork` details:

- "The skill content becomes the prompt that drives the subagent. It won't have access to your conversation history."
- `agent:` picks the type — built-in `Explore`, `Plan`, `general-purpose`, or any `.claude/agents/` subagent.
  Omitted means `general-purpose`.
- Runs in the background by default; `background: false` waits in the invoking turn (v2.1.218+). Claude Code
  waits regardless in `-p`/SDK sessions, with `CLAUDE_CODE_DISABLE_BACKGROUND_TASKS=1`, when an earlier run of
  the same skill is still going, or when a scheduled task fires it.
- Warning from the docs: "`context: fork` only makes sense for skills with explicit instructions. If your skill
  contains guidelines like 'use these API conventions' without a task, the subagent receives the guidelines but
  no actionable prompt, and returns without meaningful output."
- A backgrounded fork gets the narrower background toolset; `background: false` restores the full set.
- Background fork edits fall outside session checkpoints, so `/rewind` will not undo them.

`skills:` preload details ([preload skills](https://code.claude.com/docs/en/sub-agents#preload-skills-into-subagents)):
full content injected at startup; the subagent can still invoke unlisted skills through the `Skill` tool;
skills with `disable-model-invocation: true` cannot be preloaded; a missing skill logs a warning. To block skill
use entirely, omit `Skill` from `tools` or add it to `disallowedTools`.

Caveat for the teams path: "The `skills` and `mcpServers` frontmatter fields in a subagent definition are not
applied when that definition runs as a teammate"
([agent teams](https://code.claude.com/docs/en/agent-teams#use-subagent-definitions-for-teammates)).
