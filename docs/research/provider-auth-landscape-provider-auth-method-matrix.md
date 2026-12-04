## 1. Provider × auth-method matrix

| Provider | Subscription OAuth for 3rd-party apps | API key | ToS risk of reusing subscription OAuth |
|---|---|---|---|
| **OpenRouter** | ✅ First-class OAuth PKCE; mints a user-controlled API key, no client registration needed ([docs](https://openrouter.ai/docs/guides/overview/auth/oauth)) | ✅ `sk-or-…` | **None** — the flow exists precisely for third-party apps |
| **OpenAI (ChatGPT)** | ⚠️ Codex-style PKCE + device flow works and is shipped openly by opencode; no published program authorizing third parties ([auth docs](https://developers.openai.com/codex/auth)) | ✅ platform.openai.com | **Medium** — docs scope ChatGPT sign-in to "supported Codex clients"; no enforcement against third parties observed; GitHub-style partnership precedent exists |
| **Anthropic (Claude)** | ❌ Explicitly prohibited for third parties ([legal & compliance](https://code.claude.com/docs/en/legal-and-compliance)) | ✅ platform.claude.com | **High** — written prohibition + active enforcement (Jan 2026 token blocking, Apr 2026 billing cutoff); account suspension risk for users |
| **Google (Gemini)** | ❌ Consumer "Login with Google" for Gemini CLI/Code Assist deprecated June 18, 2026 ([deprecation notice](https://developers.google.com/gemini-code-assist/docs/deprecations/code-assist-individuals)); enterprise Code Assist OAuth requires a GCP project | ✅ AI Studio key (`GEMINI_API_KEY`), or Vertex AI | **N/A for consumers** — the consumer OAuth surface no longer exists; enterprise OAuth is scoped to Google's own IDE/CLI surfaces |
| **GitHub Copilot** | 🤝 Device flow works but requires a **formal partnership**: GitHub officially blessed opencode's Copilot auth in Jan 2026 ([changelog](https://github.blog/changelog/2026-01-16-github-copilot-now-supports-opencode/)); opencode was "required to use" its own partner OAuth app ([maintainer comment](https://github.com/anomalyco/opencode/pull/19350)) | ➖ Fine-grained PAT with Copilot Requests permission ([Copilot CLI auth docs](https://docs.github.com/en/copilot/how-tos/copilot-cli/set-up-copilot-cli/authenticate-copilot-cli)) | **Low with partnership, medium without** — unpartnered clients hit integration-scoped 403s on the session-token exchange |
| **Cursor** | ❌ Neither — subscription usable only through Cursor's own products (CLI/IDE); no BYO-token surface | ❌ no public inference API | N/A (the "CLI-only" reference case from the ticket) |
| xAI, Groq, Mistral, Together, etc. | ❌ | ✅ | N/A — API-key-only providers; models.dev lists env-var keys for ~150 providers |

---
