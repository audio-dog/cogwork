## Recommendation

**Move to the SDK behind the same Harness runner seam, and retire ACP, if the probes allow it.** The
follow-up ticket starts with three live probes in a scratch directory. One rule decides:

| Probe 1: `--plugin-dir` under `agent acp` | Probe 3: SDK Read only holds | Decision                                 |
| ----------------------------------------- | ---------------------------- | ---------------------------------------- |
| passes                                    | fails                        | Stay on ACP. Close the follow-up ticket. |
| passes                                    | passes                       | Move to the SDK.                         |
| fails                                     | either                       | Move to the SDK.                         |

Probe 2 (Skills through SDK `local.dirs`) does not change the decision. It decides only whether the
Skills criterion stays in the ticket. If it fails, Skills stay an open gap on both transports.

The SDK gives Cogwork three things that ACP does not (details in the tables below):

1. **Metered usage and cost.** Each turn reports real token counts, and `agent.getUsage()` adds cost
   in cents. ACP reports no usage, so the Cursor descriptor attaches a `chars/4` estimate today.
2. **A tool allow list that Cursor enforces.** `tools` and `disallowedTools` can make a Read only
   profile. This is a new fact, not the trigger ADR 0025 names. Adding Read only needs a new decision
   that amends ADR 0025.
3. **Members without files in the worktree.** Skills through `local.dirs`, Subagents through
   `agents`, and MCP servers through `mcpServers`.

It also gives typed errors, including `AgentNotFoundError` on resume. ACP signals a failed resume
only by a changed session id.

The cost is in [Cost](./cursor-acp-versus-cursor-sdk-cost.md#cost). In short: Cogwork owns an adapter of 500–700 lines, pins a fast-moving
closed-licence SDK, adds a second Cursor sign-in, and runs the SDK in a child process.

**Do not switch only to fix the `AGENTS.md` overwrite.** ACP can already carry Instructions without a
worktree file. `@tanstack/ai-acp` prepends `systemPrompts` to the prompt text (`applySystemPrompts` in
`adapters/compatible.js`). The Cursor descriptor only has to set
`transport.instructionProjection: "system-prompt"`. This is not a real system prompt, as it is for
Claude Code. The text repeats in the user message on every turn, resumed turns too, so it costs
tokens on each turn. It is still the cheapest fix, and it belongs to the separate bug.
