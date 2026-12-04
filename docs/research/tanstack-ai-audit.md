# TanStack AI capability audit for the first-party runtime

Resolves [#164](https://github.com/taylorfsteele/cogwork/issues/164), part of wayfinder map [#159](https://github.com/taylorfsteele/cogwork/issues/159). Context: engine ADR 0006 decided to build a first-party agent runtime as a TanStack AI `chat()` loop behind the existing `HarnessRunner` seam (`packages/engine/docs/adr/0006-first-party-runtime-behind-the-harness-seam.md`). This audit answers: **what does @tanstack/ai give us for free, and what do we have to build?**

**Sources.** Installed packages read directly (`@tanstack/ai@0.42.0`, `@tanstack/ai-acp@0.2.3`, `@tanstack/ai-sandbox@0.2.4`, `@tanstack/ai-sandbox-local-process@0.2.0`, resolved under `node_modules/.pnpm/`), the official docs at tanstack.com/ai (fetched from the TanStack/ai `main` branch, 2026-08-05), and the real usage in `packages/cursor-acp/src/harness.ts`.

**Version caveat, read this first.** npm latest is `@tanstack/ai@0.43.0`; the docs describe `main`, which is ahead of our installed 0.42.0. Several capabilities below shipped *within the last minor*: the interrupts API, `@tanstack/ai-persistence@0.1.0`, `@tanstack/ai-sandbox@0.3.0` durable runs, and the `@tanstack/ai-memory` package. The ecosystem is 0.x and moves weekly — e.g. 0.42 exports a built-in `maxToolCalls` strategy while the `main` docs say "there is no built-in `maxToolCalls` strategy" and give a middleware recipe instead ([agentic-cycle](https://tanstack.com/ai/latest/docs/chat/agentic-cycle)). Every "free" claim below should be re-verified against the version we pin when building.

---

- [1. Agent loop control](./tanstack-ai-audit-agent-loop-control.md)
- [2. Tool approval flow, end to end](./tanstack-ai-audit-tool-approval-flow-end-to-end.md)
- [3. Streaming event vocabulary vs HarnessEvent](./tanstack-ai-audit-streaming-event-vocabulary-vs-harnessevent.md)
- [4. Persistence and the event-sourced run ledger](./tanstack-ai-audit-persistence-and-the-event-sourced-run-ledger.md)
- [5. MCP](./tanstack-ai-audit-mcp.md)
- [6. Sandboxing](./tanstack-ai-audit-sandboxing.md)
- [7. Effect integration seam](./tanstack-ai-audit-effect-integration-seam.md)
- [8. Provider adapter coverage and quirks](./tanstack-ai-audit-provider-adapter-coverage-and-quirks.md)
- [Summary: free from TanStack vs we own](./tanstack-ai-audit-summary-free-from-tanstack-vs-we-own.md)
- [Surprises worth flagging](./tanstack-ai-audit-surprises-worth-flagging.md)
