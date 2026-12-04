# Harness model selection for subagents, and two run-speed questions

Date: 2026-09-23.

**Scope and method.** Six questions, answered against primary sources only: vendor docs, the
harness's own source, and first-party changelogs. Claude Code claims come from
`code.claude.com/docs/en/*` and the [claude-code CHANGELOG](https://github.com/anthropics/claude-code/blob/main/CHANGELOG.md).
Codex claims come from the official docs at `developers.openai.com/codex/*` and the vendored
checkout `.repos/codex` at `4aa52f2` (2026-08-24); code citations are `path:line` into that
checkout. Cursor claims come from `cursor.com/docs/*`. pre-commit claims come from
[pre-commit.com](https://pre-commit.com/) and the `pre-commit/pre-commit` source on GitHub
(`main` as of this date). Agent-loop guidance comes from Anthropic's engineering blog and
OpenAI's Agents SDK docs and examples. Inference is marked **(inference)**.

---

- [TL;DR](./harness-model-selection-and-run-speed-tl-dr.md)
- [Valid values](./harness-model-selection-and-run-speed-valid-values.md)
- [Resolution order and overrides](./harness-model-selection-and-run-speed-resolution-order-and-overrides.md)
- [When the model is unavailable](./harness-model-selection-and-run-speed-when-the-model-is-unavailable.md)
- [The feature exists and is stable](./harness-model-selection-and-run-speed-the-feature-exists-and-is-stable.md)
- [How per-role models are configured](./harness-model-selection-and-run-speed-how-per-role-models-are-configured.md)
- [Models, and what happens when one is not available to the account](./harness-model-selection-and-run-speed-models-and-what-happens-when-one-is-not-available-to-the.md)
- [The "4-agent limit"](./harness-model-selection-and-run-speed-the-4-agent-limit.md)
- [Definition files](./harness-model-selection-and-run-speed-definition-files.md)
- [Model values](./harness-model-selection-and-run-speed-model-values.md)
- [When the configured model won't be used](./harness-model-selection-and-run-speed-when-the-configured-model-won-t-be-used.md)
- [Anthropic — Building effective agents](./harness-model-selection-and-run-speed-anthropic-building-effective-agents.md)
- [OpenAI — Agents SDK docs and examples](./harness-model-selection-and-run-speed-openai-agents-sdk-docs-and-examples.md)
