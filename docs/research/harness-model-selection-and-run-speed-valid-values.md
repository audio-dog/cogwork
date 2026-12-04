## Valid values

The subagent frontmatter reference defines `model` as: "Model to use: `sonnet`, `opus`,
`haiku`, `fable`, a full model ID such as `claude-opus-5-5`, or `inherit`. When you omit it,
Claude Code picks the model in the subagent model order"
([supported frontmatter fields](https://code.claude.com/docs/en/sub-agents#supported-frontmatter-fields)).
The [Choose a model](https://code.claude.com/docs/en/sub-agents) section adds that a full
model ID "accepts the same values as the `--model` flag".

Two session-level aliases do **not** appear in the subagent list: `default` (clears the
override) and `best` (Fable where available, else Opus) are documented only for the main
`model` setting ([model aliases](https://code.claude.com/docs/en/model-config)). What each
alias resolves to is provider-dependent and updates over time; pin with a full model ID or
`ANTHROPIC_DEFAULT_OPUS_MODEL`-style variables
([model config](https://code.claude.com/docs/en/model-config)).
