## 5. Recommended credential architecture for cogwork

cogwork already has the right seam: `packages/engine/src/credential-store.ts` defines a
`CredentialStore` service resolving stored-OAuth → client-credentials → env, with schema-validated
persistence (`CredentialFile`, version 1) in `~/.cogwork/credentials.json`, single-flight
refresh gating per account, and `Redacted` tokens throughout. Extend it; don't replace it.

**Build order (by leverage / risk):**

1. **API keys for every provider** (now). Add a `Key` variant alongside `StoredToken` (mirroring
   opencode's `Credential.Value` union) and drive "which providers / which env vars" from the
   models.dev catalog. This is the universal floor: it's the only compliant path for Anthropic and
   Google, and it works for OpenAI, OpenRouter, xAI, Groq, Mistral, etc.
2. **OpenRouter OAuth PKCE** (first login button). Zero ToS risk, no client registration, and the
   exchanged artifact is a plain API key — so it stores as a `Key` credential with metadata, no
   refresh machinery needed. One login covers 300+ models, which is the best possible
   "eventually-casual user" experience.
3. **OpenAI ChatGPT OAuth** (fast follow, behind a flag). Implement the Codex PKCE + device flow
   as opencode does, with an honest originator identifier. Medium ToS risk — no written
   authorization exists — so label it clearly ("uses your ChatGPT plan") and keep API-key fallback
   one click away in case OpenAI's posture changes.
4. **Do not build Anthropic or Google subscription OAuth.** Anthropic's prohibition is explicit,
   written, and enforced without notice; Google's consumer surface no longer exists. Claude and
   Gemini are API-key providers here, full stop.
5. **GitHub Copilot: only via partnership.** The opencode precedent shows GitHub will bless
   third-party harnesses; pursue it if/when cogwork wants Copilot, rather than shipping the
   `copilot_internal` gray path.

**Where tokens live:** stay with `~/.cogwork/credentials.json` (0600) rather than adopting
opencode's SQLite — the daemon already owns that file and the versioned-schema migration path
(`version: 1` → `2` adding a `provider` credential kind) is cheap. Keep the existing per-account
semaphore refresh gating; OpenRouter needs none (keys don't expire), ChatGPT OAuth reuses the
`TokenRefresh` seam that Linear tokens already exercise.

---
