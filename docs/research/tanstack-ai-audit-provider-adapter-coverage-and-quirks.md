## 8. Provider adapter coverage and quirks

**First-party API adapters** (docs nav + [overview](https://tanstack.com/ai/latest/docs/getting-started/overview)): OpenRouter (recommended, 300+ models), OpenAI, Anthropic, Gemini, Ollama (local), Groq, xAI Grok, Bedrock, Mistral, BytePlus, fal, ElevenLabs, plus **`openai-compatible`** as the escape hatch for any compatible endpoint. Community adapters: Cloudflare, Cencori, Decart, Mynth, Soniox. Per-model type safety: model options, modalities, and tool metadata are typed per adapter+model (`docs/advanced/per-model-type-safety`).

**Harness adapters** (CLI agents run under `withSandbox`, [sandbox/harnesses](https://tanstack.com/ai/latest/docs/sandbox/harnesses)): `@tanstack/ai-grok-build`, `@tanstack/ai-claude-code`, `@tanstack/ai-codex`, `@tanstack/ai-opencode`, and generic `acpCompatible` from `@tanstack/ai-acp` for any ACP agent. This directly serves ADR 0006's "future CLI adapters remain pluggable runners" — Claude Code/Codex adapters are off-the-shelf if users want them.

**Cursor:** no adapter, and none possible — Cursor has no API; the CLI is the access. It stays our `cursor-acp` harness built on `acpCompatible` with a custom transport (`packages/cursor-acp/src/harness.ts` L134–150), including our workaround for Cursor's vendor JSON-RPC telemetry (`cursor/task`, `cursor/update_todos` — L83–132).

**Quirks and gaps that matter for BYO-provider:**

- Auth is env-var/API-key shaped throughout (`ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, etc. — [harnesses](https://tanstack.com/ai/latest/docs/sandbox/harnesses)). **No OAuth/device-login flows for consumer subscriptions** (log in with your ChatGPT/Claude account) — for API adapters, keys are the only path; harness adapters can ride a host CLI's stored login (the `scrubEnv` trick). ADR 0006's "log in with your OpenAI or Anthropic account" UX is ours to build, and for consumer (non-API) plans may be constrained by provider ToS, not just engineering.
- `usage` includes provider-reported `cost`/`costDetails` where available (`types.d.ts` L260–268) — useful for the roadmap's cheap-utility-calls accounting.
- Structured outputs: one-shot, multi-turn, streaming partial JSON, and combined tools+schema where the provider supports it (`outputSchema`, `types.d.ts` L756–779) — this is the utility-call workhorse (triage routing, ranking, drafting).

---
