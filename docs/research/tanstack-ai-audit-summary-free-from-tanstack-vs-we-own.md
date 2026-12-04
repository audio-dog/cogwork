## Summary: free from TanStack vs we own

| Free from TanStack | We own |
| --- | --- |
| Agent loop with pluggable between-turns strategies, per-turn tool budget, default `maxIterations(5)` | Loop *policy* per run stage (triage vs implement budgets), and any mid-turn control beyond the built-ins |
| Full middleware lifecycle incl. `onBeforeToolCall` skip/transform/abort and per-turn `onConfig` message splice | **Durable prompt inbox + steer/queue semantics**: persistence, dedup, steer-vs-interrupt-vs-queue decisions, crash-safety |
| Tool approval pause/resume mechanics, typed interrupts (`approvalSchema`, `editedArgs`, reject-with-reason), stateless restart-safe by construction | Approval **UX and transport**: surfacing asks to humans (Linear/UI), persisting decisions, driving the continuation `chat()` call |
| Permission policy engine: `defineSandboxPolicy` command globs + capability gates, deny>ask>allow evaluator, `resolveApproval` | Policy **content and config**: per-workspace/per-stage rules, defaults, and mapping asks onto our coordination surfaces |
| Full AG-UI stream vocabulary: tool lifecycle with args/results, reasoning deltas, file diffs, usage+cost, typed custom events | **`HarnessEvent` contract widening** and the ledger fold; deciding what both runner classes must honor (ADR 0006) |
| Message model + UIMessage↔ModelMessage converters; `@tanstack/ai-persistence` store contracts, conformance suite, resumable streams; `ai-memory` | **Session persistence as our run ledger**: implementing their adapter over our store (or snapshotting `getMessages()`), run/thread identity mapping to `RunId`/`SessionId` |
| MCP: managed clients/pools, discovery, lifecycle, collisions, lazy tools, mutable tool registry | **Engine-side capability assembly** (ADR 0005/0006): config → MCP skills → credentials → per-run tool set; our own server tools |
| Sandbox/workspace/skills/secrets projection, file-event diffs, policy carrier, providers (local/Docker/Daytona/Vercel/Cloudflare), durable-run journal/takeover/reaper for CLI harnesses | Worktree lifecycle (already ours), choosing/operating an isolation provider when local-process stops being acceptable |
| Provider adapters (13+ first-party incl. `openai-compatible`), typed model options, structured outputs, cost-bearing usage; harness adapters for Claude Code/Codex/OpenCode/Grok Build/ACP | **Provider login flows** (BYO-account/OAuth, credential storage — TanStack is API-key only); Cursor stays our `cursor-acp` harness (no adapter possible) |
| — | **Effect v4 bridging seam** (thin, proven in cursor-acp): `Stream.fromAsyncIterable`, abort↔interruption wiring, `runPromise` at hook boundaries, typed `HarnessError` taxonomy |
| — | **Version-churn management**: 0.x weekly movement (approval events → interrupts migration; strategy set changing between 0.42 and `main` docs); pin + re-verify per upgrade |
