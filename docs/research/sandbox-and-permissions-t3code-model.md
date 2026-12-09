# Sandbox and permissions: the t3code model

**Answer.** t3code has no OS sandbox of its own: it starts each provider, each terminal, and each setup script as the OS user of the T3 server, and its security document says that an environment "is not a sandbox". The only control is one runtime mode for each thread (`approval-required`, `auto-accept-edits`, `auto`, `full-access`; the default is `full-access`), and each provider adapter translates that mode into the native settings of the provider. A native OS sandbox is in use only where the provider has one: Codex (`sandboxPolicy`) and the Cursor SDK (`sandboxOptions.enabled`); for Claude, t3code sets `permissionMode` and a `canUseTool` callback, and it sets no `sandbox` option. An approval request goes from the provider to the person and back with no timer, so a run with no person present waits. Ceilings (managed policy `maxRuntimeMode`, MCP client access, `T3-Mode-Limit`, `linkOrigin`) can only make a mode narrower, and t3code refuses a turn above a ceiling.

Date: 2026-12-09. t3code commit: `685b2416d7a9` (`685b2416d7a9347d9f7cce69a6bd09390fc3a863`).

## How to read this note

- All paths are relative to the root of the t3code clone.
- Each claim has a label. **source** = read in source. **docs** = read in the t3code docs. **inference** = not written in t3code; I concluded it.
- "Harness" is the Cogwork word. This note uses the t3code words: provider, driver, adapter, runtime mode, thread.
- The UI names of the four runtime modes are Supervised, Auto-accept edits, Auto, Full access (source: `apps/web/src/components/chat/runtimeModeConfig.ts:24-44`).
- The driver `cursor` has the UI label "Grok Build". It runs `@cursor/sdk` 1.5.5 (source: `packages/provider-cursor/src/client.ts:8`; docs: `docs/user/cursor.md:3`).

The parts of this note:

| Part | Content |
| --- | --- |
| This file | Questions 1, 2, and 8; short mapping table; open questions |
| [Providers](./sandbox-and-permissions-t3code-model-providers.md) | Question 3: the exact mapping for each provider |
| [Approvals](./sandbox-and-permissions-t3code-model-approvals.md) | Question 4: the approval flow and runs with no person present |
| [Restrictions](./sandbox-and-permissions-t3code-model-restrictions.md) | Questions 5, 6, and 7: restrictions that t3code adds, setup scripts, terminal, UI |

## 1. Own OS sandbox

**t3code has no OS access sandbox that t3code wrote.**

- The security document says: "An environment is a T3 server running as an OS user. It is not a sandbox: it intentionally runs agents and terminals with that user's privileges." (docs: `SECURITY.md:16-17`)
- It also says: "A full-access agent can do whatever the user can." (docs: `SECURITY.md:101`)

What I searched:

- `rg -il 'sandbox-exec|seatbelt|landlock|bubblewrap|bwrap|firejail|\bdocker\b|podman|nsjail|gvisor|apparmor|seccomp'` in the full clone, without `node_modules` and lock files. Then I read each hit line.
- `rg -i sandbox -c` by file.

What I found:

| Term | Result |
| --- | --- |
| `sandbox-exec`, Seatbelt, Landlock, bubblewrap, `bwrap`, firejail, nsjail, gVisor, seccomp | No use in the t3code source. The only hits are Codex transcript fixtures and minified text in the Cursor SDK patch. (source: search) |
| AppArmor | Only for the headless Chrome of the preview browser. It lets the sandbox of Chrome run. It does not confine an agent. (source: `apps/server/src/preview/PreviewBrowserHost.ts:17-22`, `apps/server/src/cli/browser.ts:143-207`) |
| Docker | Only the dev container and the observability docs. (docs: `docs/operations/01_devcontainer.md:12`, `docs/operations/04_observability.md:29`) |

The only OS-level wrapper is a Linux systemd user scope:

- `apps/server/src/process/agentScope.ts` runs agents, terminals, and the server browser in `systemd-run --user --scope` units in the slice `app-t3code-agents.slice` (source: `agentScope.ts:24`, `:186-197`).
- It applies only on Linux (source: `agentScope.ts:104-105`).
- The properties are resource limits: `CPUWeight=10`, `IOWeight=10`, `TasksMax=25%`, `MemoryHigh`, `MemoryMax`, `TimeoutStopSec=10s`, `Delegate=yes`, `OOMPolicy` (source: `agentScope.ts:30`, `:44-49`, `:96`, `:199`, `:243-246`).
- A search in that file for `Protect*`, `PrivateNetwork`, `ReadOnlyPaths`, `ReadWritePaths`, `InaccessiblePaths`, `NoNewPriv`, `RestrictAddress`, `IPAddress`, and `SystemCallFilter` found nothing. The scope does not confine files or the network. (source: search)

Provider-native sandboxes that t3code turns on or off:

| Provider | Native sandbox setting that t3code sends | Source |
| --- | --- | --- |
| Codex | `sandboxPolicy` in each `turn/start`: `readOnly`, `workspaceWrite`, or `dangerFullAccess` | `apps/server/src/orchestration-v2/Adapters/CodexAdapterV2.ts:873-921`, `:950-1064` |
| Cursor SDK | `local.sandboxOptions.enabled` when t3code makes the agent | `packages/provider-cursor/src/server/adapter.ts:193-217`, `:346-376` |
| Claude | None. The query options have no `sandbox` field. | `apps/server/src/orchestration-v2/Adapters/ClaudeAdapterV2.ts:2740-2942` |
| Muse | `--disable-sandbox` in Full access | `packages/provider-muse/src/server/sdk.ts:137-158` |

## 2. Permission model

### The values

| Item | Values | Source |
| --- | --- | --- |
| `RuntimeMode` | `approval-required`, `auto-accept-edits`, `auto`, `full-access` (rank 0 to 3) | `packages/contracts/src/providerPolicy.ts:25-39` |
| `DEFAULT_RUNTIME_MODE` | `full-access` | `packages/contracts/src/providerPolicy.ts:32` |
| `ProviderInteractionMode` | `default`, `plan` (default `default`) | `packages/contracts/src/providerPolicy.ts:45-47` |

### Where the mode is stored

- **Thread.** Each thread stores `runtimeMode` and `interactionMode`. The runtime policy for a turn reads these two fields (source: `apps/server/src/orchestration-v2/RuntimePolicy.ts:131-203`).
- **Global default.** The setting `defaultRuntimeMode` decodes to `full-access` when it is absent (source: `packages/contracts/src/settings.ts:1524-1526`).
- **Project override.** `projectSettingsOverrides` can hold `defaultRuntimeMode` for a project (source: `packages/contracts/src/settings.ts:1244-1274`, `:1287`, `:1528-1530`; resolver `packages/shared/src/projectSettings.ts:60`).
- **Managed policy.** A policy file can set the default, lock it, and set a ceiling `limits.maxRuntimeMode` (docs: `docs/user/managed-policy.md:21-25`, `:58-59`, `:101`).
- **Scheduled task.** A task stores its own `runtimeMode` (source: `packages/contracts/src/scheduledTask.ts:265`).
- **Failure case.** If the settings file cannot be decoded, the server uses `approval-required` as the default (source: `apps/server/src/serverSettings.ts:646-660`).

### Resolution order

1. **New thread.** The client sends a mode with the thread. The value is the composer selection, or the project override, or the global default (source: `apps/web/src/hooks/useHandleNewThread.ts:204`, `apps/web/src/components/ChatView.tsx:1211-1216`, `packages/client-runtime/src/state/threadOutbox.ts:114`).
2. **Managed default.** With a ceiling, t3code clamps the effective default to the ceiling. The stored value does not change (source: `apps/server/src/policy/managedSettings.ts:211-244`). A policy with a default above its own ceiling is invalid (source: `managedSettings.ts:401-406`).
3. **Caller limit.** A caller that is not the person (an MCP client, a linked environment, a delegating agent) has a limit. t3code refuses a thread, a mode change, or a turn above that limit (source: `apps/server/src/orchestration-v2/DispatchModeLimit.ts:26-41`, `apps/server/src/orchestration-v2/Orchestrator.ts:6527-6551`).
4. **Managed ceiling.** The ceiling "applies to every caller, the user included". A thread create or a mode change above it is refused. A turn on a thread that is above it is refused. A change to a lower mode stays possible (source: `DispatchModeLimit.ts:43-58`, `:73-94`; `Orchestrator.ts:6553-6576`).
5. **Turn start.** The turn reads the mode from the thread. A mode that the provider does not offer becomes `approval-required` (source: `RuntimePolicy.ts:82-91`). A mode above the ceiling fails with `RuntimePolicyAboveCeilingError` (source: `RuntimePolicy.ts:36-53`, `:93-110`).
6. **Adapter.** The adapter translates the mode to native settings. The own configuration of the provider can make the result narrower. See the [Providers](./sandbox-and-permissions-t3code-model-providers.md) part.

t3code does not lower a stored mode to fit a ceiling. The docs say: "Threads above the cap cannot run until lowered." (docs: `docs/user/managed-policy.md:101`)

### A change during a thread

- The person selects a mode in the composer. The client sends the command `thread.runtime-mode.set` (source: `Orchestrator.ts:745`, `:6038-6039`, `:6136-6137`).
- "A turn keeps the modes it started with." The new mode applies to the next turn (source: `Orchestrator.ts:6503-6512`).
- For a provider where `supportsRuntimeModeSwitchInSession` is false, t3code detaches the live session (source: `Orchestrator.ts:5239-5244`). The next turn starts a new native session and resumes the conversation: transition `restart_and_resume` (source: `apps/server/src/orchestration-v2/ProviderSessionTransitionPolicy.ts:53-75`).
- t3code refuses the change if the live session has background agents or commands that the change would stop (source: `Orchestrator.ts:5283-5292`).
- An interaction mode change does not restart the session. It applies to the next turn (source: `ProviderSessionTransitionPolicy.ts:86-87`).

| `supportsRuntimeModeSwitchInSession` | Providers | Source |
| --- | --- | --- |
| true | Codex, Antigravity, OpenCode v2 | `CodexAdapterV2.ts:374`, `AntigravityAdapterV2.ts:79`, `packages/provider-opencode/src/server/v2/adapter.ts:144` |
| false | Claude, Cursor, generic ACP, Pi, Muse, OpenCode v1 | `ClaudeAdapterV2.ts:715`, `packages/provider-cursor/src/server/adapter.ts:93`, `packages/provider-acp/src/server/adapter.ts:1014` |

For Codex, the session stays because each `turn/start` carries the policy (source: `CodexAdapterV2.ts:8579-8580`). That the session stays for all three "true" providers is an **inference** from the capability flag.

### What `interactionMode: plan` adds

- `plan` ranks below `default` for all limits (source: `DispatchModeLimit.ts:31`).
- Claude: `permissionMode` becomes `plan`, and t3code always installs the permission callback (source: `ClaudeAdapterV2.ts:4027-4074`, `:4130`).
- Codex: `collaborationMode.mode` is the interaction mode (source: `CodexAdapterV2.ts:1055-1061`).
- Cursor: `mode: "plan"` in place of `"agent"` (source: `packages/provider-cursor/src/server/adapter.ts:359`).
- OpenCode v2: the `edit` permission becomes `deny` (source: `packages/provider-opencode/src/server/v2/adapter.ts:504-530`).
- For an agent in plan mode, project commands do not run, and Git push hooks need a prompt (source: `apps/server/src/workspace/TaskFolders.ts:306-321`). See the Restrictions part.
- Adapters must hide plan mode if the provider gives no proposed-plan card (docs: `docs/internals/03_providers.md:51`).

### Ceilings

| Ceiling | What it does | Source |
| --- | --- | --- |
| Managed policy `limits.maxRuntimeMode` | Caps all threads for all callers. Read once when the server starts. It also locks all provider launch fields and the full provider environment. | `Orchestrator.ts:1853-1861`; `apps/server/src/policy/managedProviders.ts:298-352`; docs `docs/user/managed-policy.md:101-103` |
| MCP client access | An outside agent has one of `read-only`, `approval-required`, `auto-accept-edits`, `auto`, `full-access`. `read-only` cannot call a write tool. The others cap the mode of work that the client starts. | `packages/contracts/src/auth.ts:270-276`; `apps/server/src/mcp/McpInvocationContext.ts:109-127`; `apps/server/src/mcp/McpToolAccess.ts:124-136` |
| `T3-Mode-Limit` header | Format `<runtimeMode>/<interactionMode>`. A linked environment sends the modes of the agent that it calls for. The receiver can only intersect it downward with the approved access. | `McpInvocationContext.ts:62-68`, `:109-127`; `apps/server/src/peer/PeerMcpClient.ts:255`; docs `docs/internals/05_remote.md:28-30` |
| `linkOrigin` | Work that a link below full access starts can change only threads from the same link. It cannot change projects, settings, scheduled tasks, or links. It skips setup scripts. "It is a routing rule for T3's tools; agents still run as this environment's user". | `apps/server/src/mcp/linkOrigin.ts:11-16`, `:46-63`; docs `docs/internals/05_remote.md:31-37` |
| Parent thread mode | A delegated subagent cannot have a broader mode than its parent. An inherited mode that the target provider does not offer steps down to the broadest offered mode. An explicit request for such a mode is refused. | `apps/server/src/mcp/delegatedTaskModes.ts:34-75` |
| Agent session mode | Only a full-access caller can select the own session mode of an ACP agent, because t3code cannot rank it. | `apps/server/src/mcp/delegatedTaskModes.ts:102-127` |
| Provider folder limits | A provider can report modes that it cannot run in a folder. The UI shows them disabled with the reason. | `packages/contracts/src/server.ts:179-204`; `apps/web/src/components/chat/runtimeModeConfig.ts:135-151` |

## 3. Mapping (short form)

The full tables and the code that sends the values are in the [Providers](./sandbox-and-permissions-t3code-model-providers.md) part.

| Runtime mode | Claude `permissionMode` | Codex `approvalPolicy` / `sandboxPolicy` | Cursor `autoReview` / sandbox |
| --- | --- | --- | --- |
| `approval-required` | `default` | `untrusted` / `readOnly` | true / on |
| `auto-accept-edits` | `acceptEdits` | `on-request` / `workspaceWrite` | false / on |
| `auto` | `auto` | `on-request` + reviewer `auto_review` / `workspaceWrite` | true / on |
| `full-access` | `bypassPermissions` | granular policy / `dangerFullAccess` | false / off |

## 8. Limits that t3code documents

All items are from `docs/user/permission-modes.md` unless a different file is given.

- "Providers enforce permissions differently, and some read-only actions proceed even in **Supervised**" (docs: `:26`).
- "Permission modes never stop an agent from asking clarifying questions." (docs: `:14`)
- Auto mode: providers with no equivalent (OpenCode is one) "fall back to asking". Antigravity depends on the account (docs: `:28`).
- Claude in Full access: "Claude's own settings can still require approval or block dangerous removals." (docs: `:29`)
- Codex in Full access: "managed network restrictions can still prompt" (docs: `:30`).
- Grok Build on Windows: Auto and Supervised run "without filesystem isolation" when Auto-review of the SDK is on. Auto-accept edits "cannot start on Windows" (docs: `docs/user/providers-grok.md:25`).
- fx has no Auto-accept edits. Muse has no Auto-accept edits. Kiro has only Supervised and Full access. Antigravity "may still send native approval prompts in **Full access**" (docs: `:32-35`).
- Git push hooks: a provider that cannot show the prompt pushes "without running hooks". A direct `git push` follows the rules of the provider (docs: `:21-22`).
- A managed policy does not restrict provider CLIs: "Restrict underlying CLIs with their own managed settings". Local administrators can change the policy or the binaries (docs: `docs/user/managed-policy.md:131-135`).
- Prompt injection that stays in the mode of the agent "is the provider's concern" (docs: `SECURITY.md:101-103`).
- `filesystem:read` "reads anything the server's OS user can read, including paths outside projects" (docs: `SECURITY.md:87-88`).
- The machine owner can weaken their own setup with launch arguments, an environment variable, or a binary path. That is not a finding (docs: `SECURITY.md:114-120`).
- The adapter rule: "Never emulate missing permission modes… do not fake a mode by auto-answering approvals in T3. Unoffered stored modes fall back to Supervised." (docs: `docs/internals/03_providers.md:47-50`)
- "A misleading permission guarantee in T3 is a T3 bug." (docs: `docs/internals/03_providers.md:39-40`)

## Facts that a design must account for

1. t3code confines nothing itself. Each guarantee is the guarantee of the provider.
2. Claude has no OS sandbox in this model. Its control is `permissionMode` plus the `canUseTool` callback.
3. The default mode is `full-access`.
4. The mode is a property of the thread. A turn keeps the mode that it started with.
5. A mode change restarts the native session for Claude and Cursor, and not for Codex.
6. A mode that a provider does not offer becomes `approval-required`. It is not emulated.
7. A ceiling refuses work. It does not lower a stored mode.
8. No approval has a timer. A run with no person present waits.
9. The person's own provider configuration applies in most cases, and it can ask or block in Full access.
10. Setup scripts and terminals run as the OS user with almost the full environment of the server.

## Questions that I could not answer from source

1. **Claude `settingSources` default: answered from the SDK docs, not from the SDK source.** t3code does not set `settingSources` in the query options. The SDK docs say that an omitted value loads the user, project, and local settings, as the CLI does (see the Providers part). The clone has no `node_modules`, so the installed SDK source is not read.
2. **Full content of the Cursor SDK patch.** The patch is 17,976,752 bytes of minified code. I searched for the `__t3*` markers and found no sandbox or approval change. I did not do a full token diff.
3. **Codex network access in `workspaceWrite`.** t3code sends no `networkAccess` field. The default is in Codex, not in t3code.
4. **Which OS mechanism the Cursor SDK sandbox uses.** It is in the SDK and its helper `cursorsandbox`, not in t3code.
5. **Antigravity mode values.** I read only that the adapter sets the ACP session mode from the runtime mode (`AntigravityAdapterV2.ts:350`). I did not read the value table.
6. **Plan mode control in the UI.** I did not find a doc line or a keybinding for the plan mode switch.
7. **A workflow step that waits for an approval.** I found the event `workflow.needs_input` (`apps/server/src/workflows/WorkflowStore.ts:1156`) and did not read how a run reports a pending approval of its agent thread.
