# Harness config scopes, merge semantics, and the state of "rules" standards

Date: 2026-08-24.

**Scope and method.** Two questions, answered against primary sources only:

1. How does OpenAI Codex CLI layer configuration, and is the merge rule uniform across keys?
2. Is there a genuinely open standard for writing agent "rules"?

Everything about Codex, opencode, and t3code comes from the vendored checkouts under `.repos/` read
directly on disk — `.repos/codex` at `eb15245d` (2026-08-24), `.repos/opencode` at `ceb4890c`
(2026-07-30), `.repos/t3code` at `1e59b4c4` (2026-08-12). Everything about Claude Code, Cursor, and the
AGENTS.md convention comes from the vendors' own docs, linked inline. Code citations are
`path:line`. Where the code and the vendor's own documentation disagree, both are given and the
divergence is called out. Inference is marked **(inference)**.

---

- [TL;DR](./harness-config-scopes-and-rules-tl-dr.md)
- [1. Codex: the scope ladder](./harness-config-scopes-and-rules-codex-the-scope-ladder.md)
- [2. Codex: the default merge rule](./harness-config-scopes-and-rules-codex-the-default-merge-rule.md)
- [3. Codex: how each capability type is actually resolved](./harness-config-scopes-and-rules-codex-how-each-capability-type-is-actually-resolved.md)
- [4. Codex: the project-layer denylist](./harness-config-scopes-and-rules-codex-the-project-layer-denylist.md)
- [5. Codex: the second stack](./harness-config-scopes-and-rules-codex-the-second-stack.md)
- [6. opencode](./harness-config-scopes-and-rules-opencode.md)
- [7. Claude Code, for contrast](./harness-config-scopes-and-rules-claude-code-for-contrast.md)
- [8. t3code](./harness-config-scopes-and-rules-t3code.md)
- [9. Verdict on the hypothesis](./harness-config-scopes-and-rules-verdict-on-the-hypothesis.md)
- [10. Inventory: what each tool reads, and from where](./harness-config-scopes-and-rules-inventory-what-each-tool-reads-and-from-where.md)
- [11. Applicability controls, side by side](./harness-config-scopes-and-rules-applicability-controls-side-by-side.md)
- [12. What AGENTS.md actually is](./harness-config-scopes-and-rules-what-agents-md-actually-is.md)
- [13. If you wanted to adopt an existing standard rather than invent one](./harness-config-scopes-and-rules-if-you-wanted-to-adopt-an-existing-standard-rather-than.md)
- [Sources](./harness-config-scopes-and-rules-sources.md)
