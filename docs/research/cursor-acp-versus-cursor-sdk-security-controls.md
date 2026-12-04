## Security controls

The SDK opens trust questions that ACP hides inside the CLI. The follow-up ticket must hold each one:

- **Read only is profile-level.** Cursor enforces the allow list through request headers, so
  `policyFidelity` is `"profile-only"`, not `"exact"`. Read only must remove `task`, because children
  keep their own tools. It must also remove `mcp`, or name which MCP servers a Read only Run keeps.
- **Resume resends the policy.** `tools` and `disallowedTools` are not persisted. A resume that omits
  them gives a Read only Run the full tool set.
- **`settingSources` is an explicit list.** Each ambient layer loads hooks, MCP servers, and rules from
  the host. Each layer in the list is a decision, as ADR 0023 was for Codex hooks.
- **The API key is a per-Run secret.** It reaches the child through the Sandbox secrets and is scrubbed
  from events and errors. Whether the agent's shell inherits it is a probe question.
- **No secret in the agent store.** Check that MCP bearer values passed to `Agent.create` are not
  written to the SDK agent store.
- **No `customTools`.** They run without an approval step.
- **Refuse a sandboxed Run when `~/.cursor/sandbox.json` exists**, as t3code does.
