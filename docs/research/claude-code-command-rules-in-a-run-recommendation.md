## Recommendation

**Keep the native `Bash(<rule>)` projection in `harness-native-arguments.ts` as it is.** Do not translate
the rules. Do not send Bash through `approval_prompt`. Close #1652 after the small documentation ticket in
[Proposed follow-up ticket](./claude-code-command-rules-in-a-run-proposed-follow-up-ticket.md) is filed.

### Why

1. **The native matcher already denies the #1652 commands.** In Claude Code 2.1.337, each #1652 command
   that the rules mean to deny is denied, on the stacked list and on the non-stacked `full` list
   ([Results](./claude-code-command-rules-in-a-run-results.md)). No probed command is denied by the
   engine and allowed by Claude Code.
2. **A translation has nothing to fix.** Claude Code reads a cogwork glob with the meaning that cogwork
   intends: `*` at the start, in the middle or at the end matches any text, and the rule is anchored
   where it has no `*`. Claude Code also splits compound commands, checks the full command, normalizes
   whitespace, and matches a rule across a newline
   ([How Claude Code matches a Bash rule](./claude-code-command-rules-in-a-run-how-claude-code-matches-a-bash-rule.md)).
   The only Claude-only syntax is a trailing `:*`, and no cogwork rule has a colon. A translation layer
   would be new code that can only change correct decisions.
3. **`approval_prompt` is never called for Bash in a `full` Run, and it would be weaker.** A `full` Run
   starts Claude Code in `bypassPermissions`, so `autoAllowBashIfSandboxed` does not matter for this
   question. Claude Code checks native deny rules before the prompt tool
   ([The approval prompt path](./claude-code-command-rules-in-a-run-the-approval-prompt-path.md)). To
   route Bash through it, cogwork must leave `bypassPermissions` and drop `autoAllowBashIfSandboxed`.
   Then each Bash call waits for an MCP round trip, and the decision comes from raw `evaluateCommand`,
   which #1554 does not change.
4. **The rules are guardrails.** Engine ADR 0019 says the `commands.deny` rules "are guardrails, not a
   boundary. They stop the usual shape of a mistake." The two shapes that get past both matchers,
   `bash -c '…'` under a rule with no leading `*` and a heredoc into a shell, are not the usual shape.
   #1554 already puts `bash -c` and `eval` out of scope for the same reason.
5. **A push to `origin` also fails mechanically.** Every Run checkout is made with
   `pushOwner: "engine"` (`packages/engine/src/run-preparation.ts`), so `Worktree` calls `Git.blockPush`.
   The CLI's Git service then sets `remote.origin.pushurl` to `cogwork-invalid://engine-owned-push` in the
   worktree config (`apps/cli/src/platform.ts`). A shell push that gets past the rules still fails. A
   push to an explicit URL does not, and ADR 0019 names that case as a limit of the guardrail.

### How this fits ADR 0045 and #1554

- ADR 0045 lets a stacked Run push its own branch, and #1626 changes the stacked deny list for it. Each
  rule that #1626 writes reaches Claude Code as a native deny through the same projection. No Claude Code
  change is necessary for #1626.
- #1554 changes `git push*` to `*git push*` in the `full` profile. The same list reaches Claude Code, so
  Claude Code then also denies `bash -c 'git push …'` in a non-stacked Run (probe r-w7 shows this with
  `*git push*`).
- #1554 changes only `decideTool`. On the Claude Code path, `decideTool` and `evaluateCommand` do not
  decide Bash, so #1554 needs no Claude Code counterpart.

### What stays true after a Claude Code upgrade

The native matcher is Claude Code's code, and the docs and the live behaviour already disagree on one
point (`/usr/bin/git`). A later Claude Code version can change the matcher. The
[live probes](./claude-code-command-rules-in-a-run-live-probes.md) need no model credits, so a person can
run them again after an upgrade in about one minute.
