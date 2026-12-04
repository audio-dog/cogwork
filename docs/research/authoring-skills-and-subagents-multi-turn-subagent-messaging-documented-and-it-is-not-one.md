## 1. Multi-turn subagent messaging — documented, and it is not one-shot

**A parent can resume an already-spawned subagent with its prior context intact.** This is first-party
documented in both Claude Code and Agent SDK docs, not merely present in tooling.

### The mechanism (Claude Code)

From [Resume subagents](https://code.claude.com/docs/en/sub-agents#resume-subagents):

- "Each subagent invocation creates a new instance rather than continuing an earlier one. To continue an
  existing subagent's work instead of starting over, ask Claude to resume it."
- "Resumed subagents retain their full conversation history, including all previous tool calls, results, and
  reasoning. The subagent picks up exactly where it stopped rather than starting fresh."
- "When a subagent completes, Claude receives its agent ID."
- "Claude uses the `SendMessage` tool with the agent's ID or name as the `to` field to resume it.
  `SendMessage` doesn't require [agent teams](https://code.claude.com/docs/en/agent-teams) to be enabled."
- "A completed subagent that receives a `SendMessage` auto-resumes in the background without a new `Agent`
  invocation. The same applies to a subagent that Claude stopped with the `TaskStop` tool."

`SendMessage` is a documented built-in tool: "Sends a message to another agent: an agent team teammate, a
[subagent it resumes](https://code.claude.com/docs/en/sub-agents#resume-subagents) by agent ID or name, or one
of your other Claude Code sessions" ([tools reference](https://code.claude.com/docs/en/tools-reference)). It
requires no permission prompt.

### Documented limits and edge cases

| Limit                   | Detail                                                                                                                                                                                                              | Source                                                                                   |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Turn count              | No documented cap on rounds. The per-agent `maxTurns` frontmatter field caps _agentic turns before the agent stops_, not resumes                                                                                    | [frontmatter](https://code.claude.com/docs/en/sub-agents#supported-frontmatter-fields)   |
| Context persistence     | Real. Transcripts live in `~/.claude/projects/{project}/{sessionId}/subagents/agent-{agentId}.jsonl`, are unaffected by main-conversation compaction, and persist within their session across a Claude Code restart | [resume](https://code.claude.com/docs/en/sub-agents#resume-subagents)                    |
| Context is still finite | "Subagents support automatic compaction using the same logic as the main conversation" — a long Q&A subagent can compact its own history mid-run                                                                    | [auto-compaction](https://code.claude.com/docs/en/sub-agents#auto-compaction)            |
| Retention               | Transcripts deleted after `cleanupPeriodDays` (30 days default)                                                                                                                                                     | [resume](https://code.claude.com/docs/en/sub-agents#resume-subagents)                    |
| Resume after return     | Explicitly supported — "Works for completed, stopped, or running subagents"; a completed agent auto-resumes on `SendMessage`                                                                                        | [resume](https://code.claude.com/docs/en/sub-agents#resume-subagents)                    |
| One-shot exceptions     | Built-in `Explore` and `Plan` "are one-shot and return no agent ID, so they can't be resumed; use `general-purpose` or a custom subagent when you need to continue the work"                                        | [resume](https://code.claude.com/docs/en/sub-agents#resume-subagents)                    |
| User-stopped agents     | As of v2.1.191, a subagent _you_ stopped (`x` in `/tasks`, or SDK `stop_task`) does not auto-resume; `SendMessage` returns a refusal                                                                                | [resume](https://code.claude.com/docs/en/sub-agents#resume-subagents)                    |
| Name reuse              | As of v2.1.199 `SendMessage` verifies a name still refers to the same agent; if a newer agent took the name the send is refused. Address by agent ID to be safe                                                     | [resume](https://code.claude.com/docs/en/sub-agents#resume-subagents)                    |
| How the message is read | As of v2.1.198 "a subagent treats messages from the agent that launched it as normal task direction, including mid-task course corrections, and acts on them within its own permission settings"                    | [resume](https://code.claude.com/docs/en/sub-agents#resume-subagents)                    |
| Hard boundaries         | "no message from any agent counts as your approval for a pending permission prompt, and no agent message can change a subagent's permission settings, `CLAUDE.md`, or configuration"                                | [resume](https://code.claude.com/docs/en/sub-agents#resume-subagents)                    |
| Concurrency accounting  | "Resuming a subagent that already finished takes a fresh slot without checking the limit," so resumes can push past `CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS` (default 20)                                             | [concurrent limit](https://code.claude.com/docs/en/sub-agents#concurrent-subagent-limit) |
| Status display          | "Resuming starts a new run of the agent under the same ID," so the task list shows it running again                                                                                                                 | [resume](https://code.claude.com/docs/en/sub-agents#resume-subagents)                    |

### The same thing in the Agent SDK

[Resume subagents (SDK)](https://code.claude.com/docs/en/agent-sdk/subagents#resume-subagents) documents a
three-step programmatic path: capture `session_id`, parse `agentId: <id>` from the Agent tool result text, then
issue a second `query()` with `resume: sessionId` and a prompt naming the agent. "You must resume the same
session to access the subagent's transcript. Each `query()` call starts a new session by default." When using a
custom agent, pass the same agent definition in `agents` for both queries.

### Reverse direction: subagent → parent

A subagent's initial context includes a "**Sibling roster**: a system reminder listing `main` and every other
named agent in the session, each a valid `to` value for `SendMessage`. Requires Claude Code v2.1.206 or later.
The roster appears only when the subagent's tools include `SendMessage` and at least one other agent has a
name" ([what loads at startup](https://code.claude.com/docs/en/sub-agents#what-loads-at-startup)). So a
subagent can message `main` mid-run rather than only via its final report.

**Documentation gap:** the docs state the conditions under which the _roster_ appears, not whether `main`
remains addressable when the roster is absent (e.g. no other agent has a name). Treat "the subagent can reach
`main` without a roster" as unverified.

**Documentation gap:** nothing documents a subagent _blocking_ on a reply. `SendMessage` delivery is
asynchronous ("messages enqueue and drain at the receiver's next tool round"). A request/response round-trip
initiated by the subagent is not a documented primitive; the documented shape is parent-driven — subagent
returns a report, parent sends the next message.

### Related but distinct mechanisms

- [Agent teams](https://code.claude.com/docs/en/agent-teams): separate Claude Code instances with a shared task
  list and mailboxes at `~/.claude/teams/{team}/inboxes/{agent}.json`. Teammates message each other directly.
  Higher token cost; "each teammate is a separate Claude instance."
- [Cross-session messaging](https://code.claude.com/docs/en/cross-session-messaging): messaging your _other_
  Claude Code sessions, on this machine or beyond.
- [Dynamic workflows](https://code.claude.com/docs/en/workflows): script-driven orchestration for "dozens to
  hundreds of agents." Note `Workflow` is stripped from subagents.
- Interactive steering: with a fork's or subagent's transcript open in `/tasks`, "follow-up messages and skills
  go to that agent" ([observe and steer](https://code.claude.com/docs/en/sub-agents#observe-and-steer-running-forks)) —
  a human path, not a programmatic one.
