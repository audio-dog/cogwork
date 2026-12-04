## 2. Subagent format

### Frontmatter (`.claude/agents/*.md`)

Only `name` and `description` are required.
Source: [supported frontmatter fields](https://code.claude.com/docs/en/sub-agents#supported-frontmatter-fields).

| Field             | Notes                                                                                                                                                                      |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `name`            | Required. Lowercase + hyphens. Cannot contain `:` (reserved for plugin identifiers); such files are skipped with a debug-log error as of v2.1.218. Filename need not match |
| `description`     | Required. When Claude should delegate                                                                                                                                      |
| `tools`           | Allowlist. Inherits all subagent-available tools if omitted                                                                                                                |
| `disallowedTools` | Denylist, applied _before_ `tools`. Accepts `mcp__<server>`, `mcp__<server>__*`, `mcp__*`                                                                                  |
| `model`           | `sonnet`, `opus`, `haiku`, `fable`, full ID, or `inherit`. Defaults to `inherit`                                                                                           |
| `permissionMode`  | `default`, `acceptEdits`, `auto`, `dontAsk`, `bypassPermissions`, `plan`, or `manual` (alias for `default`, v2.1.200+)                                                     |
| `maxTurns`        | Max agentic turns before the subagent stops                                                                                                                                |
| `skills`          | Skills preloaded in full at startup                                                                                                                                        |
| `mcpServers`      | Named or inline MCP servers                                                                                                                                                |
| `hooks`           | Lifecycle hooks scoped to this subagent                                                                                                                                    |
| `memory`          | `user`, `project`, or `local` — persistent cross-session directory                                                                                                         |
| `background`      | `true` keeps it in the background even when Claude asks for the foreground                                                                                                 |
| `effort`          | `low`/`medium`/`high`/`xhigh`/`max`                                                                                                                                        |
| `isolation`       | `worktree` runs it in a temporary git worktree, branched from the default branch                                                                                           |
| `color`           | Task-list display color                                                                                                                                                    |
| `initialPrompt`   | Auto-submitted first user turn when the agent runs as the _main_ session agent                                                                                             |

Plugin subagents ignore `hooks`, `mcpServers`, and `permissionMode` for security reasons.
The SDK's `AgentDefinition` mirrors this set with a required `prompt` field replacing the markdown body
([AgentDefinition](https://code.claude.com/docs/en/agent-sdk/subagents#agentdefinition-configuration)).

Files silently skipped: no `name`; a `name` starting with `-` or containing `:`; a `name` without a
`description`; unparseable YAML. Run with `--debug` to see why
([skipped files](https://code.claude.com/docs/en/sub-agents#subagent-files-claude-code-skips)).

### Scope and precedence

Managed settings > `--agents` CLI flag > `.claude/agents/` > `~/.claude/agents/` > plugin `agents/`
([choose the subagent scope](https://code.claude.com/docs/en/sub-agents#choose-the-subagent-scope)). Directories
are scanned recursively; identity comes only from `name`. Across nested project directories the definition
closest to the working directory wins (v2.1.178+). Duplicate names inside one directory resolve by filesystem
read order — undefined; `/doctor` reports them.

### Context isolation

A non-fork subagent's context contains only: its own system prompt, the Agent tool's delegation prompt, the
CLAUDE.md hierarchy (skipped by `Explore`/`Plan`), a git-status snapshot, preloaded skill content, and the
sibling roster. It does **not** get the parent's conversation history or tool results, the parent's system
prompt, the output style, auto memory, or the parent's context-window size
([what loads at startup](https://code.claude.com/docs/en/sub-agents#what-loads-at-startup)).

The SDK states the design constraint bluntly: "The only content you pass from parent to subagent is the Agent
tool's prompt string, so include any file paths, error messages, or decisions the subagent needs directly in
that prompt" ([what subagents inherit](https://code.claude.com/docs/en/agent-sdk/subagents#what-subagents-inherit)).

### What it returns

Only the final message. "The parent receives the subagent's final message as the Agent tool result, but may
summarize it in its own response. To preserve subagent output verbatim in the user-facing response, include an
instruction to do so in the prompt."

Since v2.1.210 the final report passes through
[output scanning](https://code.claude.com/docs/en/sub-agents#subagent-output-scanning): backslashes inserted
into `<system-reminder>`-style tags and `Human:`/`Assistant:` turn markers, plus a
`[harness: subagent output matched instruction-shaped pattern(s):` marker line for control-tag or
permission-configuration matches. Nothing is removed or reworded. **Relevant here:** a subagent that returns a
transcript quoting a human will occasionally trip the turn-marker rule.

API errors are not returned as findings: as of v2.1.199, a foreground subagent cut off mid-run returns partial
output with a cut-off note, or fails with `Agent terminated early due to an API error`; a background one is
marked failed with the error named ([API errors](https://code.claude.com/docs/en/sub-agents#api-errors-in-subagents)).

### Can a subagent pause to ask a question? No — not the user.

`AskUserQuestion` is on the list of tools removed from **every** subagent, "even when listed in the `tools`
field" ([available tools](https://code.claude.com/docs/en/sub-agents#available-tools)). The SDK docs say it
outright: "**Subagents**: `AskUserQuestion` is not currently available in subagents spawned via the Agent tool"
([limitations](https://code.claude.com/docs/en/agent-sdk/user-input#limitations)). Also removed:
`EndConversation`, `EnterPlanMode`, `ExitPlanMode` (unless `permissionMode: plan`), `ScheduleWakeup`,
`TaskOutput`, `WaitForMcpServers`, `Workflow`, and `Agent` at the depth limit.

A subagent _can_ message `main` with `SendMessage`, and it can end its turn with a report containing questions.
Both are documented. Blocking-until-answered is not.

### Background is the default, and it narrows the toolset

Two behavior changes matter for orchestration:

- Since v2.1.198 subagents run in the background by default; Claude sets `run_in_background: false` "when it
  needs the result before continuing" ([SDK](https://code.claude.com/docs/en/agent-sdk/subagents#agentdefinition-configuration)).
- [Fork mode](https://code.claude.com/docs/en/sub-agents#turn-fork-mode-on-or-off) is on by default in
  interactive sessions (v2.1.232+); where it is on, "Claude Code runs the subagents Claude spawns in the
  background... and Claude can't ask for the foreground." Fork mode is off by default with `-p` and in the SDK.

A **background** subagent keeps every MCP tool but only these built-ins: `Read`, `Grep`, `Glob`, `Bash`,
`PowerShell`, `Edit`, `Write`, `NotebookEdit`, `WebFetch`, `WebSearch`, `TodoWrite`, `Skill`, `ToolSearch`,
`EnterWorktree`, `ExitWorktree`, `Monitor`, `TaskStop`, `SendMessage`, and `Artifact`
([available tools](https://code.claude.com/docs/en/sub-agents#available-tools)). `SendMessage` survives, so
background Q&A works; `ListAgents` does not.
