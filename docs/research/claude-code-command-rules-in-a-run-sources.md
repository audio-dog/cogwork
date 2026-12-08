## Sources

Claude Code docs, fetched on 2026-12-07 as Markdown (`https://code.claude.com/docs/en/<page>.md`):
[permissions](https://code.claude.com/docs/en/permissions) (Wildcard patterns; Compound commands;
Wrappers; What a Bash rule doesn't match) ·
[permission modes](https://code.claude.com/docs/en/permission-modes) ·
[sandboxing](https://code.claude.com/docs/en/sandboxing) (Sandbox modes; Auto-allow mode) ·
[headless](https://code.claude.com/docs/en/headless) ·
[CLI reference](https://code.claude.com/docs/en/cli-reference) (`--permission-prompt-tool`,
`--permission-mode`, `--settings`, `--setting-sources`, `--disallowedTools`) ·
[errors](https://code.claude.com/docs/en/errors) (Permission prompt tool returned an invalid result) ·
[settings](https://code.claude.com/docs/en/settings)

Claude Code: version 2.1.337, `~/.local/bin/claude` → `~/.local/share/claude/versions/2.1.337`
(Mach-O arm64). The stream-json transcripts of the [live probes](./claude-code-command-rules-in-a-run-live-probes.md).

cogwork:

- `packages/engine/src/tools/policy.ts`: `hardDenyCommands`, `fullProfile`, the `full` extras,
  `decideTool`, `gateDecision`
- `packages/engine/src/stacked-command-rules.ts`: `codingCommandRules`, `stackedCommandRules`
- `packages/engine/src/run-access.ts`: `sandboxPolicy`, `resolveRunAccess`
- `packages/engine/src/stacked-implement-template.ts`, `packages/engine/src/stacked-follow-up-template.ts`,
  `packages/engine/src/issue-workflow-catalog.ts`: which Operations use which rule list
- `packages/engine/src/external-harness-runtime.ts`: `openChat` passes `policy: request.access.policy`
  to `defineSandbox`
- `packages/claude-code/src/harness-native-arguments.ts`: `nativeSettings`, `claudeExecutableFor`
- `packages/claude-code/src/harness.ts`: `adapterConfig`, `disallowedToolsFor`, `policyFidelity`
- `packages/claude-code/src/harness-host.test.ts`: the asserted permission mode and sandbox settings
- `packages/claude-code/GLOSSARY.md`: "Native Run access"
- `packages/engine/src/run-preparation.ts` (`pushOwner: "engine"`), `packages/engine/src/worktree.ts`
  (`pushOwnership`), `apps/cli/src/platform.ts` (`blockPush`)
- `packages/engine/docs/adr/0019-full-runs-act-on-github-with-the-connection-token.md`
- `docs/adr/0045-the-agent-places-its-pull-request-in-a-stack-with-engine-tools.md`

TanStack (installed):

- `@tanstack/ai-claude-code@1.0.0`: `src/adapters/text.ts` (`buildArgv`, `buildPermissionResolver`,
  `chatStream`), `src/adapters/policy-map.ts` (`mapPolicyToClaudeFlags`)
- `@tanstack/ai-sandbox@1.0.0`: `src/policy.ts` (`patternToRegExp`, `evaluateCommand`),
  `src/tool-bridge.ts` (`BRIDGED_MCP_SERVER_NAME`, the permission descriptor)

GitHub: [#1652](https://github.com/audio-dog/cogwork/issues/1652) ·
[#1554](https://github.com/audio-dog/cogwork/issues/1554)
