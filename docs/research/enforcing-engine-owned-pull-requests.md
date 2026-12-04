# Enforcing engine-owned pull requests

Date: 2026-09-03.

Scope: primary sources only. cogwork's own code, ADRs and Control store are read on disk and cited as
`path:line`. Codex CLI comes from the vendored checkout at `.repos/codex` (`4aa52f2c`, 2026-08-24) read
directly, cross-checked against `openai/codex@main` and `learn.chatgpt.com/docs/*` — the host that
`developers.openai.com/codex/*` now redirects to. Claude Code comes from `code.claude.com/docs/en/*`.
GitHub permission facts come from `docs.github.com` and the REST reference. `gh` precedence comes from
the `gh` manual. TanStack adapter behavior is read from the installed packages under `node_modules/.pnpm`.
Anything I could not verify is listed in the last section, not softened in the body.

- [Recommendation](./enforcing-engine-owned-pull-requests-recommendation.md)
- [1. What actually happened, from the Control store](./enforcing-engine-owned-pull-requests-what-actually-happened-from-the-control-store.md)
- [2. cogwork already has a command deny list, and it reaches neither external Harness](./enforcing-engine-owned-pull-requests-cogwork-already-has-a-command-deny-list-and-it-reaches.md)
- [3. Option 1 — deny at the tool / permission layer](./enforcing-engine-owned-pull-requests-option-1-deny-at-the-tool-permission-layer.md)
- [4. Option 2 — deny at the credential layer](./enforcing-engine-owned-pull-requests-option-2-deny-at-the-credential-layer.md)
- [5. Option 3 — deny at the network layer](./enforcing-engine-owned-pull-requests-option-3-deny-at-the-network-layer.md)
- [6. Option 4 — move PR creation into the engine](./enforcing-engine-owned-pull-requests-option-4-move-pr-creation-into-the-engine.md)
- [7. Defense in depth, and what each layer is actually for](./enforcing-engine-owned-pull-requests-defense-in-depth-and-what-each-layer-is-actually-for.md)
- [8. Verified empirically, 2026-09-03](./enforcing-engine-owned-pull-requests-verified-empirically-2026-09-03.md)
- [9. What I could not verify, and the open questions](./enforcing-engine-owned-pull-requests-what-i-could-not-verify-and-the-open-questions.md)
- [10. Decisions taken, 2026-09-03](./enforcing-engine-owned-pull-requests-decisions-taken-2026-09-03.md)
- [Sources](./enforcing-engine-owned-pull-requests-sources.md)
