## Models, and what happens when one is not available to the account

The [Models page](https://developers.openai.com/codex/models) recommends `gpt-6-sol` for
demanding agents and `gpt-6-luna` for "fast, narrowly scoped agents handling clear,
repeatable, or high-volume work", with `gpt-6-astra` above both; older `gpt-5.x` models are
in various stages of retirement, and Codex can also "point … at any model and provider that
supports either the Chat Completions or Responses APIs" via `model_providers`.

When a spawn requests a model, Codex resolves it against the **account's model list**
(`models_manager.list_models`) filtered to models supporting the active multi-agent
backend. A miss fails the tool call with a message returned to the model:

> `Unknown model `{requested_model}` for spawn_agent. Available models: {available}`

(`.repos/codex/codex-rs/core/src/tools/handlers/multi_agents_common.rs:416-440`, reached
from `apply_requested_spawn_agent_model_overrides` at `:263-307`). A requested
`reasoning_effort` is validated against the selected model's supported levels the same way
(`multi_agents_common.rs:443-453`). Separately, a role whose config layer fails to apply
returns the fixed string `agent type is currently not available`
(`.repos/codex/codex-rs/core/src/agent/role.rs:34,60-66`).

Both errors are `RespondToModel` — Codex hands them to the LLM and the LLM decides what to
do next, typically re-spawning without the role or model override. The run transcript
language quoted in the research brief ("Code-simplifier role unavailable in this account
(unsupported model)", "isolated fallback agents") is the model's own paraphrase of these
tool errors, not a string in the codebase — neither phrase appears in the checkout
**(inference, checked by search over `.repos/codex`)**.
