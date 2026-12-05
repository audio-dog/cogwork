## Sources

cogwork: `packages/engine/src/playbook.ts` · `packages/engine/src/executor.ts` ·
`packages/engine/src/classify.ts` · `packages/engine/src/tools/policy.ts` ·
`packages/engine/src/source-control.ts` · `packages/engine/src/github/client.ts` ·
`packages/engine/src/github/provider.ts` · `packages/engine/src/external-harness-runtime.ts` ·
`packages/codex-cli/src/harness.ts` · `packages/claude-code/src/harness.ts` ·
`packages/cursor-acp/src/harness.ts` · `packages/contracts/src/triage.ts` ·
`packages/engine/operating-instructions/implement-agent/INSTRUCTIONS.md` ·
`packages/engine/docs/adr/0004-issue-tracker-and-source-control-provider-are-separate-ports.md` ·
`packages/engine/docs/adr/0010-codex-cli-is-an-external-harness.md` · `packages/engine/CONTEXT.md` ·
`~/.cogwork/control.db`

Codex CLI: `.repos/codex/codex-rs/core/src/exec_policy.rs` ·
`.repos/codex/codex-rs/shell-command/src/bash.rs` · `.repos/codex/codex-rs/config/src/state.rs` ·
`.repos/codex/codex-rs/execpolicy/README.md` · `.repos/codex/codex-rs/sandboxing/*.sbpl` ·
`.repos/codex/codex-rs/protocol/src/permissions.rs` ·
`.repos/codex/codex-rs/protocol/src/shell_environment.rs` · `.repos/codex/codex-rs/hooks/` ·
[hooks](https://learn.chatgpt.com/docs/hooks) ·
[rules](https://learn.chatgpt.com/docs/agent-configuration/rules) ·
[approvals and security](https://learn.chatgpt.com/docs/agent-approvals-security) ·
[subagents](https://learn.chatgpt.com/docs/agent-configuration/subagents) ·
[permissions](https://learn.chatgpt.com/docs/permissions)

Claude Code: [permissions](https://code.claude.com/docs/en/permissions) ·
[permission modes](https://code.claude.com/docs/en/permission-modes) ·
[hooks](https://code.claude.com/docs/en/hooks) ·
[hooks guide](https://code.claude.com/docs/en/hooks-guide) ·
[settings](https://code.claude.com/docs/en/settings) ·
[managed settings](https://code.claude.com/docs/en/managed-settings) ·
[sub-agents](https://code.claude.com/docs/en/sub-agents) ·
[CLI reference](https://code.claude.com/docs/en/cli-reference) ·
[headless](https://code.claude.com/docs/en/headless) ·
[Agent SDK: Claude Code features](https://code.claude.com/docs/en/agent-sdk/claude-code-features)

GitHub: [fine-grained PAT permissions reference](https://docs.github.com/en/rest/authentication/permissions-required-for-fine-grained-personal-access-tokens) ·
[Create a pull request](https://docs.github.com/en/rest/pulls/pulls#create-a-pull-request) ·
[Pulls REST reference](https://docs.github.com/en/rest/pulls) ·
[Issue comments REST reference](https://docs.github.com/en/rest/issues/comments) ·
[Labels REST reference](https://docs.github.com/en/rest/issues/labels) ·
[Apps REST reference](https://docs.github.com/en/rest/apps/apps) ·
[Creating a pull request](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/proposing-changes-to-your-work-with-pull-requests/creating-a-pull-request) ·
[gh help environment](https://cli.github.com/manual/gh_help_environment)

TanStack adapters (installed): `@tanstack/ai-codex@0.5.3` · `@tanstack/ai-claude-code@0.6.3` ·
`@tanstack/ai-sandbox@0.5.4`
