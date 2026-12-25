# The versions and the options of a Harness

This area is about a Harness after a person set it up. It has the version of each Harness CLI, the notice
of a newer or bad version, and the update. It has the compaction options of Claude, and the MCP servers and
the plugins that Cursor takes from the configuration of the person. It also has the button of the model
picker that adds a Harness account. The list of accounts, the sign-in and the other fields of an account are
in the area `harness-setup-accounts`.

The words are those of the glossaries. A **Harness account** is one sign-in of one Harness on this machine
(ADR 0069).

## Update a Harness CLI

The person installs the CLI of Claude and of Codex on the machine, and a new version comes often. This
feature brings the new version from the page Harnesses, with no terminal.

<!-- decisions:features PS-07 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **PS-07** (feature, In, chat only, proof: scenario) Update the Harness CLIs · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-agent-control.md)
  - In t3code: Update now on one provider, or Update all. Running chats keep their version.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/updating.md`
    - `.repos/t3code/apps/web/src/components/ProviderUpdatesAction.tsx`
    - `.repos/t3code/apps/web/src/components/ProviderUpdateLaunchNotification.logic.ts`
    - `.repos/t3code/apps/web/src/components/settings/ProviderInstanceCard.tsx`
    - `.repos/t3code/apps/web/src/components/settings/ProviderSettingsPanel.tsx`
    - `.repos/t3code/apps/web/src/components/settings/SettingsPanels.tsx`
    - `.repos/t3code/apps/server/src/provider/providerMaintenanceRunner.ts`
    - `.repos/t3code/packages/provider-core/src/server/maintenanceResolver.ts`
    - `.repos/t3code/apps/server/src/provider/Drivers/ClaudeMaintenance.ts`
    - `.repos/t3code/apps/server/src/provider/Drivers/CodexDriver.ts`
    - `.repos/t3code/apps/web/src/components/settings/providerStatus.ts`
  - Acceptance lines
    - In [harness-setup-options-2.md](harness-setup-options-2.md): PS-07.1, PS-07.2, PS-07.3, PS-07.4, PS-07.5, PS-07.6, PS-07.7, PS-07.8, PS-07.9, PS-07.10, PS-07.11, PS-07.12, PS-07.13, PS-07.14, PS-07.15, PS-07.16, PS-07.17, PS-07.18, PS-07.19, PS-07.20, PS-07.21, PS-07.22, PS-07.23, PS-07.24, PS-07.25, PS-07.26, PS-07.27, PS-07.28, PS-07.29, PS-07.30, PS-07.31, PS-07.32, PS-07.33, PS-07.34, PS-07.35, PS-07.36, PS-07.37, PS-07.38, PS-07.39, PS-07.40, PS-07.41, PS-07.42, PS-07.43, PS-07.44, PS-07.45, PS-07.46
  - Rows that bear on it
    - **PS-14** (feature, In, chat only, proof: scenario) Version notice (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-agent-control.md)
    - In [harness-setup-options-2.md](harness-setup-options-2.md): SP-HA-24, SP-HA-41, SP-HA-42, SP-HA-44, SP-HA-45, SP-HA-46, SP-HA-47, SP-HA-48
    - In [harness-setup-options-3.md](harness-setup-options-3.md): SP-HA-56, SP-HA-69, SP-HA-212, SP-HA-213, SP-HA-13, SP-HA-14, SP-HA-301, SP-Q409, SP-HA-214, SP-HA-215, SP-HA-216, SP-HA-221, SP-HA-224, SP-HA-225, SP-HA-226, SP-HA-228, SP-HA-294, SP-HA-314, AS-3602, AS-3603, AS-3604, AS-3419
    - In [harness-setup-accounts-4.md](harness-setup-accounts-4.md): SP-HA-286, SP-HA-3, SP-HA-5
    - In [harness-setup-accounts-6.md](harness-setup-accounts-6.md): SP-HA-36
    - In [harness-setup-accounts-12.md](harness-setup-accounts-12.md): SP-HA-227
    - In [harness-setup-accounts-3.md](harness-setup-accounts-3.md): HA-13
    - In [verification-proof-11.md](verification-proof-11.md): AS-2331
    - In [harness-setup-accounts-5.md](harness-setup-accounts-5.md): SP-Q414
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The notice of a version

A person sees which version of a CLI the machine has, and if that version is a problem.

<!-- decisions:features PS-14 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **PS-14** (feature, In, chat only, proof: scenario) Version notice (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-agent-control.md)
  - In t3code: See the "Out of date" row above.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/settings/providerStatus.ts`
    - `.repos/t3code/apps/web/src/components/settings/ProviderInstanceCard.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ProviderStatusBanner.tsx`
    - `.repos/t3code/apps/server/src/provider/providerCompatibility.ts`
    - `.repos/t3code/apps/server/src/provider/model-manifest.json`
    - `.repos/t3code/packages/provider-core/src/server/compatibility.ts`
    - `.repos/t3code/packages/provider-core/src/server/maintenanceResolver.ts`
  - Acceptance lines
    - In [harness-setup-options-3.md](harness-setup-options-3.md): PS-14.1, PS-14.2, PS-14.3, PS-14.4, PS-14.5, PS-14.6, PS-14.7
    - In [harness-setup-options-4.md](harness-setup-options-4.md): PS-14.8, PS-14.9, PS-14.10, PS-14.11, PS-14.12, PS-14.13, PS-14.14, PS-14.15, PS-14.16, PS-14.17, PS-14.18, PS-14.19, PS-14.20, PS-14.21, PS-14.22, PS-14.23, PS-14.24, PS-14.25, PS-14.26, PS-14.27
  - Rows that bear on it
    - **PS-07** (feature, In, chat only, proof: scenario) Update the Harness CLIs · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-agent-control.md)
    - In [harness-setup-options-4.md](harness-setup-options-4.md): SP-HA-23, SP-HA-43, SP-HA-55, SP-HA-222, SP-HA-223, AS-3605, MA-748
    - In [harness-setup-options-2.md](harness-setup-options-2.md): SP-HA-24, SP-HA-41, SP-HA-42, SP-HA-44
    - In [harness-setup-options-3.md](harness-setup-options-3.md): SP-HA-56, SP-HA-301, SP-HA-224, SP-HA-226, SP-HA-228, AS-3602
    - In [harness-setup-accounts-4.md](harness-setup-accounts-4.md): SP-HA-286
    - In [harness-setup-accounts-17.md](harness-setup-accounts-17.md): SP-HA-205
    - In [harness-setup-accounts-14.md](harness-setup-accounts-14.md): CA-12, MA-719, MA-720
    - In [harness-setup-accounts-9.md](harness-setup-accounts-9.md): AS-3601
    - In [harness-setup-accounts-5.md](harness-setup-accounts-5.md): SP-Q414
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The compaction options of Claude

A long conversation costs more tokens in each turn. These options set when Claude makes the context smaller.

<!-- decisions:features PS-10a -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **PS-10a** (feature, In, chat only, proof: scenario) Claude Code: auto-compact threshold, idle compaction · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-agent-control.md)
  - In t3code: Auto-compact threshold, idle compaction, `--chrome` for Claude in Chrome, routing through OpenRouter.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/providers-claude.md`
    - `.repos/t3code/packages/contracts/src/settings.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Adapters/ClaudeAdapterV2.ts`
    - `.repos/t3code/apps/web/src/components/settings/ProviderSettingsForm.tsx`
    - `.repos/t3code/apps/web/src/components/settings/SettingsPanels.tsx`
    - `.repos/t3code/packages/client-runtime/src/state/contextWindow.ts`
    - `.repos/t3code/packages/shared/src/claudeCompaction.ts`
    - `.repos/t3code/apps/web/src/components/ChatView.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ComposerPrimaryActions.tsx`
    - `.repos/t3code/apps/web/src/components/chat/useComposerSend.ts`
  - Acceptance lines
    - In [harness-setup-options-4.md](harness-setup-options-4.md): PS-10a.1, PS-10a.2, PS-10a.3, PS-10a.4, PS-10a.5, PS-10a.6, PS-10a.7, PS-10a.8, PS-10a.9, PS-10a.10, PS-10a.11, PS-10a.12, PS-10a.13, PS-10a.14, PS-10a.15, PS-10a.16, PS-10a.17, PS-10a.18, PS-10a.19, PS-10a.20, PS-10a.21, PS-10a.22, PS-10a.23
    - In [harness-setup-options-5.md](harness-setup-options-5.md): PS-10a.24, PS-10a.25, PS-10a.26, PS-10a.27, PS-10a.28, PS-10a.29, PS-10a.30, PS-10a.31, PS-10a.32, PS-10a.33, PS-10a.34, PS-10a.35, PS-10a.36, PS-10a.37, PS-10a.38, PS-10a.39, PS-10a.40, PS-10a.41, PS-10a.42, PS-10a.43, PS-10a.44, PS-10a.45, PS-10a.46, PS-10a.47
  - Rows that bear on it
    - In [harness-setup-accounts-21.md](harness-setup-accounts-21.md): SP-HA-199, SP-HA-121
    - In [harness-setup-options-5.md](harness-setup-options-5.md): SP-HA-209, SP-HA-210, SP-HA-211, SP-HA-126, SP-HA-127, SP-HA-128, SP-HA-129, SP-HA-293, SP-Q410, MA-418, SP-HA-229, LP-288, SL-14, AS-3606, AS-5904
    - In [harness-setup-accounts-17.md](harness-setup-accounts-17.md): SP-HA-311
    - In [harness-setup-options-3.md](harness-setup-options-3.md): SP-HA-214, SP-HA-215, SP-HA-216
    - In [harness-setup-accounts-4.md](harness-setup-accounts-4.md): SP-HA-3, SP-HA-5
    - In [harness-setup-accounts-20.md](harness-setup-accounts-20.md): SP-HA-57
    - In [git-branches-commit-8.md](git-branches-commit-8.md): PO-23
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The MCP servers and the plugins of Cursor

A person who already uses Cursor has MCP servers and plugins in its configuration. A thread on Cursor uses
them.

<!-- decisions:features PS-12 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **PS-12** (feature, In, chat only, proof: scenario) Cursor: MCP servers and plugins from `~/.cursor` · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-agent-control.md)
  - In t3code: MCP servers and plugins load from `~/.cursor`. The project `.cursor/mcp.json` loads only in Full access. Cloud agents are not supported.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/providers-grok.md`
    - `.repos/t3code/packages/provider-cursor/src/server/adapter.ts`
    - `.repos/t3code/packages/provider-cursor/src/server/workspaceMcpServers.ts`
    - `.repos/t3code/packages/provider-cursor/src/server/CursorAgentSdk.ts`
  - Acceptance lines
    - In [harness-setup-options-5.md](harness-setup-options-5.md): PS-12.1, PS-12.3, PS-12.4, PS-12.5
    - In [harness-setup-options-6.md](harness-setup-options-6.md): PS-12.6, PS-12.7, PS-12.8, PS-12.9, PS-12.10, PS-12.11, PS-12.12
  - Rows that bear on it
    - In [harness-setup-options-6.md](harness-setup-options-6.md): DA-09, SP-05, SK-09, PO-52, SP-TO-127
    - In [harness-setup-accounts-18.md](harness-setup-accounts-18.md): AM-14
    - In [composer-commands-drafts-3.md](composer-commands-drafts-3.md): CD-02
    - In [composer-commands-drafts-4.md](composer-commands-drafts-4.md): SK-10, AS-6505
    - In [harness-test-recordings-3.md](harness-test-recordings-3.md): CP-03, MA-1134
    - In [approvals-questions-2.md](approvals-questions-2.md): CU-04, LP-255
    - In [approvals-questions-4.md](approvals-questions-4.md): MA-1005, MA-1006
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Add an account from the model picker

A person can see in the model picker that an account is missing. This feature adds it from that place. The
button has no UI prototype, so its lines come from the UI of t3code (CD-04), with the words of HA-01.

<!-- decisions:features PS-13 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **PS-13** (feature, In, chat only, proof: scenario) "Add provider" from the model picker (N) · Reason: With PS-05 · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-agent-control.md)
  - In t3code: A "+" below the provider list opens the Add provider wizard.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/chat/ComposerAddProviderDialog.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ModelPickerSidebar.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ModelPickerContent.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ProviderModelPicker.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ChatComposer.tsx`
    - `.repos/t3code/apps/web/src/components/settings/AddProviderInstanceDialog.tsx`
  - Acceptance lines
    - In [harness-setup-options-6.md](harness-setup-options-6.md): PS-13.1, PS-13.2, PS-13.3, PS-13.4, PS-13.5, PS-13.6, PS-13.7, PS-13.8
  - Rows that bear on it
    - In [harness-setup-accounts-16.md](harness-setup-accounts-16.md): HA-01, SP-HA-183
    - In [harness-setup-accounts-17.md](harness-setup-accounts-17.md): SP-HA-12
    - In [harness-setup-accounts-4.md](harness-setup-accounts-4.md): SP-HA-271
    - In [harness-setup-options-6.md](harness-setup-options-6.md): LP-284, AS-3901
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Not in this spec

These features have a different answer than In.

<!-- decisions:out-of-scope PS-08, PS-09, PS-10b, PS-11, PS-15 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **PS-08** (feature, Later, chat only, proof: none, the answer is Later) ACP Registry; local ACP command · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-agent-control.md)
  - In t3code: The person adds a third-party agent from the ACP Registry, or a local command that speaks ACP.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/providers-acp.md`
    - `.repos/t3code/apps/web/src/components/settings/AcpRegistrySearchStep.tsx`
  - Rows that bear on it
    - In [approvals-questions-3.md](approvals-questions-3.md): CU-02
    - In [process-rules-2.md](process-rules-2.md): CS-02
    - In [harness-setup-options-6.md](harness-setup-options-6.md): FS-R4
- **PS-09** (feature, Later, chat only, proof: none, the answer is Later) Other providers · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-agent-control.md)
  - In t3code: OpenCode, Antigravity, Kiro, Pi, Muse Code, and fx each have a driver and a guide. Changed: Antigravity prefers `agy` on `PATH`. Pi has a Fast option for some Anthropic models. fx adds a Google backend (D).
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/install.md`
    - `.repos/t3code/packages/provider-pi/src/server/adapter.ts`
  - Rows that bear on it
    - In [process-rules-3.md](process-rules-3.md): DL-01
    - In [harness-setup-options-6.md](harness-setup-options-6.md): FS-R4
- **PS-10b** (feature, Later, chat only, proof: none, the answer is Later) Claude Code: `--chrome`, OpenRouter · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-agent-control.md)
  - In t3code: Auto-compact threshold, idle compaction, `--chrome` for Claude in Chrome, routing through OpenRouter.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/providers-claude.md`
    - `.repos/t3code/apps/server/src/provider/ClaudeProvider.ts`
  - Rows that bear on it
    - In [harness-setup-accounts-21.md](harness-setup-accounts-21.md): HA-A1
    - In [process-rules-3.md](process-rules-3.md): DL-17
    - In [harness-setup-accounts-22.md](harness-setup-accounts-22.md): SP-HA-292
- **PS-11** (feature, Later, chat only, proof: none, the answer is Later) Codex options · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-agent-control.md)
  - In t3code: Image generation, `/feedback` to OpenAI, a control for ChatGPT plan sharing. Changed: The ChatGPT account connection is now the second path. t3code cannot show its limits (D `user/providers-codex.md`).
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/providers-codex.md`
    - `.repos/t3code/apps/web/src/components/chat/ChatGptSharingControl.tsx`
  - Rows that bear on it
    - In [approvals-questions-5.md](approvals-questions-5.md): CX-03
- **PS-15** (feature, Later, chat only, proof: none, the answer is Later) Controls of the other providers (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-agent-control.md)
  - Rows that bear on it
    - In [process-rules-3.md](process-rules-3.md): DL-01
    - In [harness-setup-options-6.md](harness-setup-options-6.md): FS-R4
<!-- prettier-ignore-end -->
<!-- decisions:end -->
