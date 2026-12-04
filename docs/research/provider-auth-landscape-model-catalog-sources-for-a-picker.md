## 4. Model-catalog sources for a picker

**models.dev** ([github.com/sst/models.dev](https://github.com/sst/models.dev), MIT) is the
upstream of what opencode fetches: a community-maintained TOML database (by the SST team, built
for opencode) served as JSON:

- `https://models.dev/api.json` — provider-keyed: models with cost, limits, modalities,
  capabilities, plus per-provider `npm` (AI SDK package) and `env` (API-key env var names).
- `https://models.dev/models.json` — provider-agnostic model facts.
- `https://models.dev/catalog.json` — both combined (~150 providers, ~5,300 provider-model rows).

**TanStack AI** ([tanstack.com/ai/latest](https://tanstack.com/ai/latest)) provides the
_compile-time_ half: each adapter (`@tanstack/ai-openai`, `-anthropic`, `-gemini`, `-openrouter`,
…) type-gates model IDs, per-model `modelOptions`, content modalities, and provider-tool pairings
— invalid model names or incompatible tools are TypeScript errors
([per-model type safety](https://tanstack.com/ai/latest/docs/advanced/per-model-type-safety),
[beta announcement](https://tanstack.com/blog/tanstack-ai-beta)). That's a static union baked into
the package version — great for correctness of the code paths we ship, useless as a live catalog
(no pricing, no new-model pickup between releases, no cross-provider metadata).

**Recommendation:** fetch models.dev (`api.json`) as the runtime catalog for the picker — filter
to the providers cogwork has adapters for, cache with TTL + bundled-snapshot fallback the
way opencode does — and let TanStack AI's types validate the models we hardcode (defaults, tests).
Don't invent a third catalog. The `env` field in models.dev doubles as the source for "which env
var do we read for this provider," same trick opencode uses.

---
