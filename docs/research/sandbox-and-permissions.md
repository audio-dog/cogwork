# Sandbox and permissions: Cogwork today, why it breaks, and the t3code model

**Answer.** Cogwork restricts an agent with 24 layers in code and 4 that are only an instruction, and
most layers apply to only some Harnesses. The layer that breaks tools is a native Harness sandbox
that Cogwork forces on and did not write: 11 of the 19 failures from 2026-11-19 name it. Each fix
adds a rule, an exception, or a layer, and the Run that writes the fix cannot run the sandbox that it
changes. t3code has no sandbox of its own: it gives each thread one runtime mode (the default is Full
access), translates that mode to the native settings of each provider, and sends each approval
request to the person. This note gives facts for a later grill. It makes no decision.

Date: 2026-12-09. Cogwork: `origin/main` at `18e512be7`. t3code: `685b2416d7a9`. Part of map
[Wayfinder map: chat-first Cogwork and agent-driven Workflows](https://github.com/audio-dog/cogwork/issues/1510).

## Parts

| Part | Content |
| --- | --- |
| [Cogwork today](./sandbox-and-permissions-cogwork-today.md) | Each layer, who enforces it for each Harness, the count of moving parts, where layers disagree. Four more files hold the inventory, the path of one Run, the native Harness settings, and the Worktree setup sandbox. |
| [Break history](./sandbox-and-permissions-break-history.md) | 60 timeline rows, eight chains, the classes of root cause, churn, who wrote the policy, and the open issues. Five more files. |
| [The t3code model](./sandbox-and-permissions-t3code-model.md) | The runtime mode, the mapping for each provider, the approval flow, the restrictions that t3code adds, setup scripts, the UI. Three more files. |

## Labels and method

Three research agents wrote the parts on 2026-12-09, one for each part. The session that started them
then read the cited source for each row of the comparison below. A row with the label **checked** has
that second read. A claim in a part that is not in this file has only the first read.

| Label | Meaning |
| --- | --- |
| **checked** | Read in source at the `path:line`, a second time, by the session that wrote this file. |
| **ran** | A command gave the fact. |
| **read in docs** | A document states the fact. The source is not read. |
| **part** | Only the part states it. See the part for its label. |

## Cogwork today and t3code, side by side

Cogwork paths are relative to the Cogwork root. t3code paths are relative to the t3code root. `Claude.ts`
is `apps/server/src/orchestration-v2/Adapters/ClaudeAdapterV2.ts` and `Codex.ts` is `CodexAdapterV2.ts`
in the same folder.

| Subject | Cogwork today | t3code |
| --- | --- | --- |
| An OS sandbox that the product wrote | One: a Seatbelt profile for Worktree setup, macOS only. **checked** `apps/cli/src/platform-setup-sandbox.ts:66-82` | None. "It is not a sandbox: it intentionally runs agents and terminals with that user's privileges." **checked** `SECURITY.md:16-17`; **ran** a search for Seatbelt, Landlock and bubblewrap: only Codex transcript fixtures match |
| The native sandbox of Claude Code | Forced on: `enabled: true`, `failIfUnavailable: true`, `allowUnsandboxedCommands: false`. Cogwork adds a domain list and one Mach service, and no file or socket rule. **checked** `packages/claude-code/src/harness-native-arguments.ts:40-62` | Not set. The query options have no `sandbox` field. **ran** `rg` on `Claude.ts` |
| The person's own Claude Code settings | Excluded: `settingSources: []`. **checked** `packages/claude-code/src/harness.ts:378` | They apply. t3code passes no `settingSources`, and the SDK then loads user, project and local settings. **ran** `rg` on `Claude.ts`; **read in docs** (Claude Agent SDK, section SettingSource) |
| Claude Code permission mode | `acceptEdits` for `read-only` and `bypassPermissions` for `full`, with tools removed (`Bash` for `read-only`, `Write` for both). **checked** `packages/claude-code/src/harness-host.test.ts:214-219` | `default`, `acceptEdits`, `auto`, or `bypassPermissions`, from the runtime mode, plus a `canUseTool` callback in each mode. **checked** `Claude.ts:4027-4074`, `:1695-1696` |
| Codex | Cogwork sets `approvalPolicy: "never"` and turns the network on only with a GitHub grant. **checked** `packages/codex-cli/src/harness.ts:374-378`. The TanStack AI Codex adapter maps `fileWrite: "deny"` to the sandbox mode `read-only`; if not, the Codex default applies. **checked** `@tanstack/ai-codex/src/adapters/policy-map.ts:33-41` (1.0.0). The part says that the default is `workspace-write`. | Each turn carries `approvalPolicy` and `sandboxPolicy` from the runtime mode. Full access is `dangerFullAccess`. **checked** `Codex.ts:873-921` |
| Cursor | Cursor ACP, `full` only, `bypassPermissions`, no sandbox. **checked** `packages/cursor-acp/src/harness.ts:380-389`, `:432-433` | `@cursor/sdk`. The SDK sandbox is on in each mode but Full access. No interactive approval. **checked** `packages/provider-cursor/src/server/adapter.ts:193-217`; **part** for approvals |
| What the person selects | A Permission profile (`read-only` or `full`) on the Operation of a Workflow. **checked** `packages/engine/src/tools/policy.ts:41-51` | A runtime mode for each thread: Supervised, Auto-accept edits, Auto, Full access. The default is Full access. A project can override the default. **checked** `packages/contracts/src/providerPolicy.ts:25-32`; **read in docs** `docs/user/permission-modes.md:3-12` |
| A mode that a Harness does not have | Cursor declares only `full`; a `read-only` Operation refuses Cursor. **part** | The mode becomes Supervised. t3code does not emulate a mode. **checked** `apps/server/src/orchestration-v2/RuntimePolicy.ts:82-91`; **read in docs** `docs/internals/03_providers.md:47-50` |
| An approval during a Run | None. An `ask` becomes a deny. **checked** `packages/engine/src/tools/policy.ts:109-110` | The request goes to the person in the thread. No timer. **part** |
| A Run with no person | Each Workflow Run. | A scheduled task stores its own runtime mode. **checked** `apps/server/src/scheduledTasks/ScheduledTaskService.ts:1261`, `packages/contracts/src/scheduledTask.ts:265`. A request waits (**part**, inference). |
| Command deny rules | 13 Hard-deny globs, 8 coding globs, more for stacked Operations. Only the provider runner and Claude Code enforce them. **part** | None found. **ran** a search for a deny list in the server, provider and contract source |
| `git push` | An invalid push URL, deny globs, and an instruction. **part** | The rules of the provider. One addition: a prompt for push hooks below Full access, only in the built-in pull request tool. **read in docs** `docs/user/permission-modes.md:16-22` |
| The environment of the agent | An allow list of 15 names for an external Harness. **part** | The environment of the server. One case removes a variable: the instance sets the same name as a secret that did not resolve. **part** |
| Worktree setup | In the Seatbelt profile, with the full daemon environment. **checked** as above | A setup script runs as the OS user in a terminal. It does not run for an agent below Full access, or for a fenced link. **checked** `apps/server/src/workspace/TaskFolders.ts:300-321`, `apps/server/src/project/ProjectSetupScriptRunner.ts:464-465` |
| TanStack AI `withSandbox` | In use. `localProcessSandbox` gives no isolation: "It provides NO isolation, NO network policy". **checked** `@tanstack/ai-sandbox-local-process/src/handle.ts:2-6` | Not applicable |

## Why it keeps breaking, in short

The [break history](./sandbox-and-permissions-break-history.md) has the evidence. **ran** marks what
this file ran again.

1. **The sandbox that breaks tools is not Cogwork's.** Claude Code is in each of the 11 failure rows that name a native sandbox. Cogwork turns that sandbox on, forbids the escape (`allowUnsandboxedCommands: false`), and excludes the person's settings, so no person and no agent can add a grant during a Run (the last clause is an inference).
2. **Each real tool needs something that no rule lists** until a Run fails: the pnpm store lock, the prek log, `gh` TLS through `trustd`, a local socket, the process list.
3. **A fix adds, and a review of the fix finds the next gap.** The Worktree setup chain has 11 steps in four days. `apps/cli/src/platform-setup-sandbox.ts` has five commits from 2026-12-05 to 2026-12-07 (**ran** `git log --follow`).
4. **A Run cannot test the sandbox that it changes** (inference in the part). Each CI job runs on `ubuntu-latest` (**ran** `rg runs-on .github/workflows`), and a nested Seatbelt start exits 71.
5. **The block is in many pull requests.** GitHub search finds `listen EPERM` in 94 of 321 pull requests from 2026-11-19 (**ran**; the search is approximate).
6. **The record has no harmful command that a restriction stopped** in 947 Runs ([earlier note](https://github.com/audio-dog/cogwork/blob/research/runs-stopped-by-restrictions/docs/research/runs-stopped-by-cogwork-restrictions.md)).

## What t3code does not have

A copy of the t3code model has none of these, because t3code has none of them (each row above gives
the source): a sandbox that the product wrote, a forced native sandbox for Claude Code, a command
deny list, an environment allow list, a network domain list, a blocked push URL, a sandbox for setup
scripts, and a rule that turns an `ask` into a deny.

## Not known

| Question | Why it is open |
| --- | --- |
| What the native sandbox of Claude Code allows by default for file write, file read, Unix sockets and local ports | Cogwork renders no rule for these, and the Claude Code source is not in `.repos`. This includes the source of the read deny on `.env` files and of the hidden process list. |
| Whether the local socket block is still there | [Full Runs open local sockets in a private folder and bind localhost](https://github.com/audio-dog/cogwork/issues/1223) closed on 2026-12-07 with no linked change (**ran** the issue timeline). The source has no socket grant (**ran** `rg`). |
| The full content of the t3code patch to `@cursor/sdk` | 18 MB of minified code. A marker search found no sandbox or approval change. |
| The Codex default for network access in `workspaceWrite` | t3code sends no `networkAccess` field. The default is in Codex. |
| How a t3code workflow step reports an approval that waits | Not read. |
| The installed Claude Agent SDK default for `settingSources` | Read in the SDK docs, not in the SDK source. |
