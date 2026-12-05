## Definition files

All from the [Subagents docs](https://cursor.com/docs/agent/subagents):

| Scope   | Locations                                                                                                         |
| ------- | ----------------------------------------------------------------------------------------------------------------- |
| Project | `.cursor/agents/`, plus `.claude/agents/` and `.codex/agents/` "(Claude compatibility)" / "(Codex compatibility)" |
| User    | `~/.cursor/agents/`, plus `~/.claude/agents/` and `~/.codex/agents/`                                              |

"Project subagents take precedence when names conflict. When multiple locations contain
subagents with the same name, `.cursor/` takes precedence over `.claude/` or `.codex/`."

Each subagent is a Markdown file with YAML frontmatter. The documented fields are `name`,
`description`, `model` (default `inherit`), `readonly`, and `is_background` — all optional.
