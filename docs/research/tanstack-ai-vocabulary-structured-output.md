## 8. Structured output

**The option key is `outputSchema`**, on `chat()` and on `useChat()`. Not `responseFormat` (that
name exists only as the `ResponseFormat` interface and as OpenAI's wire-level
`response_format`). The feature name is **structured outputs**.

> "Structured outputs constrain model responses to match a JSON Schema you control … You wire this
> in once with `outputSchema`."
> — [structured-outputs/overview](https://tanstack.com/ai/latest/docs/structured-outputs/overview)

Accepts any Standard JSON Schema library (Zod 4.2+, ArkType, Valibot) or plain JSON Schema.
Message-part type is `StructuredOutputPart` — the comparison page calls out that it is "preserved
per turn in message history," unlike Vercel's per-call `generateObject()`.

**Events** (both stay `CUSTOM`, and the docs say so explicitly — "They are not fields on
`RUN_FINISHED`"):

| Interface                          | `name`                       | `value`                                  |
| ---------------------------------- | ---------------------------- | ---------------------------------------- |
| `StructuredOutputStartEvent`       | `structured-output.start`    | `{ messageId }`                          |
| `StructuredOutputCompleteEvent<T>` | `structured-output.complete` | `{ object: T; raw: string; reasoning? }` |

Two execution paths, and the naming matters: **"native combined"** adapters wire `outputSchema`
into the regular `chatStream` and harvest from the final turn (modern OpenAI, Claude 4.5+, Gemini
3.x, Grok 4.x, qualifying OpenRouter models) — on this path the `structuredOutput` middleware
phase does not fire and `onStructuredOutputConfig` is never invoked. Everything else takes the
**"separate finalization"** path via `adapter.structuredOutputStream`. Harness adapters are listed
too: "Claude Code / Codex: Native schema flag on the same harness turn (`--json-schema` /
`--output-schema`)"; "OpenCode / Grok Build / ACP compatible: Same-turn prompt-and-parse."
Streaming types: `StructuredOutputStream`, helper `parsePartialJSON` / `parseWithStandardSchema`.
