# t3code model, part: approval flow (question 4)

Main file: [sandbox-and-permissions-t3code-model.md](./sandbox-and-permissions-t3code-model.md). Date: 2026-12-09. t3code commit: `685b2416d7a9`.

Labels: **source** = read in source. **docs** = read in the t3code docs. **inference** = I concluded it. All paths are relative to the root of the t3code clone.

Short names in this part:

- `Claude.ts` = `apps/server/src/orchestration-v2/Adapters/ClaudeAdapterV2.ts`
- `Codex.ts` = `apps/server/src/orchestration-v2/Adapters/CodexAdapterV2.ts`
- `Orchestrator.ts` = `apps/server/src/orchestration-v2/Orchestrator.ts`
- `contracts` = `packages/contracts/src`

## The types

| Type | Values | Source |
| --- | --- | --- |
| `ProviderRequestKind` | `command`, `file-read`, `file-change`, `mcp-elicitation`, `permission` | `contracts/providerPolicy.ts:49-55` |
| Runtime request kind | The five kinds above, plus `dynamic_tool_call`, `user_input`, `auth_refresh` | `contracts/orchestrationV2.ts:1530-1533` |
| Runtime request status | `pending`, `resolved`, `expired`, `cancelled` | `contracts/orchestrationV2.ts:1534` |
| `responseCapability` | `live` (bound to one provider session), `message`, `not_resumable` (with a reason) | `contracts/orchestrationV2.ts:1535-1543` |
| `ProviderApprovalDecision` | `accept`, `acceptForSession`, `acceptAlways`, `decline`, `cancel` | `contracts/providerPolicy.ts:58-64` |
| `ProviderApprovalOption` | `decision`, `label`, optional `warning` | `contracts/providerPolicy.ts:72-76` |
| `ProviderApprovalFullAccessOverride` | `ask_rule`, `provider_check` | `contracts/providerPolicy.ts:67-69` |
| `ProviderApprovalPushHooks` | `branch`, `files`, `commands` | `contracts/providerPolicy.ts:83-89` |

## The flow

1. **The provider asks.** The native request arrives in the adapter. Examples: the Claude SDK calls `canUseTool`; Codex sends `item/commandExecution/requestApproval`, `item/fileChange/requestApproval`, or `item/permissions/requestApproval` (source: `Claude.ts:14153-14417`; `Codex.ts:6712-6793`, `:6795-6866`, `:6868`).
2. **The adapter classifies it.** It maps the native request to a `ProviderRequestKind` (source: `Claude.ts:4460-4462`; `Codex.ts:750-795`).
3. **The adapter can answer without the person.** See "Requests that do not reach the person".
4. **The adapter emits a request.** It emits a runtime request with status `pending` and a turn item of type `approval_request`. The item holds `requestKind`, `prompt`, `reason`, `fullAccessOverride`, `appName`, `pushHooks`, and `options` (source: `Claude.ts:14341-14391`; `contracts/orchestrationV2.ts:2196-2207`).
5. **The adapter waits.** It waits on a `Deferred`. For Claude, the wait races only with the abort signal of the SDK (source: `Claude.ts:14393-14404`, `:5293-5306`). For Codex, the wait is `Deferred.await` with no timer (source: `Codex.ts:6777`).
6. **The person answers.** The client sends the command `runtime-request.respond` with a `decision`, an optional `feedback`, or `answers` (source: `contracts/orchestrationV2.ts:4118-4127`; `packages/client-runtime/src/operations/commands.ts:1110`).
7. **The orchestrator checks the command.** The request must be `pending`. It must not be `not_resumable`. `feedback` is legal only with `decline` on a live approval that supports it. A caller with a mode limit is checked against the modes that the turn started with (source: `Orchestrator.ts:12584-12652`).
8. **The answer goes to the session.** `RuntimeRequestService.respond` needs a resolved request with a `live` capability on the same provider session. It calls `respondToRuntimeRequest` on the adapter (source: `apps/server/src/orchestration-v2/RuntimeRequestService.ts:78-124`).
9. **The adapter translates the decision** to the native answer.

## Options and decisions

- The default options in the web UI are Cancel, Decline, "Always allow this session", and Approve (source: `apps/web/src/components/chat/ComposerPendingApprovalActions.tsx:27-41`).
- An adapter can send its own option list. Then the client shows the labels from the server (source: `ComposerPendingApprovalActions.tsx:53-56`).
- The rule for adapters: "Pass native approval and question option IDs through unchanged, and ensure every request can be declined." (docs: `docs/internals/03_providers.md:49-50`)

| Decision | Claude | Codex |
| --- | --- | --- |
| `accept` | `allow` | `accept` |
| `acceptForSession` | `allow` plus `updatedPermissions` with `destination: "session"`. The rules come from the SDK suggestions, or from an `addRules` allow rule for the tool. | t3code keeps a set of approved kinds in memory for the native thread and the runtime mode. It then answers later requests of that kind itself. |
| `acceptAlways` | Not in the default options. The code maps each decision that is not `accept` or `acceptForSession` to `deny`. | Sent as `acceptForSession` |
| `decline` | `deny`, with the feedback text if given | Sent unchanged |
| `cancel` | `deny` with `interrupt: true` | Sent unchanged |

Sources: `Claude.ts:5228-5291`; `Codex.ts:2581-2622`, `:6786-6791`, `:6863`.

- A Codex comment gives the reason for the in-memory set: "Codex acceptForSession covers only the exact command or patch, not future commands" (source: `Codex.ts:2581-2622`).
- t3code clears the Codex set when the runtime mode changes (source: `Codex.ts:2600-2610`).
- Under a managed ceiling, t3code drops a `setMode` suggestion from the Claude session rules (source: `Claude.ts:5249-5251`).

### Where "always allow" is stored

| Provider | Where | Source |
| --- | --- | --- |
| Claude | In the Claude session (`destination: "session"`). t3code stores nothing. | `Claude.ts:5272-5291` |
| Codex | In t3code memory, for the native thread and the mode. Not on disk. | `Codex.ts:2581-2622` |
| Codex MCP elicitation | The options come from the persistence fields of the elicitation. Codex stores the result. | `apps/server/src/provider/CodexMcpElicitation.ts:60-74`, `:138-171`, `:195-215` |
| OpenCode v2 | Thread `grants` in the adapter | `packages/provider-opencode/src/server/v2/adapter.ts:615`, `:4253` |
| Muse | The native protocol has `acceptAlways` | `packages/provider-muse/src/server/protocol.ts:216-221` |
| Kiro | The native option `allow_always` "saves a consent rule for the workspace or wider" | `packages/provider-kiro/src/server/acpSupport.ts:96-115` |
| Generic ACP | Execute grants for the turn or the session, in t3code memory | `packages/provider-acp/src/server/clientPolicy.ts:353-369` |

I found **no** t3code store on disk for always-allow rules. The only approvals that t3code writes to its database are the worktree layout command approvals (see the Restrictions part).

## `fullAccessOverride`

- It says why an approval came to the person although the thread is in Full access (source: `contracts/providerPolicy.ts:67-70`).
- Only the Claude adapter sets it, and only when the mode is `bypassPermissions`. `ask_rule` = a rule of the person matched. `provider_check` = no rule matched, so it is a check of Claude itself (source: `Claude.ts:5194-5226`).
- With `provider_check`, the options are only Decline and Approve (source: `Claude.ts:5189-5192`).
- The UI shows an explanation under "Why am I being asked this?" (source: `packages/client-runtime/src/state/threadRequests.ts:314-330`).

## Requests that do not reach the person

| Case | What t3code does | Source |
| --- | --- | --- |
| Claude tool that needs no approval | `allow` | `Claude.ts:14311-14317`, `:4361-4366` |
| Claude `ExitPlanMode` | t3code captures the plan as a proposed plan and denies the tool | `Claude.ts:14279-14297` |
| Claude `AskUserQuestion` | It becomes a `user_input` request, not an approval | `Claude.ts:14209-14277` |
| Claude in bypass mode, dangerous `rm` check, no ask rule matched | Automatic deny with an explanation | `Claude.ts:14325-14339` |
| Codex in Full access, command request with no network context | Automatic `accept` | `Codex.ts:6721-6733` |
| Codex, kind already approved for the session | Automatic `acceptForSession` | `Codex.ts:6734-6736`, `:2581-2622` |
| Generic ACP | Answer by mode (see the Providers part) | `packages/provider-acp/src/server/clientPolicy.ts:190-303` |
| Cursor | The SDK has no interactive approval. No request exists. | `packages/provider-cursor/src/server/adapter.ts:136-144`, `:3722-3732` |

## Subagents

| Type | Where the request shows | Source |
| --- | --- | --- |
| Provider-native subagent | In the parent thread, with the name of the subagent | docs `docs/user/subagents.md:10`; docs `docs/user/permission-modes.md:14` |
| T3-delegated subagent (a child thread from `delegate_task`) | In the child thread, and also in the parent as "Approval needed from <child title>" with the same buttons | docs `docs/user/subagents.md:9`; source `apps/web/src/components/chat/ChildThreadApprovals.tsx:36-65` |

- The delegating agent sees `pendingApproval` (request id, kind, run id) in the task result (source: `apps/server/src/mcp/OrchestratorMcpService.ts:698-734`, `:2215-2218`).
- An agent **cannot** approve a permission request. The MCP tool `t3_pending_request` can answer questions only: "this cannot approve a permission request" (source: `apps/server/src/mcp/toolkits/thread/tools.ts:148-151`).
- For Claude, a reply that the person types during a pending approval declines it and sends the text as feedback to that agent or subagent (docs: `docs/user/permission-modes.md:29`).

## Timeout and restart

- **No timeout found.** I searched `apps/server/src/orchestration-v2` for a timer on runtime requests and approvals. The adapters wait on a `Deferred` with no timer (source: `Claude.ts:14393-14404`; search).
- The status `expired` is not a timer. A request becomes `expired` when its provider session ends for a reason other than a shutdown, or when the server starts again. It becomes `cancelled` on a manual shutdown or a server shutdown (source: `apps/server/src/orchestration-v2/ProviderSessionManager.ts:403-407`; `apps/server/src/orchestration-v2/ProviderRuntimeRecoveryService.ts:676-692`).
- After a restart, the capability becomes `not_resumable` with the reason "The server restarted before this runtime request was resolved." (source: `ProviderRuntimeRecoveryService.ts:683-690`)
- The UI then says "Provider process is gone. Interrupt or restart the child thread to respond." (source: `ChildThreadApprovals.tsx:48-52`)
- A pending approval blocks automatic settlement of a thread, and it wakes a snoozed thread (docs: `docs/user/thread-sidebar.md:74`, `:81`).

## Runs with no person present

| Run type | Mode | Source |
| --- | --- | --- |
| Scheduled task, new thread for each run | The `runtimeMode` stored on the task. The managed ceiling is checked when the task is saved. | `apps/server/src/scheduledTasks/ScheduledTaskService.ts:1251-1272`, `:1708-1716` |
| Scheduled task bound to a thread | The mode of that thread. The orchestrator checks it. | `ScheduledTaskService.ts:1708-1711` |
| Webhook-started run | A webhook is a schedule type of a scheduled task, so the same rule applies. | docs `docs/user/project-settings.md:61-63`; **inference** for "same rule" |
| Workflow agent step | `launch.runtimeMode`, or the project default `defaultRuntimeMode` | `apps/server/src/workflows/WorkflowAgentThreads.ts:245` |
| Workflow agent step in a linked environment | The limit is Full access; the only ceiling is the access of the link | `apps/server/src/workflows/WorkflowAgentLinks.ts:34-36` |
| Outside agent through MCP | The requested mode, or the project default, not above the access of the client and its `T3-Mode-Limit` | `apps/server/src/mcp/toolkits/project/handlers.ts:483`; `apps/server/src/mcp/McpInvocationContext.ts:109-127` |
| Delegated subagent | The mode of the parent, or a narrower requested mode | `apps/server/src/mcp/delegatedTaskModes.ts:39-75` |

What occurs when such a run asks for an approval:

- **I found no special handling.** A search in `apps/server/src/scheduledTasks`, `apps/server/src/workflows`, and `apps/server/src/triage` for approvals and runtime requests found no automatic answer and no automatic decline (source: search).
- Thus the request stays `pending` until a person answers in the thread, or until the session ends (**inference** from the flow above and the absence of a timer).
- t3code tells the person: push alerts, Live Activities, and widgets fire when an agent needs approval (docs: `docs/user/mobile-notifications.md:3`). MCP Events report approval events to an outside agent (docs: `docs/user/outside-agents.md:41`).
- Because the default mode is `full-access`, a scheduled task or a workflow step with the default settings does not ask in most cases (**inference** from `contracts/providerPolicy.ts:32` and the rows above).
- An outside agent needs Full access (or the policy maximum) to manage workflow runs or to use approval-skipping agent modes (docs: `docs/user/outside-agents.md:32`).
