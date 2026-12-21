# Settings pages catalog: Harnesses

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

This file has the editor section "Models". The words and short forms are in `settings-pages-catalog-harnesses.md`.

In this file, "Models" in the Setting column means: not a setting in the prototype; the model choices of one account (hidden models, favourites, order, custom models). The prototype keeps them on the account. t3code keeps them in settings keys. The place in Cogwork is an open question (see the decisions file).

Fixture models (name, slug, capability labels):

- Codex: "GPT-5.2 Codex" `gpt-5.2-codex` (Fast mode), "GPT-5.2" `gpt-5.2` (Fast mode), "GPT-5.1 Codex Mini" `gpt-5.1-codex-mini`. Favourite: GPT-5.2 Codex.
- Claude: "Claude Opus 4.5" `claude-opus-4-5`, "Claude Sonnet 4.5" `claude-sonnet-4-5` (Fast mode), "Claude Haiku 4.5" `claude-haiku-4-5` (Fast mode, No reasoning). Hidden on the account "Claude": Claude Haiku 4.5.
- Cursor: "Auto" `auto`, "Composer 1" `composer-1` (Fast mode), "Claude Opus 4.5", "Claude Sonnet 4.5", "GPT-5.2", "GPT-5.2 Codex", "Gemini 3 Pro" `gemini-3-pro`, "Grok Code Fast 1" `grok-code-fast-1` (No reasoning).

## The parts of this file

The file is in parts, because one file has a size limit.

| Part                                                                                                                                  | Holds                                                                                | Rows                   |
| ------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | ---------------------- |
| [settings-pages-catalog-harnesses-models-sp-ha-145-to-sp-ha-168](./settings-pages-catalog-harnesses-models-sp-ha-145-to-sp-ha-168.md) | Editor: section "Models", the bar above the list; Editor: section "Models", the list | SP-HA-145 to SP-HA-168 |
| [settings-pages-catalog-harnesses-models-sp-ha-169-to-sp-ha-182](./settings-pages-catalog-harnesses-models-sp-ha-169-to-sp-ha-182.md) | Editor: section "Models", custom models                                              | SP-HA-169 to SP-HA-182 |
