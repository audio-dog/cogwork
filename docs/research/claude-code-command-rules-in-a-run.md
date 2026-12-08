# Claude Code: which matcher decides a Bash command in a Run

Date: 2026-12-07. Resolves [#1652](https://github.com/audio-dog/cogwork/issues/1652). Related:
[#1554](https://github.com/audio-dog/cogwork/issues/1554), [#1626](https://github.com/audio-dog/cogwork/issues/1626).

**Question:** In a Claude Code Run, which matcher decides a Bash command? Does it deny the commands that
#1554 fixes on the engine path?

**Answer:** Claude Code's own matcher decides. It reads each `commands.deny` rule as a native
`Bash(<rule>)` deny. In Claude Code 2.1.337 it denies every command in #1652 that the rules mean to deny,
in the stacked rule list and in the non-stacked `full` rule list. The `approval_prompt` tool of
`@tanstack/ai-claude-code` never decides a Bash command in a `full` Run, because the Run starts Claude Code
in `bypassPermissions` mode. Keep the native projection as it is.

- [Recommendation](./claude-code-command-rules-in-a-run-recommendation.md)
- [Results](./claude-code-command-rules-in-a-run-results.md)
- [How Claude Code matches a Bash rule](./claude-code-command-rules-in-a-run-how-claude-code-matches-a-bash-rule.md)
- [The approval prompt path](./claude-code-command-rules-in-a-run-the-approval-prompt-path.md)
- [Live probes](./claude-code-command-rules-in-a-run-live-probes.md)
- [Sources](./claude-code-command-rules-in-a-run-sources.md)
- [Proposed follow-up ticket](./claude-code-command-rules-in-a-run-proposed-follow-up-ticket.md)
