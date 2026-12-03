# t3code feature inventory: approvals, plans, models, and provider setup

Part of the [t3code feature inventory](./t3code-feature-inventory.md). Date: 2026-12-03. Resolves
[#1515](https://github.com/audio-dog/cogwork/issues/1515).

The index gives the terms, the evidence labels (**[S]**, **[D]**, **[I]**), and the path prefixes.

The capability values for Claude, Codex, and Cursor SDK are **read in source**:
`srv/orchestration-v2/Adapters/ClaudeAdapterV2.ts`, `srv/orchestration-v2/Adapters/CodexAdapterV2.ts`,
`pkg/provider-cursor/src/server/adapter.ts`.

## Approvals and questions from the agent (9 features)

In Cogwork today no person is in the session. An `ask` rule compiles to `deny` before the Tool runs
(`packages/engine/GLOSSARY-sandbox.md`, **Ask-compiles-to-deny**). The Cogwork **Approval** is a
different thing: consent to one frozen action plan of a Workflow.

| ID | Feature | The person sees and does | Agents | t3code source | Cogwork today | Out of scope |
|---|---|---|---|---|---|---|
| AQ-01 | Approval request | The agent asks before a command or a file change. The person selects Approve, Always allow this session, or Decline. More options come from the provider. | Claude, Codex. Cursor SDK declares no approval request; its SDK sandbox enforces the mode | `user/permission-modes.md`; `web/components/chat/ComposerPendingApprovalActions.tsx` | none (`eng/tools/policy.ts`). Different: Approval of an action plan (`rend/components/attention-board-parked.tsx`) | — |
| AQ-02 | Decline with feedback | While an approval waits, a typed reply declines it and gives the text to the agent. | Claude | `user/permission-modes.md`; `srv/orchestration-v2/Adapters/ClaudeAdapterV2.ts` | Partial: reject, or hand back with a note (`packages/contracts/GLOSSARY-human-touchpoints.md`) | — |
| AQ-03 | Subagent approval in the parent | An approval request of a subagent shows in the parent thread with the name of the subagent. | Codex declares it. Claude does not | `user/permission-modes.md`; `web/components/chat/ChildThreadApprovals.tsx` | none | — |
| AQ-04 | Question from the agent | The agent asks a question with choices. The person selects one, types an answer, or dismisses the question. | Claude, Codex. Cursor SDK declares no structured question | `user/question-attachments.md`; `web/components/chat/ComposerPendingUserInputPanel.tsx` | Different: Choose an answer on a `handed-to-you` Park (`rend/components/attention-board-parked.tsx`) | — |
| AQ-05 | Files in an answer | The person attaches files or pastes an image with a typed answer. | as AQ-04 | `user/question-attachments.md`; `web/questionAttachments.ts` | none | — |
| AQ-06 | Question while the agent works | The agent asks and continues. The answer steers the turn or starts a new one. | Codex **[D]** | `user/providers-codex.md`; `web/pendingUserInput.ts` | none | — |
| AQ-07 | Git push hook prompt | Below Full access, a push that runs local Git hooks asks each time and names the hooks. | all that use the t3code pull request tool | `user/permission-modes.md`; `web/components/chat/PushHooksApprovalDetails.tsx` | none. The Engine owns push (`eng/worktree.ts`) | — |
| AQ-08 | App access approval | The agent asks to use an external app. The person allows once, for the session, or always. | Codex | `user/providers-codex.md`; `srv/provider/CodexMcpElicitation.ts` | none | — |
| AQ-09 | MCP sign-in notice | An MCP server needs OAuth. The thread shows Sign in. The person approves in the browser and pastes the redirect URL. | Claude, Codex | `user/tools.md`; `web/components/chat/McpSignInAction.tsx` | Partial: sign-in from Connections and `cogwork login` (`cli/mcp-oauth-login.ts`) | — |

## Plan mode and proposed plans (4 features)

The user docs have no page for plan mode. All of this section is **read in source**.

| ID | Feature | The person sees and does | Agents | t3code source | Cogwork today | Out of scope |
|---|---|---|---|---|---|---|
| PL-01 | Plan interaction mode **[S]** | A thread has an interaction mode: `default` or `plan`. `/plan` and `/default` are t3code slash commands. In plan mode the agent makes a plan and does not edit. I did not find the control that sets it (see the notes). | Shown only for a provider that makes plan cards (`internals/03_providers.md`). Claude, Codex, Cursor SDK declare `emitsProposedPlan` | `con/providerPolicy.ts` (`ProviderInteractionMode`); `pkg/shared/src/composerTrigger.ts` | none. Nearest: a `read-only` Permission profile | — |
| PL-02 | Proposed plan card **[S]** | The plan shows as a card. The person expands it, copies it, downloads it as Markdown, saves it to the workspace, or quotes from it. | as PL-01 | `web/components/chat/ProposedPlanCard.tsx` | none. Different: the frozen action plan that an Approval names | — |
| PL-03 | "Plan Ready" status **[S]** | The thread row shows that a plan waits for the person. | as PL-01 | `web/components/Sidebar.logic.ts` | Partial: `awaiting-approval` Park on the Attention tab (`rend/components/attention-board.tsx`) | — |
| PL-04 | Task list of the agent | The thread details show the todo list of the agent and how many items are done. | Claude (needs `CLAUDE_CODE_ENABLE_TODO_TOOLS=1`), Codex, Cursor SDK declare `emitsTodoList` | `user/providers-claude.md`; `web/components/chat/ThreadDetailsTasks.tsx` | none | — |

## Models, reasoning levels, runtime modes (11 features)

t3code names: **runtime mode** is the permission policy of a thread. **Interaction mode** is plan or
default. The Cogwork terms are **Permission profile**, **Model options**, and **Traits**.

| ID | Feature | The person sees and does | Agents | t3code source | Cogwork today | Out of scope |
|---|---|---|---|---|---|---|
| MO-01 | Model picker | A picker lists providers and models, with search and keyboard control. The person changes the model in the middle of a thread. | all | `user/keybindings.md`; `web/components/chat/ProviderModelPicker.tsx` | Partial: Provider picker for each Operation, not for each conversation (`rend/components/provider-picker.tsx`) | — |
| MO-02 | Change provider in a thread | The person selects a different provider. t3code gives the new session a part of the history. | all | `user/portable-handoffs.md`; `con/orchestrationV2.ts` (`provider.switch`) | Partial: a Harness switch starts a new Session and drops the conversation (`eng/session-choice.ts`) | — |
| MO-03 | Reasoning effort | A picker and two shortcuts set the effort level. | models that have levels | `user/keybindings.md`; `web/components/chat/ComposerModelEffort.tsx` | Traits menu (`rend/components/traits-menu.tsx`) | — |
| MO-04 | Speed and other model options | The Traits control sets the service tier and other options that the model has (for example Codex Cyber Access). | per model | `user/providers-codex.md`; `web/components/chat/TraitsPicker.tsx` | Traits menu, from Option descriptors (`rend/components/traits-menu.tsx`) | — |
| MO-05 | Permission mode for a thread | Four modes: Supervised, Auto-accept edits, Auto, Full access. `mod+shift+a` opens the picker. | Auto: Codex, Claude, Cursor SDK. Cursor SDK: no Auto-accept edits on Windows | `user/permission-modes.md`; `web/components/ComposerContextPermissions.tsx` | Partial: Permission profile `read-only` or `full`. It follows the actions of the Operation; a person does not select it (`rend/features/workflow-edits.ts`) | — |
| MO-06 | Default permission mode | A setting gives the mode for new threads. A project can override it. The default is Full access. | all | `user/permission-modes.md`; `web/components/settings/ProjectDefaultsSettings.tsx` | none (see MO-05) | — |
| MO-07 | Remembered defaults | A new thread uses the last provider, model, and options, unless the project sets a model. | all | `user/composer.md`; `web/modelSelection.ts` | Partial: Operation settings hold the model and its options | — |
| MO-08 | Custom models | The person adds a model id that the list does not have, or renames a built-in model. | all but Antigravity | `user/composer.md`; `web/components/settings/CustomModelEditor.tsx` | none. The Harness option catalog is managed data; no free-form model (`packages/contracts/GLOSSARY-harness-contract.md`) | — |
| MO-09 | Hide and order models **[S]** | The person hides models from the picker and changes their order. | all | `web/modelPickerVisibility.ts`; `web/modelOrdering.ts` | Partial: Models tab lists the catalog (`rend/routes/settings/providers.tsx`) | — |
| MO-10 | Context window meter | The thread details show how much of the context window is in use. | providers that report it | `user/composer.md`; `web/components/chat/ThreadDetailsUsage.tsx` | none | — |
| MO-11 | Text generation model | A second model writes thread titles, branch names, commit messages, and pull request text. It is a coding agent, or a "text generator" API (OpenAI, Anthropic, OpenRouter, OpenAI-compatible). | all but fx | `user/text-generation.md`; `web/components/settings/TextGeneratorsSettings.tsx` | none in the app. The engine has a provider runner (`eng/provider-runner.ts`) | model API (text generators only) |

## Provider and Harness setup, sign-in, and health (12 features)

| ID | Feature | The person sees and does | Agents | t3code source | Cogwork today | Out of scope |
|---|---|---|---|---|---|---|
| PS-01 | Providers settings | A page lists each provider with its status. The person enables, disables, and refreshes it. | all | `user/install.md`; `web/components/settings/ProviderSettingsPanel.tsx` | Providers settings with Harness state and enable (`rend/routes/settings/providers.tsx`) | — |
| PS-02 | Welcome page | First run finds installed agents, helps the person install and sign in, and starts when one agent is ready. | all | `user/welcome-page.md`; `web/components/onboarding/WelcomePage.tsx` | none | — |
| PS-03 | Install and sign in from the app | Codex: ChatGPT sign-in with a runtime that t3code manages. Claude Code: a setup terminal runs the vendor installer. Cursor SDK: browser sign-in or `CURSOR_API_KEY`. | as described | `user/providers-codex.md`; `web/components/settings/ProviderAuthenticationSection.tsx` | Partial: Harness sign-in shows a command to copy. Cogwork does not run it (`rend/routes/settings/providers.tsx`) | — |
| PS-04 | Provider status in the thread | A banner in the thread says when the provider is not ready. | all | `user/faq.md`; `web/components/chat/ProviderStatusBanner.tsx` | Harness alerts (`rend/components/harness-alerts.tsx`) | — |
| PS-05 | Many accounts for one provider | The person adds a second instance with its own login. | Codex (shadow home), Claude (`CLAUDE_CONFIG_DIR`), Cursor SDK (login for each instance) | `user/providers-claude.md`; `web/components/settings/AddProviderInstanceDialog.tsx` | none. One Harness, one host login | — |
| PS-06 | Instance settings | Each instance has a binary path, launch arguments, environment variables (some marked sensitive), and an accent colour. | all | `user/install.md`; `web/components/settings/ProviderSettingsForm.tsx` | Partial: Configuration tab shows the state, the version, and the sign-in command (`rend/routes/settings/providers.tsx`) | — |
| PS-07 | Update provider CLIs | Update now on one provider, or Update all. Running chats keep their version. | installs that t3code can prove it owns | `user/updating.md`; `web/components/ProviderUpdatesAction.tsx` | none | — |
| PS-08 | ACP Registry and local ACP command | The person adds a third-party agent from the ACP Registry, or a local command that speaks ACP. | ACP agents | `user/providers-acp.md`; `web/components/settings/AcpRegistrySearchStep.tsx` | none | — |
| PS-09 | Other built-in providers | OpenCode, Antigravity, Kiro, Pi, Muse Code, and fx each have a driver and a guide. | those providers | `user/install.md`; `pkg/provider-pi/src/server/adapter.ts` | none. Cogwork has three Harnesses: Claude Code, Codex, Cursor | — |
| PS-10 | Claude Code options | Auto-compact threshold, idle compaction, `--chrome` for Claude in Chrome, routing through OpenRouter. | Claude | `user/providers-claude.md`; `srv/provider/ClaudeProvider.ts` | none | — |
| PS-11 | Codex options | Image generation, `/feedback` to OpenAI, a control for ChatGPT plan sharing. | Codex | `user/providers-codex.md`; `web/components/chat/ChatGptSharingControl.tsx` | none | — |
| PS-12 | Cursor SDK options | MCP servers and plugins load from `~/.cursor`. The project `.cursor/mcp.json` loads only in Full access. Cloud agents are not supported. | Cursor SDK | `user/providers-grok.md`; `pkg/provider-cursor/src/server/adapter.ts` | Partial: Cursor Harness over ACP (`packages/cursor-acp`) | — |
