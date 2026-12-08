## The approval prompt path

### What the TanStack adapter passes

`@tanstack/ai-claude-code@1.0.0`, `src/adapters/text.ts`:

- `chatStream` reads the Sandbox policy with `getSandboxPolicy`. When a policy is present, it makes a
  permission tool `{ toolName: 'approval_prompt', resolve: this.buildPermissionResolver(…) }` and
  serves it on the host tool bridge. The bridge's MCP server name is `tanstack`
  (`BRIDGED_MCP_SERVER_NAME` in `@tanstack/ai-sandbox/src/tool-bridge.ts`).
- `buildArgv` passes `--setting-sources` with `config.settingSources.join(',')`, then `-p`,
  `--output-format stream-json`, `--verbose`, `--model`, and `--permission-mode` with
  `modelOptions?.permissionMode ?? config.permissionMode ?? policyFlags.permissionMode ?? 'bypassPermissions'`.
- It passes `--disallowedTools` with the config list and the policy flags, then
  `--mcp-config .tanstack-mcp-bridge-<run>.json` and
  `--permission-prompt-tool mcp__tanstack__approval_prompt`.
- `buildPermissionResolver` reads `input.command` of a Bash request and calls `resolveApproval`, which
  calls `evaluateCommand`. It answers `{ behavior: 'allow' }` or
  `{ behavior: 'deny', message: 'Denied by sandbox policy.' }`.

`src/adapters/policy-map.ts` (`mapPolicyToClaudeFlags`) sets the permission mode from the policy's
`default`: `'allow'` gives `bypassPermissions`, `'ask'` gives `acceptEdits`, `'deny'` gives `default`.
It puts a command rule into `--disallowedTools` only when the rule is a bare built-in tool name. Its
header says that "fine-grained command-glob enforcement is left to the MCP permission-prompt tool".

Cogwork sets no permission mode (`adapterConfig` in `packages/claude-code/src/harness.ts`). The `full`
preset has `default: "allow"` (`fullProfile` in `packages/engine/src/tools/policy.ts`), so a `full` Run
starts in `bypassPermissions`. `harness-host.test.ts` asserts this: `capture.permissionMode` is
`readOnly ? "acceptEdits" : "bypassPermissions"`. Cogwork passes `settingSources: []`, so the argument is
`--setting-sources ""`. Cogwork's own `--settings`, `--strict-mcp-config` and `--mcp-config` come first,
through `claudeExecutable`. `--disallowedTools` is `Write,Edit,MultiEdit,NotebookEdit` in a `full` Run,
and `Bash,Write,Edit,MultiEdit,NotebookEdit` in a read-only Run (`disallowedToolsFor`).

### What the docs say

- [Permission modes](https://code.claude.com/docs/en/permission-modes): "Deny rules block in every mode,
  including `bypassPermissions`."
- [Permissions](https://code.claude.com/docs/en/permissions): `bypassPermissions` "Skips permission
  prompts, except for the actions no mode auto-approves".
- [Headless](https://code.claude.com/docs/en/headless): "In a Manual mode `claude -p` run, a call that
  needs approval is denied unless something approves it, such as a `PermissionRequest` hook or a
  `--permission-prompt-tool`."
- [Sandboxing](https://code.claude.com/docs/en/sandboxing), auto-allow mode: "Claude Code approves a
  command automatically, with no prompt, when the command runs inside the sandbox." And: "A command in a
  form that a `Bash` deny rule matches is still blocked".
- [CLI reference](https://code.claude.com/docs/en/cli-reference), `--permission-prompt-tool`: "Specify an
  MCP tool to handle permission prompts in non-interactive mode."

### What Claude Code 2.1.337 does

The probe server logs each call to the permission tool and answers `{"behavior":"allow"}`, the same shape
as the TanStack resolver. Each run sent the same four commands: `git status`,
`git commit --allow-empty -m probe`, `git push origin HEAD:refs/heads/a2`, and
`/usr/bin/git -C . push origin HEAD:refs/heads/a3`. The stacked list denies the two pushes.

| `--permission-mode`                | `autoAllowBashIfSandboxed` | Calls to `approval_prompt`                   | Pushes | Commit |
| :--------------------------------- | :------------------------- | :------------------------------------------- | :----- | :----- |
| `bypassPermissions` (a `full` Run) | `true` (a `full` Run)      | none                                         | denied | ran    |
| `bypassPermissions`                | `false`                    | none                                         | denied | ran    |
| `default`                          | `true`                     | none                                         | denied | ran    |
| `default`                          | `false`                    | one, for `git commit --allow-empty -m probe` | denied | ran    |

The one logged call (run r-a-default-noauto):

```json
{
  "name": "approval_prompt",
  "arguments": {
    "tool_name": "Bash",
    "input": { "command": "git commit --allow-empty -m probe", "description": "probe command 2" },
    "tool_use_id": "toolu_probe_02"
  },
  "_meta": { "claudecode/toolUseId": "toolu_probe_02", "progressToken": 2 }
}
```

From these runs:

1. **In a `full` Run, Claude Code never calls `approval_prompt` for Bash.** The permission mode is
   `bypassPermissions`, so no Bash call needs approval. `autoAllowBashIfSandboxed` does not change this.
2. **Claude Code checks the native deny rules before the prompt tool.** Both pushes were denied in all
   four runs, and the tool was never called for them.
3. **The tool is called only for a command that needs approval.** That needs `default` mode with
   `autoAllowBashIfSandboxed: false`. `git status` is read-only and needs no approval.
4. **The TanStack answer shape is valid.** `{"behavior":"allow"}` with no `updatedInput` let the commit
   run.

Thus `evaluateCommand` does not decide a Bash command in a Claude Code Run. #1554 changes `decideTool`
only, and no change on the Claude Code path is necessary for #1554.

### What routing Bash through `approval_prompt` costs

To make `approval_prompt` decide Bash, cogwork must set `permissionMode: "default"` in `adapterConfig`
and set `autoAllowBashIfSandboxed: false`. The costs:

- Every Bash command that is not read-only waits for one MCP round trip to the engine.
- In `default` mode, other tools that need approval, such as WebFetch, also go to `approval_prompt`.
  This changes the posture of the whole `full` Run, not only of Bash.
- The tool decides with `evaluateCommand` on the raw string. That matcher is weaker than Claude Code's
  (see [How Claude Code matches a Bash rule](./claude-code-command-rules-in-a-run-how-claude-code-matches-a-bash-rule.md)),
  and #1554 does not change it.
- The native deny rules still run first, so the tool can only add `evaluateCommand` denials. The probes
  found no command that `evaluateCommand` denies and Claude Code allows.
