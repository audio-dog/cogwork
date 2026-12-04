## 12. The rename that proves the point

Code Mode's persistent library of LLM-written TypeScript was called **skills** and was renamed to
**snippets** in
[TanStack/ai#1114](https://github.com/TanStack/ai/commit/0fb82632) (`0fb82632`, 2026-08-15),
`refactor(code-mode)!: rename Code Mode "skills" to "snippets"`. The commit body states the reason:

> "Disambiguates Code Mode's runtime code library from the agent/provider 'skills' systems (the
> SKILL.md packaging feature). Breaking rename of the package, its public API, and the Code Mode
> wire contract."

Scope: package `@tanstack/ai-code-mode-skills` → `@tanstack/ai-code-mode-snippets`; API
`codeModeWithSkills` → `codeModeWithSnippets`, plus `snippetsToTools`, `snippetsToBindings`,
`selectRelevantSnippets`, `createSnippetManagementTools`, `createSnippetsSystemPrompt`,
`generateSnippetTypes`, `createFile/MemorySnippetStorage`; runtime tools `search_snippets` /
`get_snippet` / `register_snippet`; sandbox binding prefix `snippet_`; wire events
`code_mode:snippet_*` and `snippet:registered`; sandbox hook option `getSkillBindings` →
`getSnippetBindings`. And explicitly: "Agent/provider skills (`packages/*/skills`, `SKILL.md`,
provider skills-wire) are intentionally untouched."

The docs now carry mutual disclaimers in both directions:
[code-mode-with-snippets](https://tanstack.com/ai/latest/docs/code-mode/code-mode-with-snippets)
("**Different from agent-authoring skills.**"),
[agent-skills](https://tanstack.com/ai/latest/docs/getting-started/agent-skills) ("**Looking for
runtime snippets inside Code Mode?**"), and
[provider-skills](https://tanstack.com/ai/latest/docs/tools/provider-skills) ("**Not to be
confused with `@tanstack/ai-code-mode-snippets`**").

**Stale references remain.** The comparison page still says "Code Mode Skills | LLM-writable
persistent skill library" and "an LLM-writable skill library"
([comparison/vercel-ai-sdk](https://tanstack.com/ai/latest/docs/comparison/vercel-ai-sdk)) — three
uses of the retired sense, not yet updated. Do not treat those as current.

**Inference — the lesson for cogwork.** TanStack AI paid a breaking package rename to stop
overloading "skill" across two layers, and still ended up with three live senses (§3). Its answer
was not to invent an umbrella term that covers all of them; it was to _narrow each name_ and add
cross-links. If cogwork reaches for a collective noun over tools/skills/scripts, it will be
coining something TanStack AI does not have and has actively declined to coin. Reserve "skill" for
the provisioned-into-the-agent sense, keep "tool" for the `chat()` function-calling sense, keep
"script" for named command aliases, and disambiguate with prose the way TanStack AI does.
