## Where the SDK adapter sits

The seam is `HarnessRunner`, and it does not move. Below it, the External Harness runtime takes one
`ExternalHarnessDescriptor<Adapter>` for each Harness. `Adapter` is a TanStack `AnyTextAdapter`. The
SDK adapter fills that same slot. It is not a new seam and not a second runtime.

```
HarnessRunner seam (engine)            ← unchanged
  └─ externalHarnessRunner(descriptor) ← unchanged: Workspace, secrets, cancel, bridgeChat, scrub
       └─ Cursor descriptor            ← changed: catalog, readiness, projection, diagnostics
            └─ makeAdapter → Cursor SDK text adapter   ← new, Cogwork-owned
                 └─ sandbox.process.spawn(node <SDK host script>)   ← child process
                      └─ @cursor/sdk Agent.create / resume / send
```

**The adapter's interface** is TanStack's text adapter:

- `chatStream(options)`: messages, `systemPrompts`, `modelOptions` (`{ sessionId? }`), `outputSchema`,
  `tools`, and the abort signal in; TanStack stream chunks out.
- `structuredOutput(options)`: rejects, as `acpCompatible` does. `outputSchema` rides on `chat()`.

**What moves behind it:**

- **Event bridge.** SDK `InteractionUpdate` to TanStack chunks: `text-delta` to text, `thinking-delta`
  to reasoning, `tool-call-started` and `tool-call-completed` to tool calls, `turn-ended` usage to
  `RUN_FINISHED` usage, and the agent id to the `<name>.session-id` custom event. The SDK ships a
  process wire format (`createSdkMessageRunStreamEvent`, `decodeLocalRunStreamEvent`), so the child
  streams NDJSON.
- **Engine tool bridge.** Today `acpCompatible` serves `request.tools` (issue search, pull request
  tools) from the daemon as an HTTP MCP server (`nodeHttpBridgeProvisioner`). The SDK adapter must
  provision the same bridge and pass it to the child as one more `mcpServers` entry. The tools then
  still run in the daemon.
- **Process boundary.** The child runs under the runtime's local-process Sandbox. It keeps the
  checkout `cwd`, the inherited-environment allow list, and the secret scrub. If the SDK ran inside
  the daemon, the agent's shell would get the daemon's environment.

**What moves into the Cursor descriptor:**

- **Catalog.** `models:sync` reads `Cursor.models.list()`, not `agent --list-models`. The
  composite-id half of `model.ts` goes.
- **Readiness.** `Cursor.auth.status()` and the pinned SDK version replace `agent --version`.
- **Projection.** `projectOptions` builds `AgentOptions`: the model selection, `settingSources`,
  `local.dirs`, `mcpServers` (`mcpProjection: "native"`), and the Operation profile as `tools`,
  `disallowedTools`, and `sandboxOptions`.
- **Diagnostics.** SDK error classes (`AuthenticationError`, `RateLimitError`, `AgentBusyError`,
  `ConfigurationError`, `AgentNotFoundError`) replace ACP `RequestError` codes.

**What leaves the tree:** `interceptCursorTelemetry` (the hand ack of `cursor/task` and
`cursor/update_todos`), `estimatedUsage` and its accuracy test, the `gpt-tokenizer` dev dependency,
`@agentclientprotocol/sdk`, and `@tanstack/ai-acp`.

**ACP retires.** Keeping ACP beside the SDK would add a second Cursor adapter that no user chooses
between. That is speculative, and it doubles the test surface. The seam keeps one Cursor adapter.
