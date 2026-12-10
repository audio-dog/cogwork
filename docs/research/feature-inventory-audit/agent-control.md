# Audit: agent control (AQ, PL, MO, PS) at `61ee644f16f3`

Labels: **S** = read in source, **D** = read in docs. Paths use the index prefixes (`web/`, `srv/`, `con/`, `pkg/`, `user/`). I changed no file.

## Special item 1: capability table

Capability objects (S):
- Claude: `srv/orchestration-v2/Adapters/ClaudeAdapterV2.ts:710`
- Codex: `srv/orchestration-v2/Adapters/CodexAdapterV2.ts:369`
- Cursor SDK: `pkg/provider-cursor/src/server/adapter.ts:88`

**The old statement is still true.** The Cursor SDK driver declares no approval request, no structured question, no native fork, and steer with text only. Between the two commits one value changed: Claude now declares `activeSteeringDuringCompaction: true`.

| Capability | Claude | Codex | Cursor SDK |
|---|---|---|---|
| Approval: command, file read, file change | yes | yes | no |
| Approval: apply patch | no | yes | no |
| Approval from a subagent | no | yes | no |
| Structured question | yes | yes | no |
| Steer the active turn | yes; tools continue | yes | yes; interrupts tools; no attachments |
| Steer during compaction | yes | yes | not declared |
| Steer by interrupt and restart | no | yes | yes |
| Queue, interrupt, native resume | yes | yes | yes |
| Native fork (thread, from a turn) | yes | yes | no |
| Fork from a subagent thread | no | yes | no |
| Conversation rollback | yes | yes | yes |
| Read thread snapshot | no | yes | yes |
| Plan updates, todo list, proposed plan | yes | yes | yes |
| Plan text streams; tool output streams | no | yes | yes |
| Subagents | yes | yes | yes |
| Subagent thread ids; close or fork a subagent | no | yes | no |
| Wait for subagents | no | yes | yes |
| Background wait | yes | not declared | yes |
| MCP tools | yes | yes | yes |
| Dynamic tool callbacks | yes | yes | no |
| Model change in a session; provider change by handoff | yes | yes | yes |
| Permission mode change in a session | no | yes | no |
| System and developer context | yes | yes | no |
| Requests survive a restart | no | no | no |
| Native goals | not declared | not declared | not declared |

Not in the capability object (S):

| Item | Claude | Codex | Cursor SDK |
|---|---|---|---|
| Image input | yes (`ClaudeAdapterV2.ts:3834`) | yes (`CodexAdapterV2.ts:4399`) | yes (`adapter.ts:3017`) |
| Model list | `srv/provider/ClaudeModelCatalog.ts` | `srv/provider/CodexProvider.ts` | SDK `/v1/models`, `pkg/provider-cursor/src/server/CursorSdkCatalog.ts` |
| Reasoning levels | option `effort` | option `reasoningEffort` | SDK parameters `effort`, `thinking` (`sdkModel.ts`) |
| Compaction | `/compact`, auto threshold, idle | `/compact` | `/compact` |
| Slash commands | `/compact` and the commands that the CLI reports (`srv/provider/ClaudeProvider.ts:595`) | `/compact`, `/goal`, `/feedback` (`CodexProvider.ts:1084`) | `/compact` only (`status.ts:66`) |
| `showInteractionModeToggle` | true | true | true |
| `reportsContextWindow` | true | true | not declared |

## Special item 2: plan mode

- **No client control sets `plan` (S).**
  - The web slash commands are `model`, `side`, `btw`, `clear` (`web/composer-logic.ts:30`).
  - The type in `pkg/shared/src/composerTrigger.ts:5` with `plan` and `default` has no reader.
  - The only reader of `showInteractionModeToggle` is `apps/mobile/src/state/thread-outbox-model.ts`, and mobile sends `default` (`apps/mobile/src/state/use-thread-composer-state.ts:377`).
  - A comment in `web/components/chat/composerCommandKey.ts:33` names a "plan-mode toggle". The handler has none.
- **What sets `plan` (S, D).**
  - The agent tool `t3_thread_launch` has the parameter `interactionMode` (`srv/mcp/toolkits/project/tools.ts:155`). A delegated task cannot have more than its parent (`srv/mcp/delegatedTaskModes.ts`).
  - A workflow agent step has `interactionMode` (`user/workflows.md`).
  - The scheduled task form always writes `default` (`web/components/settings/ScheduledTasksSettings.tsx:214`).
- **A card with no plan mode (S).** Claude's `ExitPlanMode` tool call becomes a proposed plan in each mode (`ClaudeAdapterV2.ts:14321`). I could not verify how a person starts Claude's own plan mode from t3code.
- **What plan mode does (S).** Claude gets `permissionMode: "plan"` (`:4037`). Codex gets `collaborationMode` (`CodexAdapterV2.ts:1055`). Cursor SDK gets `mode: "plan"` (`adapter.ts:359`).
- **The card (S, `web/components/chat/ProposedPlanCard.tsx`).**
  - It shows a "Plan" badge, a title and the Markdown.
  - A plan of more than 900 characters or 20 lines shows a preview, with Expand plan and Collapse plan.
  - The "Plan actions" menu has Copy to clipboard, Download as markdown, and Save to workspace (a path dialog).
  - Cite comes from a text selection (`user/composer.md`), not from the card.
- **No implement action (S).** Each send from the web composer passes `default`, and the thread goes back to `default` (`web/components/chat/useComposerSend.ts:1560`, `web/components/ChatView.tsx:2513`). Thus the next message is the implementation request.

## Special item 3: sign-in

| Agent | In the app | Host login | API key |
|---|---|---|---|
| Claude | New. The server runs the vendor installer if the CLI is missing, then `claude auth login --<method>` (`srv/provider/VendorCliInstallation.ts`, `srv/provider/ClaudeAuth.ts`). Methods: Claude subscription, Anthropic Console, Single sign-on (not in the docs). Same computer: the browser completes it. Other device or Windows: the person pastes the code from claude.ai. | `claude auth login`, or "Use a terminal" | Instance environment variables (D) |
| Codex | New. Install, then `account/login/start` on a short `codex app-server` (`srv/provider/CodexCliAuth.ts`). Same computer: browser. Other device: device code. A second path is "Connect a ChatGPT account instead", with a runtime that t3code manages. | `codex login` | Method "API key", a secret field |
| Cursor SDK | Settings → Providers → Sign in. One method, browser (`pkg/provider-cursor/src/server/auth.ts`). No CLI and no install (`driver.ts:161`). Not one of the three first Welcome agents (`web/onboarding/welcomePage.logic.ts:48`). | none | `CURSOR_API_KEY` overrides and blocks browser sign-in |

What the product shows (S: `web/components/settings/providerStatus.ts`, `ProviderInstanceCard.tsx`, `web/components/chat/ProviderStatusBanner.tsx`):

| State | Settings card | Thread banner |
|---|---|---|
| Not installed | "Not found", "CLI not detected on PATH." | "X is not set up on <computer>" with "Set up X" |
| Not signed in | "Not authenticated · <method>" | "X is not signed in on <computer>" with "Set up X". With no in-app setup: "X is unauthenticated", "Sign in via the CLI to authenticate again.", Refresh |
| Out of date | "Update available" with Update now or a command to copy. Also "Limited support", "Unsupported version", "Known broken version" with "Install vX", and "Reinstall needed" | "X <version> is known to be broken" or "is unsupported" |

The Welcome row shows "Not set up" or Update. A dismissed banner stays away for the session.

## 1. New features

| ID | Feature | The person sees and does | Agents | Evidence | Origin | Out of scope |
|---|---|---|---|---|---|---|
| AQ-10 | Message declines an approval | A message sent while an approval waits declines the shown approvals and goes to the agent. Placeholder: "Send a message to decline and redirect the agent". | agents with approvals; Claude uses AQ-02 | S `web/components/chat/useComposerSend.ts:1312` | missed | — |
| AQ-11 | "Why am I being asked this?" | In Full access, an approval explains its cause: an ask rule of the agent, or a safety check of the agent. | Claude | S `pkg/client-runtime/src/state/threadRequests.ts:314` | missed | — |
| AQ-12 | Request with no live provider | The row says "Provider process is gone. Interrupt or restart the run to respond." After recovery, a question takes its answer as a message. | Claude, Codex | S `web/components/chat/TimelinePendingApprovalRow.tsx:116`; `srv/orchestration-v2/ProviderRuntimeRecoveryService.ts:673` | missed | — |
| PL-05 | Plan mode from an agent or a workflow | An agent starts a thread in plan mode, or a workflow step sets it. | agents with t3code MCP tools | S `srv/mcp/toolkits/project/tools.ts:155`; D `user/workflows.md` | missed | — |
| MO-12 | Model favourites | A star on a model, in the picker and in Settings → Providers → Models. The picker has a Favorites group. | all | S `web/components/chat/ModelListRow.tsx`; `con/settings.ts` (`favorites`) | missed | — |
| MO-13 | Fallback model | A setting: "Used for new threads when the default model's provider is out of usage." | all | S `web/components/settings/ProjectDefaultsSettings.tsx:276` | missed | — |
| MO-14 | Mode not available, with the cause | The picker shows a mode as unavailable and gives the cause: Claude settings turn auto mode off, or the managed policy limit. | Claude (settings); all (policy) | S `pkg/client-runtime/src/contractLabels.ts:117` | missed | — |
| MO-15 | Effort display style | An Appearance setting shows the effort as a label or as bars. | models with levels | S `con/settings.ts:377` | missed | — |
| MO-16 | "New" badge and older models | A new model has a badge. Older models are in a group that the person opens. | all | S `web/components/chat/ModelListRow.tsx:93`; `ModelPickerContent.tsx:1160` | missed | — |
| PS-13 | Add provider from the model picker | A "+" below the provider list opens the Add provider wizard. | all | S `web/components/chat/ComposerAddProviderDialog.tsx` | added | — |
| PS-14 | Version compatibility notice | See the "Out of date" row above. | all | S `web/components/settings/providerStatus.ts` | missed | — |

## 2. Changed rows

- **AQ-01.** The default buttons are Cancel, Decline, Always allow this session, Approve (S `ComposerPendingApprovalActions.tsx:27`).
- **AQ-04.** With focus in the answer box, Option or Alt plus a digit selects an option (S `ComposerPendingUserInputPanel.tsx`, added).
- **AQ-06.** Now read in source: Codex makes a question with `responseCapability: "message"` (`CodexAdapterV2.ts:5548`). The **[D]** label can go.
- **AQ-09.**
  - Added: a sign-in dialog, "Don't ask again", and a card when an agent adds a server (S `McpSignInDialog.tsx`, `McpSignInCard.tsx`, `McpSignInAction.tsx`).
  - With Labs → MCP gateway on, t3code holds the sign-in for each agent that gets the servers (D `user/tools.md`).
- **MO-05.** Muse Code now has Auto (D `user/permission-modes.md`).
- **PS-02.**
  - Claude Code, Codex and Antigravity are always first.
  - Set up has numbered steps: Install, Sign in, Paste the code.
  - Added: Set up all, Show command, Other ways to sign in, Cancel (D `user/welcome-page.md`; S `web/components/onboarding/WelcomeAgentSetup.tsx`).
- **PS-03.** See special item 3. The row is stale for Claude and Codex.
- **PS-04.** The banner has "Set up X". It opens the Welcome page with the setup started.
- **PS-09.** Antigravity prefers `agy` on `PATH`. Pi has a Fast option for some Anthropic models. fx adds a Google backend (D).
- **PS-11.** The ChatGPT account connection is now the second path. t3code cannot show its limits (D `user/providers-codex.md`).
- **TC-03** (composer part). Claude now takes a steer during compaction.

## 3. Rows that are wrong or that I could not confirm

- **PL-01.** `/plan` and `/default` are not offered in a client. No web or mobile control sets `plan`. CO-10 names the same two commands.
- **PL-03.** "Plan Ready" needs the mode `plan` (S `web/components/Sidebar.logic.ts:1348`). A person cannot set it, so the status shows only for PL-05 threads. I did not confirm this in a running app.
- **AQ-08.** Claude also shows an MCP elicitation as an approval, with the app name (S `ClaudeAdapterV2.ts:14464`). The notes file says "Codex only".
- **PS-03.** See section 2.
- **MO-10.** Cursor SDK does not declare `reportsContextWindow`, and the web has no reader of the flag. I could not confirm if the meter shows for Cursor SDK.

## 4. Open items that I resolved

- **Plan mode control.** None exists for a person (special item 2).
- **"Implement this plan" button.** None exists. The next message sets the mode `default`.
- **Capabilities at run time.** The three adapters return their constants (`ClaudeAdapterV2.ts:6811`, `CodexAdapterV2.ts:2295`, `adapter.ts:1123`).

## 5. Coverage

**Read:**
- The part file, the index, and the notes file.
- All area docs and their diffs.
- The three capability objects at both commits, and the contract schemas (`con/orchestrationV2.ts`, `con/server.ts`, `con/providerSetup.ts`, `con/providerPolicy.ts`).
- In full: `ClaudeAuth.ts`, `CodexCliAuth.ts`, `ProviderStatusBanner.tsx`, `ProposedPlanCard.tsx`, `providerStatus.ts`, `providerSignInRouting.ts`.
- The diffs of the approval, question, model picker and provider settings files.

**Read in part (searches and UI strings):**
- The three adapters, `WelcomeAgentSetup.tsx`, `CodexSetupSection.tsx`, `ChatView.tsx`, `useComposerSend.ts`, `con/settings.ts`, the model catalog files, and the Cursor `auth.ts`.

**Not read:**
- `CodexChatGptAuth.ts`, `TraitsPicker.tsx`, `apps/desktop/src`.
- The UI of `apps/mobile`, except searches for the interaction mode.
- The adapters of the other providers, except their capability lines.
- Git history: the vendored clone gave no result for `git log -S`.
- I did not run t3code.
