# Provider auth and model-catalog landscape

Resolves [#163](https://github.com/taylorfsteele/cogwork/issues/163) (part of wayfinder map #146).

**Question:** For bring-your-own-provider in cogwork's TanStack AI runtime — which providers
support subscription OAuth login vs API-key-only vs neither, what does the ToS actually say about a
third-party app reusing subscription tokens, how does opencode implement credentials, and what
should feed the model picker?

**TL;DR:** Only OpenRouter offers an OAuth flow _designed_ for third-party apps. OpenAI's ChatGPT
login is technically open and tolerated in practice but has no published third-party program.
Anthropic explicitly prohibits third parties from routing requests through subscription
credentials and has enforced that prohibition twice in 2026. Google killed consumer OAuth for
Gemini CLI in June 2026. Build OpenRouter OAuth + API keys for everything first; treat ChatGPT
OAuth as a fast follow; treat Anthropic and Google as API-key-only. Use models.dev as the catalog
source at runtime, with TanStack AI's per-model types as the compile-time layer.

---

- [1. Provider × auth-method matrix](./provider-auth-landscape-provider-auth-method-matrix.md)
- [2. The ToS reality, per provider](./provider-auth-landscape-the-tos-reality-per-provider.md)
- [3. How opencode implements credentials](./provider-auth-landscape-how-opencode-implements-credentials.md)
- [4. Model-catalog sources for a picker](./provider-auth-landscape-model-catalog-sources-for-a-picker.md)
- [5. Recommended credential architecture for cogwork](./provider-auth-landscape-recommended-credential-architecture-for-cogwork.md)
- [Sources](./provider-auth-landscape-sources.md)
