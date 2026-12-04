## When the model is unavailable

Three distinct mechanisms, no single answer:

| Situation                                                                          | Behavior                                                                                                                                                                                                                                                                                                      | Source                                                                                                                                   |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Model blocked by an org `availableModels` allowlist                                | The subagent **runs on a fallback model rather than failing**; interactive sessions show a warning naming requested and substituted models. A blocked family alias substitutes the newest permitted version of the family instead                                                                             | [model config](https://code.claude.com/docs/en/model-config)                                                                             |
| Model rejected by the API at call time (404, overload, non-retryable server error) | With a **fallback model chain** configured, "Claude Code switches the subagent to the first model in the chain that accepts the request. The subagent keeps working instead of ending on the error" (v2.1.247+). Chains come from `--fallback-model` or the `fallbackModel` settings array, max three entries | [subagent API errors](https://code.claude.com/docs/en/sub-agents), [fallback model chains](https://code.claude.com/docs/en/model-config) |
| No chain configured                                                                | The subagent's run **ends on the API error** and the failure is reported to Claude (partial output is preserved with a cut-off note; a subagent with no text output fails with `Agent terminated early due to an API error`)                                                                                  | [subagent API errors](https://code.claude.com/docs/en/sub-agents)                                                                        |

The changelog confirms the 404 case explicitly: "Fixed sub-agents dying on a first-call
model 404: they now use the session's fallback model chain, and the error returned to the
parent includes the error type, status, request id, and model"
([CHANGELOG](https://github.com/anthropics/claude-code/blob/main/CHANGELOG.md)).

---

# Question 2 — Codex CLI subagents and per-role models
