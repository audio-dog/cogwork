## 3. Option 1 — deny at the tool / permission layer

### 3.1 Claude Code

Everything here is documented and strong, with one cogwork-specific catch.

- Deny beats allow, unconditionally. "Rules are evaluated in order: deny, then ask, then allow"
  ([permissions](https://code.claude.com/docs/en/permissions)), and a broad deny wins over a narrower
  allow.
- Deny survives the loosest mode: "Deny rules block in every mode, including `bypassPermissions`"
  ([permission modes](https://code.claude.com/docs/en/permission-modes)). This matters because the
  adapter launches with `--permission-mode bypassPermissions` whenever `policy.default === "allow"`,
  which `fullProfile` sets (`packages/engine/src/tools/policy.ts:41`).
- `PreToolUse` hooks are stronger still, and they cross the subagent boundary. From
  [hooks](https://code.claude.com/docs/en/hooks): hooks from settings files "also run inside subagents",
  and the input "carries the `agent_id` and `agent_type`" fields. From
  [the hooks guide](https://code.claude.com/docs/en/hooks-guide): a hook returning
  `permissionDecision: "deny"` "blocks the tool even in `bypassPermissions` mode or with
  `--dangerously-skip-permissions`". The contract is exit code 2 with the reason on stderr, or:

```json
{
  "hookSpecificOutput": {
    "hookEventName": "PreToolUse",
    "permissionDecision": "deny",
    "permissionDecisionReason": "The engine opens the pull request. Report ready-for-pr instead."
  }
}
```

- A `SubagentStart` hook exists and matches on agent type
  ([hooks](https://code.claude.com/docs/en/hooks)), and `Agent(Name)` deny rules can disable a named
  subagent outright ([permissions](https://code.claude.com/docs/en/permissions)).

**The catch: cogwork loads no settings files at all.** `packages/claude-code/src/harness.ts:393` sets
`settingSources: []`, which the adapter turns into `--setting-sources ""`
(`@tanstack/ai-claude-code/dist/esm/adapters/text.js`, `buildArgv`). Per the
[Agent SDK feature page](https://code.claude.com/docs/en/agent-sdk/claude-code-features), passing
`settingSources: []` "limits the agent to what you configure programmatically"; project CLAUDE.md, project
skills, commands and **subagents** load only when `"project"` is present. So a hook written into
`.claude/settings.json` in the prepared Worktree would never fire, and `.claude/agents/*.md` subagents are
not discovered either.

The seam that _does_ exist is the inline `--settings` JSON cogwork already builds
(`packages/claude-code/src/harness.ts:366-377`):

```ts
const claudeExecutableFor = (executable, request) =>
  [executable, "--settings", nativeSandboxSettings(request.policy), ...].join(" ");
```

Extending that object with `permissions.deny` and a `hooks.PreToolUse` entry is a small, engine-owned
change. **Whether `hooks` inside an inline `--settings` value is honored is not documented** — see the
open questions.

Known Bash-matching limits, quoted from [permissions](https://code.claude.com/docs/en/permissions):
patterns "that try to constrain command arguments are fragile"; wrappers such as `timeout`, `env`,
`nice` are stripped before matching; and a rule like `Bash(safe-cmd *)` does not authorize
`safe-cmd && other-cmd`. Read that as: a deny rule is a speed bump, a hook is a wall.

### 3.2 Codex CLI

Codex has two real mechanisms, and cogwork uses neither.

**Execution policy.** `.rules` files in Starlark, loaded per config layer from `<layer>/rules/*.rules`
(`.repos/codex/codex-rs/core/src/exec_policy.rs:53`, `:641-660`). The project layer's folder is
`.codex/` (`.repos/codex/codex-rs/config/src/state.rs:226`), so `<worktree>/.codex/rules/*.rules` is a
repo-local, per-Run seam. Decisions are `allow`, `prompt`, `forbidden`, and the strictest match across all
rules wins (`.repos/codex/codex-rs/execpolicy/README.md`).

```starlark
prefix_rule(
    pattern = ["gh", "pr", "create"],
    decision = "forbidden",
    justification = "The engine opens pull requests. Report ready-for-pr in the structured result.",
)
```

It can be tested with no model tokens at all:

```bash
codex execpolicy check --pretty --rules <path>/gh.rules -- gh pr create --title x
```

Crucially, **Codex unwraps `zsh -lc`**. `commands_for_exec_policy` calls `parse_shell_lc_plain_commands`
(`.repos/codex/codex-rs/core/src/exec_policy.rs:831`), and `extract_bash_command`
(`.repos/codex/codex-rs/shell-command/src/bash.rs:106-119`) accepts `-c` / `-lc` on `sh`, `bash` and
`zsh`. That is the exact shape cogwork sees in its own ledger:
`/bin/zsh -lc 'gh pr create --base main --head … --body-file .pr-body.md'`. Simple chains joined by
`&&`, `||`, `;` and `|` are split and each evaluated. Scripts with redirection, substitution, variables or
control flow are **not** unwrapped — they are evaluated as the single command
`["bash","-lc","<whole script>"]`, which a `gh` prefix rule does not match. Basename-versus-absolute-path
is a second gap: `/usr/bin/gh` matches a `gh` rule only with host-executable resolution enabled.

Under `approval_policy = "never"` — what cogwork sets
(`packages/codex-cli/src/harness.ts:359`) — a `prompt` decision is rejected outright rather than escalated
(`PROMPT_CONFLICT_REASON`, `.repos/codex/codex-rs/core/src/exec_policy.rs:51`). `never` itself means
"failures are immediately returned to the model, and never escalated"
(`AskForApproval`, `.repos/codex/codex-rs/protocol/src/protocol.rs`). It is not a licence to run anything.

**Hooks.** Codex ships a near-clone of Claude Code's hook system in `codex-rs/hooks/`, with
`PreToolUse`, `PermissionRequest`, `PostToolUse`, `SubagentStart`, `SubagentStop` and more. The generated
schema is explicit:

```json
"PreToolUsePermissionDecisionWire": { "enum": ["allow", "deny", "ask"] }
```

The hook sees `tool_name`, `tool_input`, `cwd`, `permission_mode`, `agent_id`, `agent_type`, and it
intercepts Bash, `apply_patch` and MCP tools — so it sees the whole `zsh -lc` script string, including the
complex-script case execpolicy cannot parse. Two operational notes:
[hooks](https://learn.chatgpt.com/docs/hooks) says non-managed hooks require review before running, so a
headless Run needs `--dangerously-bypass-hook-trust`; and `allow_managed_hooks_only = true` in
`requirements.toml` would ignore user and project hooks entirely.

`notify` is not a substitute. It fires on `AfterAgent` and cannot block
(`.repos/codex/codex-rs/hooks/src/legacy_notify.rs`).

Codex subagents "inherit your current sandbox policy" and can tighten it per agent
([subagents](https://learn.chatgpt.com/docs/agent-configuration/subagents)) — irrelevant to the incident,
since Codex spawned none, but relevant if cogwork ever declares custom Codex agents.

**Not supported, checked and absent:** there is no `trusted_commands`, `allowed_commands`, or
`sandbox_workspace_write.exclude_*` command key in `config.toml`. Command control is execpolicy or hooks,
nothing else. execpolicy is marked preview and its API may break.

### 3.3 Cursor ACP

`policyFidelity: "none"` (`packages/cursor-acp/src/harness.ts:370`). The runner declares no
`sandboxPolicy` at all and launches `agent --model <flag> acp` with `permissionMode: "default"`,
`permissions: "headless"` (`packages/cursor-acp/src/harness.ts:291`, `:354-355`). I found no
command-level allow/deny surface. **Any tool-layer control is therefore two Harnesses out of three, and
the deliberately weakest profile is the one left uncovered.**

### 3.4 The bypass paths, honestly

A control that blocks the literal string `gh pr create` is not a control. Ranked by how likely a
_helpful_ agent is to reach for it, not by how clever an attacker could be:

| Path                                                               | Beaten by a deny rule?                        | Beaten by a PreToolUse hook?        | Beaten by an engine-owned PR? |
| ------------------------------------------------------------------ | --------------------------------------------- | ----------------------------------- | ----------------------------- |
| `gh pr create …`                                                   | yes                                           | yes                                 | n/a — no reason to run it     |
| `zsh -lc 'gh pr create …'`                                         | Codex: yes (unwrapped). Claude: hook only     | yes                                 | n/a                           |
| `zsh -lc 'B=$(cat body.md); gh pr create --body "$B"'`             | **no** — Codex treats it as one opaque script | yes                                 | n/a                           |
| `gh api --method POST /repos/{o}/{r}/pulls`                        | only if the rule also covers `gh api`         | yes                                 | n/a                           |
| `gh api graphql -f query='mutation{createPullRequest…}'`           | only with an explicit rule                    | yes                                 | n/a                           |
| `curl -X POST -H "Authorization: bearer $(gh auth token)" …/pulls` | **no** — needs a `curl` rule                  | yes                                 | n/a                           |
| `/usr/bin/gh pr create`                                            | Codex: no, without host-executable resolution | yes                                 | n/a                           |
| a wrapper script the agent writes and runs                         | **no**                                        | yes, at the wrapper's own `zsh -lc` | n/a                           |
| a GitHub MCP server's `create_pull_request` tool                   | only if MCP names are denied too              | yes (hooks intercept MCP tools)     | n/a                           |
| `git push` with a PR-creating push option                          | n/a — GitHub has no such option (see §4)      | n/a                                 | n/a                           |

The pattern is clear. Deny rules enumerate; hooks intercept; the engine-owned PR removes the reason.
