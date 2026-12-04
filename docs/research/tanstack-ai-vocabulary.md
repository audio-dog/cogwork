# TanStack AI's vocabulary: what it actually calls things

Date: 2026-08-24.

**Purpose.** An authoritative map of TanStack AI's own naming, so cogwork can align its domain
vocabulary to TanStack AI rather than inventing parallel umbrella terms. Every claim below is
tied to a doc page or a shipped type declaration.

**Sources.** The official docs at `https://tanstack.com/ai/latest/docs/`, read from their source
of truth — the `docs/` tree of `TanStack/ai` at `main` (`c7c3f950`, 2026-08-24, "docs: regenerate
API documentation" #1234). The nav map is
[`docs/config.json`](https://raw.githubusercontent.com/TanStack/ai/main/docs/config.json). Where
the docs are silent, type declarations are read from installed packages in this repo:
`@tanstack/ai@0.46.0`, `@tanstack/ai-sandbox@0.3.4` under `node_modules/.pnpm/`. npm `latest` at
time of writing: `@tanstack/ai@0.49.1`, `@tanstack/ai-sandbox@0.5.1`,
`@tanstack/ai-code-mode-snippets@0.4.4`, `@tanstack/ai-codex@0.5.0`, `@tanstack/intent@0.3.6` —
so both the docs and the installed packages trail npm. This is a 0.x ecosystem that renames
things; §12 records one rename that already happened.

Everything under "Documented" is quoted or paraphrased from a cited page. Everything under
"Inference" is mine.

---

- [0. Synthesis: the umbrella nouns](./tanstack-ai-vocabulary-synthesis-the-umbrella-nouns.md)
- [1. Core loop](./tanstack-ai-vocabulary-core-loop.md)
- [2. Tools](./tanstack-ai-vocabulary-tools.md)
- [3. Skills — three unrelated meanings, and TanStack knows it](./tanstack-ai-vocabulary-skills-three-unrelated-meanings-and-tanstack-knows-it.md)
- [4. Sandbox, workspace, and Scripts](./tanstack-ai-vocabulary-sandbox-workspace-and-scripts.md)
- [5. Provisioning — what TanStack AI means by the word](./tanstack-ai-vocabulary-provisioning-what-tanstack-ai-means-by-the-word.md)
  - [5.1 The definition, verbatim](./tanstack-ai-vocabulary-provisioning-definition-verbatim.md)
  - [5.2 Exact identifiers](./tanstack-ai-vocabulary-provisioning-exact-identifiers.md)
  - [5.3 The lifecycle: what happens, in what order, where](./tanstack-ai-vocabulary-provisioning-lifecycle.md)
  - [5.4 Is "provision" about files on disk, resources attached to a run, or environment setup?](./tanstack-ai-vocabulary-provisioning-files-resources-or-environment-setup.md)
  - [5.5 Compared with cogwork engine ADR 0007's "skill-provision"](./tanstack-ai-vocabulary-provisioning-compared-with-engine-adr-0007.md)
- [6. Policy / permissions](./tanstack-ai-vocabulary-policy-permissions.md)
- [7. Middleware, persistence, interrupts](./tanstack-ai-vocabulary-middleware-persistence-interrupts.md)
- [8. Structured output](./tanstack-ai-vocabulary-structured-output.md)
- [9. Events](./tanstack-ai-vocabulary-events.md)
- [10. Providers and adapters](./tanstack-ai-vocabulary-providers-and-adapters.md)
- [11. Vocabulary quick-reference](./tanstack-ai-vocabulary-vocabulary-quick-reference.md)
- [12. The rename that proves the point](./tanstack-ai-vocabulary-the-rename-that-proves-the-point.md)
- [13. Where the docs are silent](./tanstack-ai-vocabulary-where-the-docs-are-silent.md)
