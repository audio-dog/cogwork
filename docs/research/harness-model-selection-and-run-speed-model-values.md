## Model values

The `model` field takes exactly two kinds of value
([model configuration](https://cursor.com/docs/agent/subagents#model-configuration)):

- **`inherit`** — "Uses the same model as the parent agent. This is the default."
- **A specific model ID** — "the exact model you specify, such as `composer-2` or
  `gpt-5.6-sol`. See the models reference for available IDs." The models reference is
  [cursor.com/docs/models](https://cursor.com/docs/models), which lists the current lineup
  (Composer 2.5, Grok 4.5–4.7, Claude Sonnet/Opus/Fable, GPT-5.x/5.6 Sol/Terra/Luna,
  Gemini, Kimi, Muse Spark, …). There are no tier aliases — no `haiku`-style keywords.

Model IDs accept **bracket parameters**: `composer-2.5[fast=false]`,
`claude-opus-5[effort=high]`, `claude-opus-5[context=300k]`, and combinations; empty
brackets pin the standard (non-fast) variant. "Available options depend on the model, and
use the same `id=value` pairs as the SDK's model parameters"
([model parameters](https://cursor.com/docs/agent/subagents#model-parameters)).
