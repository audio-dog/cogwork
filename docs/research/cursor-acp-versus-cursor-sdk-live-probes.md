## Live probes

The work item allows probes in a scratch directory. One probe ran.

**Ran: ACP `initialize` on CLI `2026.08.11`.** `agentCapabilities` were
`{ loadSession: true, mcpCapabilities: { http: true, sse: true }, promptCapabilities: { image: true }, sessionCapabilities: { list: {} } }`.

**Blocked: `agent --plugin-dir <dir> acp`.** The probe compares the `available_commands_update` list of
a session with and without a plugin Skill. It sends no prompt and uses no model tokens. It could not
run here. `agent acp` writes `~/.cursor/projects/<cwd>` on start, and this Run's sandbox does not
grant that path. With a scratch `HOME`, `session/new` fails with `-32000 Authentication required`.

**For the follow-up ticket, before any code:**

1. `--plugin-dir` under `agent acp`: does the plugin Skill appear in `available_commands_update`?
2. SDK `local.dirs` with a scratch Skills root: does a Skill from it answer a prompt that names it?
3. SDK Read only: `disallowedTools` with `edit`, `write`, `delete`, `shell`, `applyAgentDiff`,
   `task`, and `mcp`. Does `Agent.create` accept every name? Does a prompt that asks for a file write
   fail?
