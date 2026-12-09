# t3code model, part: own restrictions, setup, terminal, UI (questions 5, 6, 7)

Main file: [sandbox-and-permissions-t3code-model.md](./sandbox-and-permissions-t3code-model.md). Date: 2026-12-09. t3code commit: `685b2416d7a9`.

Labels: **source** = read in source. **docs** = read in the t3code docs. **inference** = I concluded it. All paths are relative to the root of the t3code clone.

## 5. Restrictions that t3code adds itself

None of these restrictions confines a process. Each one is a check in t3code code before t3code does something for an agent or a client.

### 5.1 Git push hooks below Full access

- **Scope.** Only the built-in pull request tool of t3code. A direct `git push` or `gh pr create` in the shell follows the rules of the provider (docs: `docs/user/permission-modes.md:18`, `:22`).
- **Rule.** The tool decides with `projectCommandsForAgent`. Hooks run with no prompt only if the thread is in `full-access`, is not above the managed ceiling, is in interaction mode `default`, and is not from a fenced link (source: `apps/server/src/mcp/toolkits/pullRequests/handlers.ts:1252-1256`; `apps/server/src/workspace/TaskFolders.ts:306-321`).
- **Reason in a comment.** "The repository's push hooks are its owner's code. Below Full access the agent's own commands wait for a person, so these do too" (source: `handlers.ts:1252-1253`).
- **Mechanism.** `GitManager` reads the push hooks and their digest. If the digest is not the approved digest, it fails with `GitPushHooksUnapprovedError` before it pushes (source: `apps/server/src/git/GitManager.ts:1055-1079`).
- **Prompt.** The tool asks the person through `McpClientInput.askApproval` with key `push-hooks`. The request names the branch, the hook files, and the hook commands (source: `handlers.ts:1283-1289`; `packages/contracts/src/providerPolicy.ts:83-89`).
- **Answers.** Accepted: push with that digest. If a hook changed during the prompt, t3code asks again, up to a limit. Declined or not confirmed: no push. Prompt not available for this provider: push with hooks off (source: `handlers.ts:1258-1309`).
- **No "always allow".** The prompt comes each time. Plan mode prompts too (docs: `docs/user/permission-modes.md:20-21`).
- **UI.** `apps/web/src/components/chat/PushHooksApprovalDetails.tsx`; rows from `packages/client-runtime/src/state/threadRequests.ts:299-306`.

### 5.2 MCP tool access for each tool

- Each t3code MCP tool must have an access declaration. Only `McpToolAccess` can make a declaration, through a private constructor and a token. A lint rule `t3code/no-raw-mcp-registration` keeps raw registration in one file (source: `apps/server/src/mcp/McpToolAccess.ts:47-54`, `:94-122`).
- The declaration kinds are `reads`, `readsHistory`, `readsAsCaller`, `actsAsCaller`, `writes`, `writesOwnerWork`, `writesWithCapability`, `writesThreads`, `startsThreads`, `writesEnvironment` (source: `McpToolAccess.ts:152-360`).
- Each write kind first refuses a read-only client: "This tool changes the environment, and this MCP client was approved for read-only access." (source: `McpToolAccess.ts:124-146`)
- `writes` refuses a caller from a fenced link, unless the tool allows linked callers (source: `McpToolAccess.ts:179-200`).
- Thread tools check the modes of the target thread against the limits of the caller. A target above the limits is refused (source: `apps/server/src/mcp/threadAccess.ts:214-231`).
- `writesOwnerWork` (for example a workflow run) needs the broadest access and refuses a linked caller (source: `McpToolAccess.ts:204-220`).
- An agent cannot approve a permission request through MCP (source: `apps/server/src/mcp/toolkits/thread/tools.ts:148-151`).
- On the provider side, Claude pre-approves only the own MCP tools of t3code: "The user's servers are not pre-approved" (source: `apps/server/src/orchestration-v2/Adapters/ClaudeAdapterV2.ts:3056-3085`).
- The security document names the enforcement files: `apps/server/src/auth/McpOAuth.ts`, `apps/server/src/mcp/McpToolAccess.ts`, `apps/server/src/mcp/threadAccess.ts`, `apps/server/src/mcp/linkOrigin.ts`, `apps/server/src/policy` (docs: `SECURITY.md:138`).

### 5.3 Environment and credentials

The design rule is: "Strip ambient credentials the instance did not configure." (docs: `docs/internals/03_providers.md:12-13`)

What `packages/provider-core/src/server/instanceEnvironment.ts` does (source: `:42-71`):

- It starts from the full environment of the server process, less the AppImage runtime variables (`:46-47`).
- With no instance environment, it returns that environment unchanged (`:48-50`).
- It then sets each variable that the instance configures (`:55-69`).
- It deletes an inherited variable only in one case: the instance configures the same name as a secret reference with no value yet. Then the inherited value "must not stand in for it" (`:65-67`).
- **I found no general removal of credentials in this file.** An inherited variable such as `ANTHROPIC_API_KEY` or `GITHUB_TOKEN` passes to the provider if the instance does not configure that name (**inference** from `:42-71`).

Specific removals that I found by a search for `delete …env…` in the provider code:

| Where | What it removes | Source |
| --- | --- | --- |
| Claude process | The variables of a host Claude Code session (`CLAUDECODE`, `CLAUDE_CODE_SESSION_ID`, `CLAUDE_CODE_MESSAGING_TOKEN`, and more) and `ELECTRON_RUN_AS_NODE` | `apps/server/src/provider/Drivers/ClaudeHome.ts:52-85` |
| Managed Codex runtime (the ChatGPT-managed instance) | `ACCESS_TOKEN`, `OPENAI_API_KEY`, `OPENAI_BASE_URL`, `T3CODE_CODEX_LAUNCH_ARGS`. Comment: "Ambient CLI overrides cannot redirect a T3-owned token to a different provider." | `apps/server/src/provider/CodexManagedRuntime.ts:119-127` |
| Cursor SDK worker | `ELECTRON_RUN_AS_NODE` and the AppImage variables | `packages/provider-cursor/src/server/CursorAgentSdkWorker.ts:590-598` |
| Pi | The t3code MCP URL and bearer variables, before it sets its own | `packages/provider-pi/src/server/mcpInjection.ts:302-305` |
| Antigravity | Ambient `GEMINI_API_KEY` and Google variables "do not override the instance's configured method" | docs `docs/user/providers-antigravity.md:30` |
| Integrated terminal | `T3CODE_*`, `VITE_*`, `PORT`, `ELECTRON_*`, and terminal multiplexer variables | `apps/server/src/terminal/Manager.ts:142-153`, `:1917-1926` |

### 5.4 Attachments outside the workspace

- The rule: "Attachments stay outside the project workspace. Never copy uploads into the project tree to bypass a provider's sandbox or approval rules." (docs: `docs/internals/03_providers.md:73-74`)
- Attachments are in `<stateDir>/attachments` (source: `apps/server/src/config.ts:158`).
- A path check keeps each attachment path in that folder (source: `apps/server/src/attachmentPaths.ts:21-23`).
- For Claude, t3code adds the attachments folder to `additionalDirectories`, so the provider can read it by its own rules (source: `ClaudeAdapterV2.ts:2933-2938`).

### 5.5 Managed policy locks

- A policy can set a default (`"locked": false`) or enforce a value (`"locked": true`) "across Settings and project overrides" (docs: `docs/user/managed-policy.md:58-59`).
- `limits.maxRuntimeMode` caps all threads (docs: `docs/user/managed-policy.md:101`).
- With a ceiling, the person cannot change provider launch settings: `binaryPath`, `launchArgs`, config home, environment variables (docs: `docs/user/managed-policy.md:103`). In code, a ceiling locks all launch config fields and the whole `environment` of each driver. The comment says that the environment "can carry `CLAUDE_CONFIG_DIR`, `PATH`, or `NODE_OPTIONS`; a deny list would miss the next one" (source: `apps/server/src/policy/managedProviders.ts:297-352`).
- Other limits: `providers.allowedDrivers`, `webhookTasks`, `worktreeLayoutCommands`, `clients`, `connect` (docs: `docs/user/managed-policy.md:105-123`).
- The policy loads only when the server starts. The server refuses to start with an invalid policy (docs: `docs/user/managed-policy.md:10`, `:52`).
- Under a ceiling, Claude cannot change the mode through a `setMode` permission suggestion (source: `ClaudeAdapterV2.ts:5235`, `:5249-5251`).

### 5.6 Project commands for an agent or a link

- One function decides if code of the project can run for a request: `projectCommandsForLink` and `projectCommandsForAgent`. The results are `permitted`, `request-not-permitted`, and `agent-below-full-access` (source: `apps/server/src/workspace/TaskFolders.ts:283-321`).
- It applies to setup scripts, worktree layout commands, and Git push hooks (source: `apps/server/src/orchestration-v2/ThreadLaunchService.ts:361-387`; `apps/server/src/mcp/WorktreeMcpService.ts:184-192`; `handlers.ts:1254-1256`).
- A worktree layout command needs two things. A person must approve the exact text; t3code stores the SHA-256 of the text in the table `layout_command_approvals`, so "one changed character asks again". An agent can cause it to run only from a thread in Full access (source: `apps/server/src/workspace/LayoutCommandApprovals.ts:11-16`, `:35-59`; `TaskFolders.ts:462-480`; docs: `docs/internals/05_remote.md:38-40`).
- Only the client RPC of a person's session can write an approval; a lint rule `t3code/no-layout-command-approval-writes` enforces this (source: `LayoutCommandApprovals.ts:11-16`).

## 6. Worktree and project setup

### Setup script

- A project action with `runOnWorktreeCreate` runs when t3code makes a new worktree (docs: `docs/user/t3-json.md:73`). The settings order is project override, environment setting, `t3.json`, built-in default (docs: `docs/user/project-settings.md:11`).
- **It runs as the OS user, with no sandbox.** t3code types the command into a T3 terminal with the id `setup-<script.id>` (source: `apps/server/src/project/ProjectSetupScriptRunner.ts:524-540`; docs: `docs/user/t3-json.md:71`).
- The working directory is the worktree path (source: `ProjectSetupScriptRunner.ts:541`).
- The environment is the terminal environment (see below) plus `T3CODE_PROJECT_ROOT` and `T3CODE_WORKTREE_PATH`, with `COLORTERM` and `T3CODE_TERMINAL_SHELL` set to empty (source: `ProjectSetupScriptRunner.ts:542-551`; `packages/shared/src/projectScripts.ts:40-53`).
- t3code finds the end of the script with a random completion sentinel in the terminal output (source: `ProjectSetupScriptRunner.ts:143-154`, `:211-239`).

When the setup script does **not** run:

| Case | Result | Source |
| --- | --- | --- |
| The thread is from a link below full access | `skipped-for-link`. A thread whose origin cannot be read also runs nothing. | `ProjectSetupScriptRunner.ts:453-465` |
| An agent asked for the worktree from a thread below Full access, or in plan mode | Not run. The tool result says: "Project setup scripts do not run for a handoff from a thread below Full access." | `ThreadLaunchService.ts:361-387`; `WorktreeMcpService.ts:184-192`, `:472-475`; docs `docs/user/t3-json.md:73` |
| The asking thread cannot be read | Treated as below Full access | `ThreadLaunchService.ts:380-386`; `WorktreeMcpService.ts:190-191` |

### Worktree layout command

- It runs with `sh -c <text>` (or `cmd.exe /d /s /c` on Windows) in the project root (source: `TaskFolders.ts:543-548`).
- The environment is the full host environment, less inherited Git repository variables, plus `T3_PROJECT_ROOT`, `T3_WORKTREE_ROOT`, `T3_WORKTREE_PROJECT_PATH`, `T3_WORKTREE_BRANCH`, `T3_WORKTREE_BASE`, `T3_WORKTREE_REPOSITORIES` (source: `TaskFolders.ts:549-559`; docs: `docs/user/multi-repo-projects.md:53-62`).
- It has a 10-minute timeout and runs one at a time for a project (docs: `docs/user/multi-repo-projects.md:53`).
- No sandbox. It runs as the OS user (**inference** from the plain process run at `TaskFolders.ts:543-561`).

### Terminal

- "T3 Code includes integrated terminals running on the environment's host machine" (docs: `docs/user/terminal.md:3`).
- The terminal is a PTY with the shell of the person. `T3CODE_TERMINAL_SHELL` can select a different shell (docs: `docs/user/terminal.md:7`; source: `apps/server/src/terminal/Manager.ts:3402-3411`).
- The environment is the full environment of the server, less a small blocklist. A comment gives the reason: "Inherit the full environment minus createTerminalSpawnEnv's blocklist; allowlists silently drop user tooling variables." (source: `Manager.ts:2170-2171`)
- The blocklist is `T3CODE_*`, `VITE_*`, `PORT`, `ELECTRON_RENDERER_PORT`, `ELECTRON_RUN_AS_NODE`, `TMUX`, `TMUX_PANE`, `STY`, `WINDOW`, `ZELLIJ`, `ZELLIJ_SESSION_NAME`, `ZELLIJ_PANE_ID` (source: `Manager.ts:142-153`, `:1917-1926`).
- t3code adds `TERM_PROGRAM=t3code`, the thread id, and `COLORTERM` (source: `Manager.ts:1960-1980`).
- A terminal can use the environment of a provider instance (source: `Manager.ts:2174-2192`).
- The shell runs through the agent scope. On Linux that is the systemd resource scope. It is not an access limit (source: `Manager.ts:3392-3400`; main file, section 1).
- The runtime mode of a thread does not apply to its terminal. I found no mode check in the terminal manager (source: search in `Manager.ts`). A client needs the scope `terminal:operate`, and that scope "opens a PTY" as the OS user (docs: `SECURITY.md:18-20`).

## 7. What the person sees

### Where the mode shows and changes

| Place | What | Source |
| --- | --- | --- |
| Composer | A permissions control for the thread. It lists only the modes that the provider offers. | `apps/web/src/components/ComposerContextPermissions.tsx:28-46`; `apps/web/src/components/chat/ComposerControlsBar.tsx` |
| Model picker | A **Permissions** menu | docs `docs/user/permission-modes.md:3` |
| Keyboard | `mod+shift+a`, command `composer.mode`, name "Pick permissions" | `packages/shared/src/keybindings.ts:137`; docs `docs/user/keybindings.md:21` |
| Settings | **Settings → Threads → New threads → Permissions** (the default for new threads) | docs `docs/user/permission-modes.md:5` |
| Project settings | A project override of the default | `apps/web/src/components/settings/ProjectDefaultsSettings.tsx:368-402` |
| Mobile | Thread settings sheet, and a notice for a managed ceiling | `apps/mobile/src/features/threads/ThreadSettingsSheet.tsx:566`; `apps/mobile/src/features/threads/ManagedRuntimeModeNotice.tsx:25-34` |

### Labels

| Runtime mode | Label | Description in the UI |
| --- | --- | --- |
| `approval-required` | Supervised | "Ask before commands and file changes." |
| `auto-accept-edits` | Auto-accept edits | "Auto-approve edits, ask before other actions." |
| `auto` | Auto | "Supported providers approve routine actions; others still ask." |
| `full-access` | Full access | "Allow commands and edits without prompts." |

Source: `apps/web/src/components/chat/runtimeModeConfig.ts:20-45`.

- A mode above the managed ceiling is listed but disabled, with the text "<organization> limits threads to <mode>." (source: `runtimeModeConfig.ts:120-151`)
- A mode that the provider cannot run in the current folder is listed but disabled, with the reason (source: `runtimeModeConfig.ts:135-151`).
- If the stored mode is not offered, the UI shows the first offered mode (source: `runtimeModeConfig.ts:49-59`).

### Approval request

| Part | File |
| --- | --- |
| Buttons (Cancel, Decline, "Always allow this session", Approve; or the options from the provider) | `apps/web/src/components/chat/ComposerPendingApprovalActions.tsx:27-62` |
| Row in the timeline, with the "Why am I being asked this?" text | `apps/web/src/components/chat/TimelinePendingApprovalRow.tsx:119-130` |
| Approval of a child thread, shown in the parent | `apps/web/src/components/chat/ChildThreadApprovals.tsx:36-65` |
| Push hook details | `apps/web/src/components/chat/PushHooksApprovalDetails.tsx` |
| Request text | `apps/web/src/components/chat/ApprovalText.tsx` |
| Client state for pending requests | `packages/client-runtime/src/state/threadRequests.ts:299-330`, `:535-539` |
| Mobile | `apps/mobile/src/features/threads/PendingApprovalCard.tsx:37`; `apps/mobile-nitro/src/features/thread/RequestCards.tsx:163` |

- The thread status shows **Needs approval** in the window title for a screen reader (docs: `docs/user/activity-log.md:36`).
- Approvals are always shown in the activity log (docs: `docs/user/activity-log.md:22`).
- Push alerts fire when an agent needs approval (docs: `docs/user/mobile-notifications.md:3`).
