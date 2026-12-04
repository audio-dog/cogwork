## 9. What I could not verify, and the open questions

**Could not verify.**

- ~~Whether a `hooks` block inside Claude Code's inline `--settings` JSON is honored.~~ **Answered
  in §8.1: yes**, with `settingSources: []` and under `bypassPermissions`, including inside subagents.
- The full `--permission-prompt-tool` contract. The adapter builds a resolver for it
  (`@tanstack/ai-claude-code`, `buildPermissionResolver`), but the docs publish no input or output schema,
  do not say which permission modes consult it, and do not say whether it fires for subagent tool calls or
  under `bypassPermissions`. Treat it as an implementation detail of the adapter, not a control.
- Whether Claude Code's `permissions.deny` rules apply to subagent tool calls. Hooks are documented to;
  deny rules are not documented either way. The subagent frontmatter `tools` allowlist is documented as
  enforced, but frontmatter is unreachable while `settingSources` is `[]`.
- Whether GraphQL `createPullRequest` enforces the same permission as the REST endpoint. GitHub publishes
  no per-mutation permission note. The only way to settle it is to mint a Contents-write / PR-none token
  and try it.
- Whether GitHub supports `git push --push-option` at all. GitHub publishes no page affirming or denying
  it. This is a documented absence, not a documented "no".
- Exactly which command created PR #467. It is absent from the run's event log, and the sequence numbers
  are contiguous, so it was never emitted rather than lost. I could not recover it.
- ~~Whether Codex's project layer is trusted in cogwork's headless launch.~~ **Answered in §8.3**:
  project trust is a real gate, and `/Users/taylorsteele/sites/cogwork` is already trusted, so a
  repo-local `.codex/hooks.json` does load for Runs in its linked worktrees. Per-hook trust is a second,
  separate gate that fails silently. Whether a `.rules` execpolicy file follows the same path is still
  untested.
- `.repos/codex` is pinned at 2026-08-24; the installed Codex is 0.153.0 (2026-09-03). I cross-checked the
  execpolicy and hooks claims against `openai/codex@main`, but the vendored line numbers are from the
  older tree.

**Open questions for the maintainer.**

Questions 1, 2, 4 and 5 from the first draft are now resolved — see §10. What remains:

1. **How does a fresh machine acquire hook trust?** Decision 4 in §10 says cogwork manages the
   `trusted_hash`, but the mechanism is unbuilt: who writes the entry, at what point in setup, and what
   the loud failure looks like when it is missing. This gates the hook work.
2. **Re-mint or credential helper?** §8.6 frames the choice. It determines the injection shape, so picking
   it late means rebuilding. Not urgent while the App is deferred, but it should not be decided by
   accident.
3. **What do workspaces that cannot enforce actually get?** A classic-PAT workspace cannot express the
   §4 split, and Cursor ACP has no policy surface at all. So "PR creation is enforced" is a per-workspace
   fact with more than one state, not a global guarantee. This has the same shape as the
   `fileEventFidelity` work — a native inequality that must stay visible rather than be smoothed away —
   and it wants modelling as a capability rather than an assumption.
4. **Bot identity.** Under an App, PRs are authored by the App rather than by the human. That touches
   CODEOWNERS, branch protection, required reviews and notification routing. Mostly an improvement — a bot
   cannot approve its own PR — but it is a visible change to how the repo behaves for people, and it is a
   product decision rather than plumbing.
