# t3code model, part: provider mapping (question 3)

Main file: [sandbox-and-permissions-t3code-model.md](./sandbox-and-permissions-t3code-model.md). Date: 2026-12-09. t3code commit: `685b2416d7a9`.

Labels: **source** = read in source. **docs** = read in the t3code docs. **inference** = I concluded it. All paths are relative to the root of the t3code clone.

Short names in this part:

- `Claude.ts` = `apps/server/src/orchestration-v2/Adapters/ClaudeAdapterV2.ts`
- `Codex.ts` = `apps/server/src/orchestration-v2/Adapters/CodexAdapterV2.ts`
- `cursor/adapter.ts` = `packages/provider-cursor/src/server/adapter.ts`

## Rules for all adapters

- "Never emulate missing permission modes. Expose only modes the provider enforces natively… Unoffered stored modes fall back to Supervised." (docs: `docs/internals/03_providers.md:47-50`)
- The fallback is in code: a stored mode that is not in `supportedRuntimeModes` becomes `approval-required` (source: `apps/server/src/orchestration-v2/RuntimePolicy.ts:82-91`).
- The UI lists only the modes that the provider reports. A provider that reports none gets all four (source: `apps/web/src/components/chat/runtimeModeConfig.ts:49-59`).
- Test kits and record scripts can override `approvalPolicy` and `sandboxPolicy`. Production code does not (source: `RuntimePolicy.ts:205-234`, `apps/server/src/orchestration-v2/runtimeLayer.ts:83`).

## Claude (driver `claudeAgent`, `@anthropic-ai/claude-agent-sdk` ^0.3.321)

### Mode table

| Runtime mode | `permissionMode` | `canUseTool` installed | `allowDangerouslySkipPermissions` |
| --- | --- | --- | --- |
| `approval-required` | `default` | yes | no |
| `auto-accept-edits` | `acceptEdits` | yes | no |
| `auto` | `auto` | yes | no |
| `full-access` | `bypassPermissions` | yes (see the note) | `true` |
| any, with `interactionMode: plan` | `plan` | yes | as above |

- The mapping function is `permissionModeForClaudeRuntimePolicy` (source: `Claude.ts:4027-4074`).
- `claudeRuntimeQueryPolicyForRuntimePolicy` adds the downgrade. If the settings of Claude disable `bypassPermissions`, the mode becomes `auto`. If they also disable auto mode, it becomes `default` (source: `Claude.ts:4096-4142`).
- t3code finds these settings in `remote-settings.json`, `settings.json`, the SDK function `resolveSettings`, and the launch argument `--settings`. The keys are `permissions.disableBypassPermissionsMode` and `disableAutoMode` (source: `Claude.ts:4267-4337`).
- Note on `canUseTool`: the policy flag `installPermissionCallback` is true for all modes except a `full-access` that is not downgraded, and it is always true in plan mode (source: `Claude.ts:4096-4142`). The call site passes `canUseTool` always (source: `Claude.ts:15183`). A comment says: "T3 installs canUseTool in every mode on purpose (AskUserQuestion, ask rules)" (source: `Claude.ts:1695-1696`).

### The code that sends the values

`makeClaudeQueryOptions` builds the SDK query options (source: `Claude.ts:2740-2942`; call site `Claude.ts:15142-15190`).

| Option | What t3code sets | Source |
| --- | --- | --- |
| `permissionMode` | The table value. A launch argument `--permission-mode` or `--dangerously-skip-permissions` of the instance has priority. | `Claude.ts:2838-2842` |
| `canUseTool` | The t3code callback | `Claude.ts:2854` |
| `allowDangerouslySkipPermissions` | `true` with `bypassPermissions` | `Claude.ts:2855-2857`, `:4139` |
| `allowedTools` | Only the own MCP tools of t3code (a wildcard, or a read-only list). "The user's servers are not pre-approved". | `Claude.ts:2852-2853`, `:3056-3085` |
| `disallowedTools` | Not passed by the call site | `Claude.ts:15142-15190` |
| `sandbox` | **Not set.** The field does not occur in the options. | `Claude.ts:2740-2942` (search) |
| `settingSources` | **Not set** in the query options. It occurs only in the settings probe. | `Claude.ts:4293`, `:6634`; `apps/server/src/provider/ClaudeProvider.ts:232-235` |
| `settings` | Launch-argument settings plus the model selection | `Claude.ts:2858-2871` |
| `additionalDirectories` | cwd, `workspace.extraRoots`, the attachments folder, each `--add-dir` | `Claude.ts:2933-2938` |
| `cwd` | Worktree path, or the project root | `Claude.ts:2941` |
| `systemPrompt` | Preset `claude_code` plus appended text | `Claude.ts:2882-2902` |
| `env` | The instance environment (see the Restrictions part) | `Claude.ts:2880` |

### Does the person's own Claude configuration apply?

- **Yes.** t3code does not pass `settingSources` (source: search of `Claude.ts`). The SDK docs say: "When `settingSources` is omitted or `undefined`, `query()` loads the same filesystem settings as the Claude Code CLI: user, project, and local." (docs: <https://code.claude.com/docs/en/agent-sdk/typescript>, section SettingSource, read on 2026-12-09). The clone has no `node_modules`, so the installed SDK source (`^0.3.321`, `apps/server/package.json:37`) is not read.
- A result (**inference**): if the person turned on the sandbox of Claude Code in their own settings, that sandbox applies in t3code. t3code does not turn it on or off.
- More support in t3code:
  - "T3 Code drives your Claude Code installation, login, skills, and plugins" (docs: `docs/user/providers-claude.md:3`).
  - Auto mode is not available if `disableAutoMode` is in the managed, user, or project settings (docs: `docs/user/providers-claude.md:43`).
  - A comment in the adapter: "CLI-forwarded requests need a person's decision even under bypass (ask rules, safety checks, or settings fallback)" (source: `Claude.ts:4362-4363`).
- An instance can have its own config folder through `CLAUDE_CONFIG_DIR` (source: `apps/server/src/provider/Drivers/ClaudeHome.ts:40-50`; docs: `docs/user/providers-claude.md:16-27`).
- Claude Code itself refuses `bypassPermissions` when it runs as root. t3code only recognizes that refusal text on stderr (source: `Claude.ts:433-435`).

### Modes not offered

Claude offers all four modes. The downgrade above is the only fallback. t3code shows a notice when it applies (source: `Claude.ts:4343-4358`).

## Codex (driver `codex`, `codex app-server`)

### Mode table

Function `codexRuntimeModeTurnDefaults` (source: `Codex.ts:873-921`):

| Runtime mode | `approvalPolicy` | `approvalsReviewer` | `sandboxPolicy` |
| --- | --- | --- | --- |
| `approval-required` | `untrusted` | `user` | `{type: "readOnly"}` |
| `auto-accept-edits` | `on-request` | `user` | `{type: "workspaceWrite"}` |
| `auto` | `on-request` | `auto_review` | `{type: "workspaceWrite"}` |
| `full-access` | `{granular: {mcp_elicitations: true, request_permissions: false, rules: false, sandbox_approval: false, skill_approval: false}}` | `user` | `{type: "dangerFullAccess"}` |

- t3code does not use `never` in Full access. The reason in a comment: "`never` also rejects browser and app access prompts before the client sees them." (source: `Codex.ts:905`)

### The code that sends the values

- `buildCodexTurnStartParams` puts `cwd`, `approvalsReviewer`, `approvalPolicy`, `sandboxPolicy`, and `collaborationMode: {mode: interactionMode}` in each `turn/start` (source: `Codex.ts:950-1064`, `:8579-8580`).
- With `workspaceWrite`, `writableRoots` holds only `workspace.extraRoots` (source: `Codex.ts:977-986`).
- t3code sets no `networkAccess` field (source: `Codex.ts:950-1064`). The Codex default applies (**inference**).
- `thread/start` carries cwd, model, config, MCP servers, and skills. It carries no sandbox and no approval value (source: `Codex.ts:1772-1847`, `:8986-8998`).
- The process is `codex app-server -c thread_unload_delay_secs=0 <launchArgs>` (source: `apps/server/src/provider/codexLaunchArgs.ts:19-28`).

So t3code **does** set the native OS-sandbox setting of Codex. Codex enforces it. t3code has no sandbox code.

### Does the person's own Codex configuration apply?

- **Source: yes.** t3code sets `CODEX_HOME` only when the instance has a `homePath` (source: `Codex.ts:2116-2119`; `apps/server/src/provider/CodexProvider.ts:628-640`). Without it, Codex reads the person's `~/.codex`.
- The person's `config.toml` applies (source: comments at `Codex.ts:935`, `:1043-1045`, `:1838`).
- The values in `turn/start` override the approval and sandbox values for that turn (**inference** from the protocol use).

### Approvals that t3code answers itself

- In Full access, Codex can still ask about a command that it thinks is dangerous. t3code answers `accept` itself when the request has no network approval context (source: `Codex.ts:6721-6733`).
- A managed-network request still goes to the person (source: `Codex.ts:6721-6733`).

### Modes not offered

Codex offers all four modes.

## Cursor (driver `cursor`, UI label "Grok Build", `@cursor/sdk` 1.5.5)

### Mode table

Function `cursorRuntimeAgentPolicy` and `makeCursorAgentOptions` (source: `cursor/adapter.ts:193-217`, `:346-376`):

| Runtime mode | `local.autoReview` | `local.sandboxOptions.enabled` | `local.settingSources` |
| --- | --- | --- | --- |
| `approval-required` | true | true (false on Windows) | `user`, `team`, `mdm`, `plugins` |
| `auto-accept-edits` | false | true | `user`, `team`, `mdm`, `plugins` |
| `auto` | true | true (false on Windows) | `user`, `team`, `mdm`, `plugins` |
| `full-access` | false | false | `project`, `user`, `team`, `mdm`, `plugins` |

- More options: `mode` is `plan` or `agent`, `local.cwd`, `local.dirs = workspace.extraRoots`, `enableAgentRetries: true` (source: `cursor/adapter.ts:346-376`).
- So t3code **does** set the native OS-sandbox setting of the Cursor SDK. The SDK enforces it.
- The project configuration (settings, hooks, MCP servers) loads only in Full access (source: `cursor/adapter.ts:335`; docs: `docs/user/providers-grok.md:29`).
- "The SDK loads no CLI settings unless `settingSources` is supplied" (source: `cursor/adapter.ts:326`). t3code supplies the user sources in all modes, so the person's own user configuration applies.

### No interactive approvals

- All `approvals.*` capabilities are false (source: `cursor/adapter.ts:136-144`).
- `respondToRuntimeRequest` fails with "Cursor Agent SDK does not expose interactive approval requests." (source: `cursor/adapter.ts:3722-3732`)
- The enforcement is `"native"` (source: `cursor/adapter.ts:183-185`).
- Thus, for this provider, a runtime mode selects a sandbox state and an auto-review state. It does not select a prompt to the person.

### Windows and other limits

- On Windows, Auto and Supervised run with no file isolation when Auto-review is on. Auto-accept edits cannot start (docs: `docs/user/providers-grok.md:25`; source: `cursor/adapter.ts:2902-2912`).
- Before a Full access run, t3code primes the sandbox support check with the helper `cursorsandbox` (source: `packages/provider-cursor/src/server/CursorAgentSdk.ts:572-599`, `:658-660`).
- Text generation (titles and the like) runs with the sandbox on and `settingSources: []`. It refuses to run if the person has a custom `~/.cursor/sandbox.json` (source: `packages/provider-cursor/src/server/textGeneration.ts:52-58`, `:84-86`, `:151-153`, `:239-244`).

### The SDK patch

- `patches/@cursor__sdk@1.5.5.patch` changes minified SDK files (source: `pnpm-workspace.yaml:298`).
- By a search for the `__t3*` markers, the changes are: a hook for background shells, rules from parent directories, a startup-phase hook, a model-list cache, and a resume change.
- I found no change to the sandbox or to approvals. **This is partially verified.** I did not do a full token diff.

### Modes not offered

The driver declares no `supportedRuntimeModes`, so the UI offers all four (source: search in `packages/provider-cursor`).

## Other providers

| Provider | How the runtime mode maps | Modes offered | Source |
| --- | --- | --- | --- |
| OpenCode | A permission ruleset. Full access: allow `*`. Other modes: shell `ask`, `external_directory` `ask`, `edit` `allow` only in Auto-accept edits. Plan: `edit` `deny`. | All four. Auto has no equivalent and asks. | `packages/provider-opencode/src/server/v2/adapter.ts:504-530`; `src/server/adapter.ts:670-740`; `src/server/status.ts:906`; docs `docs/user/permission-modes.md:28` |
| Generic ACP (Registry agents) | t3code answers the permission requests of the agent by mode. Reads: allow. Supervised: ask. Auto-accept edits: allow an edit, delete, or move in cwd or the extra roots (canonical path check), ask for the rest. Auto and Full access: allow. | All four | `packages/provider-acp/src/server/clientPolicy.ts:190-303`; docs `docs/user/providers-acp.md:35-41` |
| Kiro | Autopilot is on only in Full access. | Supervised, Full access | `packages/provider-kiro/src/server/acpSupport.ts:54-79` |
| fx | Native modes `ask`, `auto`, `full-access`. Full access needs fx 0.0.14 or later. | Supervised, Auto, Full access | `packages/provider-fx/src/server/acpSupport.ts:56-62`, `:120-155`; `status.ts:45-46` |
| Muse | Profiles `:ask-me`, `:auto-review`, `:unrestricted`. `--disable-sandbox` in Full access. | Supervised, Auto, Full access | `packages/provider-muse/src/server/sdk.ts:137-158`; `status.ts:35` |
| Pi | t3code injects a Pi extension. The extension reads `T3_PI_RUNTIME_MODE` and asks before each tool call below Full access. It lets read-only tools pass, and workspace edits in Auto-accept edits. `auto` is sent as `approval-required`. | Supervised, Auto-accept edits, Full access | `packages/provider-pi/src/server/mcpExtensionSource.ts:66-74`, `:473-492`; `mcpInjection.ts:314-317`; `status.ts:62` |
| Antigravity | The adapter sets the ACP session mode of the agent from the runtime mode. Value table not read. | Without Auto unless the account offers it | `apps/server/src/orchestration-v2/Adapters/AntigravityAdapterV2.ts:350`; `apps/server/src/provider/AntigravityProvider.ts:549-599` |

Two of these rows do not agree with the letter of the rule "do not fake a mode by auto-answering approvals in T3": the generic ACP policy and the Pi extension decide in t3code code. The docs state the ACP behavior openly: "T3 Code answers according to the thread's permission mode" (docs: `docs/user/providers-acp.md:35-41`). I report this as a fact about the source. I do not judge it.
