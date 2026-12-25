# Models picker permissions: the next sections of the area (part 15)

This file continues [models-picker-permissions.md](models-picker-permissions.md). It holds the next
sections of that file.

## Permission mode for a thread

The Permission mode is how much an agent does before it asks the person.

<!-- decisions:features MO-05 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **MO-05** (feature, In, chat only, proof: scenario) Permission mode for a thread · Reason: #1689 decides how the four modes work · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-agent-control.md) [2](https://github.com/audio-dog/cogwork/issues/1689#issuecomment-7599474574)
  - In t3code: Four modes: Supervised, Auto-accept edits, Auto, Full access. `mod+shift+a` opens the picker. Changed: Muse Code now has Auto (D `user/permission-modes.md`).
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/permission-modes.md`
    - `.repos/t3code/apps/web/src/components/ComposerContextPermissions.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ComposerFooterControls.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ComposerModelEffort.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ComposerControlsBar.tsx`
    - `.repos/t3code/apps/web/src/components/chat/composerControlsOwnership.ts`
    - `.repos/t3code/apps/web/src/components/chat/runtimeModeConfig.ts`
    - `.repos/t3code/packages/client-runtime/src/contractLabels.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Orchestrator.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Adapters/ClaudeAdapterV2.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Adapters/CodexAdapterV2.ts`
    - `.repos/t3code/packages/provider-cursor/src/server/adapter.ts`
  - Acceptance lines
    - In [models-picker-permissions-9.md](models-picker-permissions-9.md): MO-05.33, MO-05.34, MO-05.35, MO-05.36, MO-05.37, MO-05.38, MO-05.39, MO-05.1, MO-05.2, MO-05.3, MO-05.4, MO-05.5, MO-05.6, MO-05.7, MO-05.8, MO-05.9, MO-05.10, MO-05.11, MO-05.12, MO-05.13, MO-05.14, MO-05.15, MO-05.16, MO-05.17, MO-05.18, MO-05.19, MO-05.20, MO-05.21, MO-05.22, MO-05.23, MO-05.24
    - In [models-picker-permissions-10.md](models-picker-permissions-10.md): MO-05.25, MO-05.26, MO-05.27, MO-05.28, MO-05.29, MO-05.30, MO-05.31, MO-05.32
  - Rows that bear on it
    - In [models-picker-permissions-10.md](models-picker-permissions-10.md): SP-02, SP-03, SP-04, SP-14, SP-A1, SP-A4, WM-54, HT-603, HI-50, SP-01, SP-06, MA-901, MA-307, MA-309, RD-1623, SP-Q205, SK-18, BG-21, AS-3910
    - In [models-list-meter-6.md](models-list-meter-6.md): SP-15, SP-16, LP-285, LP-126, MA-Q13, HI-51, SP-TH-83, AS-4003, AS-4005
    - In [mcp-project-skills-5.md](mcp-project-skills-5.md): AM-03, PO-22
    - In [approvals-questions-3.md](approvals-questions-3.md): SP-A5, HT-410
    - In [mcp-project-skills-3.md](mcp-project-skills-3.md): AM-12
    - In [composer-commands-drafts-2.md](composer-commands-drafts-2.md): PO-04, HI-01
    - In [models-picker-permissions-3.md](models-picker-permissions-3.md): SP-MP-50
    - In [approvals-questions-10.md](approvals-questions-10.md): LP-280
    - In [composer-send-2.md](composer-send-2.md): LP-279, KB-41
    - In [models-list-meter-7.md](models-list-meter-7.md): AS-3907
    - In [git-guards-4.md](git-guards-4.md): CM-02
    - In [harness-test-cases-2.md](harness-test-cases-2.md): HC-7, HC-14
    - In [mcp-project-skills-7.md](mcp-project-skills-7.md): HT-813, HT-814
    - In [approvals-questions-5.md](approvals-questions-5.md): HT-815, CX-03, MA-1007, MA-1206, MA-129, MA-Q15, AM-04, EN-17, EN-18, EN-19
    - In [git-branches-commit-8.md](git-branches-commit-8.md): PO-23
    - In [approvals-questions-4.md](approvals-questions-4.md): MA-1005, MA-1006
    - In [composer-commands-drafts-3.md](composer-commands-drafts-3.md): CD-02
    - In [harness-setup-options-6.md](harness-setup-options-6.md): SP-05
    - In [approvals-questions-12.md](approvals-questions-12.md): SP-18
    - In [mcp-project-skills-9.md](mcp-project-skills-9.md): SP-A7
    - In [mcp-project-skills-8.md](mcp-project-skills-8.md): SP-A8
    - In [issues.md](issues.md): WI-06
    - In [harness-test-recordings-2.md](harness-test-recordings-2.md): MA-705
    - In [process-rules-3.md](process-rules-3.md): DL-02, DL-03
    - In [harness-setup-accounts-7.md](harness-setup-accounts-7.md): RD-403, RD-310
    - In [models-picker-permissions-6.md](models-picker-permissions-6.md): RD-506
    - In [harness-test-recordings-3.md](harness-test-recordings-3.md): CP-03
    - In [approvals-questions-2.md](approvals-questions-2.md): CU-04
    - In [harness-test-cases-4.md](harness-test-cases-4.md): AS-7701
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Default Permission mode

The default saves the person the same choice in each new thread.

<!-- decisions:features MO-06 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **MO-06** (feature, In, chat only, proof: scenario) Default permission mode (S) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-agent-control.md)
  - In t3code: A setting gives the mode for new threads. A project can override it. The default is Full access.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/permission-modes.md`
    - `.repos/t3code/apps/web/src/components/settings/ProjectDefaultsSettings.tsx`
    - `.repos/t3code/apps/web/src/components/chat/runtimeModeConfig.ts`
    - `.repos/t3code/apps/web/src/hooks/useHandleNewThread.ts`
    - `.repos/t3code/apps/web/src/components/ChatView.tsx`
    - `.repos/t3code/packages/shared/src/projectSettings.ts`
  - Acceptance lines
    - In [models-picker-permissions-10.md](models-picker-permissions-10.md): MO-06.24, MO-06.25, MO-06.26, MO-06.1, MO-06.2, MO-06.3, MO-06.4, MO-06.5, MO-06.6, MO-06.7, MO-06.8, MO-06.9, MO-06.10, MO-06.11, MO-06.12
    - In [models-picker-permissions-11.md](models-picker-permissions-11.md): MO-06.13, MO-06.14, MO-06.15, MO-06.16, MO-06.17, MO-06.18, MO-06.19, MO-06.20, MO-06.21, MO-06.22, MO-06.23
  - Rows that bear on it
    - In [models-picker-permissions-10.md](models-picker-permissions-10.md): SP-03, SP-Q205
    - In [mcp-project-skills-5.md](mcp-project-skills-5.md): AM-03
    - In [models-picker-permissions-11.md](models-picker-permissions-11.md): SET-21, SP-TH-16, SP-TH-17, SP-TH-19, SP-TH-20, SP-TH-21, SP-TH-22, SP-D7, SP-TH-82, SP-TH-5, SP-TH-18, SP-Q206, SP-09, RD-653
    - In [mcp-project-skills-3.md](mcp-project-skills-3.md): AM-12
    - In [git-workspace-worktrees-3.md](git-workspace-worktrees-3.md): SP-TH-81, SP-TH-4, LO-44
    - In [models-list-meter-6.md](models-list-meter-6.md): SP-TH-138, SP-TH-83, AS-4003
    - In [models-picker-permissions-4.md](models-picker-permissions-4.md): SP-TH-2, SP-TH-128
    - In [git-guards-5.md](git-guards-5.md): SP-FR-134
    - In [diffs-files-7.md](diffs-files-7.md): SP-FR-146
    - In [models-picker-permissions-6.md](models-picker-permissions-6.md): PF-04, RD-822, AS-210
    - In [diffs-files-6.md](diffs-files-6.md): SP-FR-132
    - In [models-picker-permissions-5.md](models-picker-permissions-5.md): SP-TH-6
    - In [models-list-meter-8.md](models-list-meter-8.md): SP-TH-118
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Remembered defaults

A new thread starts with a model, an effort and options, so a person can write the message first.

<!-- decisions:features MO-07 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **MO-07** (feature, In, chat only, proof: scenario) Remembered defaults · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-agent-control.md)
  - In t3code: A new thread uses the last provider, model, and options, unless the project sets a model.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/composer.md`
    - `.repos/t3code/apps/web/src/modelSelection.ts`
    - `.repos/t3code/apps/web/src/composerDraftStore.ts`
    - `.repos/t3code/apps/web/src/hooks/useHandleNewThread.ts`
    - `.repos/t3code/apps/web/src/lib/seedDraftModelSelection.ts`
    - `.repos/t3code/apps/web/src/lib/chatThreadActions.ts`
    - `.repos/t3code/apps/web/src/providerInstances.ts`
    - `.repos/t3code/apps/web/src/components/chat/useComposerSelection.ts`
    - `.repos/t3code/apps/web/src/components/chat/TraitsPicker.tsx`
    - `.repos/t3code/apps/web/src/components/settings/ProjectDefaultsSettings.tsx`
    - `.repos/t3code/apps/web/src/components/settings/ProjectDefaultsSettings.logic.ts`
  - Acceptance lines
    - In [models-picker-permissions-11.md](models-picker-permissions-11.md): MO-07.33, MO-07.34, MO-07.35, MO-07.36, MO-07.37, MO-07.1, MO-07.2, MO-07.3, MO-07.4, MO-07.5, MO-07.6, MO-07.7, MO-07.8, MO-07.9, MO-07.10, MO-07.11, MO-07.12, MO-07.13, MO-07.14
    - In [models-picker-permissions-12.md](models-picker-permissions-12.md): MO-07.15, MO-07.16, MO-07.17, MO-07.18, MO-07.19, MO-07.20, MO-07.21, MO-07.22, MO-07.23, MO-07.24, MO-07.25, MO-07.26, MO-07.27, MO-07.28, MO-07.29, MO-07.30, MO-07.31, MO-07.32
  - Rows that bear on it
    - In [models-picker-permissions-3.md](models-picker-permissions-3.md): SP-PR-23, SP-TH-13, SP-TH-14
    - In [models-picker-permissions-12.md](models-picker-permissions-12.md): SP-TH-119, AS-3904, SP-MP-26, SP-MP-28, SP-MP-47, SP-MP-25, SP-MP-53, SP-MP-69, SP-TH-130, SP-MP-54, SP-TH-101, SP-MP-30, SP-MP-67, SP-Q207
    - In [git-workspace-worktrees-3.md](git-workspace-worktrees-3.md): SP-TH-81, SP-TH-4, LO-44, SP-PR-226
    - In [models-list-meter-4.md](models-list-meter-4.md): SP-HA-320
    - In [models-list-meter-9.md](models-list-meter-9.md): SP-MP-23, SP-MP-24, SP-MP-37, SP-D6
    - In [models-picker-permissions-8.md](models-picker-permissions-8.md): SP-MP-27, SP-MP-29, SP-MP-43
    - In [models-picker-permissions-4.md](models-picker-permissions-4.md): SP-MP-39, SP-MP-2, SP-MP-51, SP-TH-129
    - In [harness-setup-accounts-19.md](harness-setup-accounts-19.md): AS-3903
    - In [diffs-files-6.md](diffs-files-6.md): SP-FR-132
    - In [diffs-files-7.md](diffs-files-7.md): SP-FR-146
    - In [models-list-meter-8.md](models-list-meter-8.md): SP-MP-36, SP-TH-118
    - In [models-picker-permissions-9.md](models-picker-permissions-9.md): LO-55, SP-MP-42
    - In [models-picker-permissions-5.md](models-picker-permissions-5.md): SP-MP-1, SP-MP-61, LO-42, SP-TH-110
    - In [models-picker-permissions-6.md](models-picker-permissions-6.md): SP-MP-38, AS-3908, SP-TH-93, AS-210
    - In [models-picker-permissions-11.md](models-picker-permissions-11.md): RD-653
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Custom models

A person can use a model that the list of the Harness does not have yet.

<!-- decisions:features MO-08 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **MO-08** (feature, In, chat only, proof: scenario) Custom models · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-agent-control.md)
  - In t3code: The person adds a model id that the list does not have, or renames a built-in model.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/composer.md`
    - `.repos/t3code/apps/web/src/components/settings/CustomModelEditor.tsx`
    - `.repos/t3code/apps/web/src/components/settings/customModelEditor.logic.ts`
    - `.repos/t3code/apps/web/src/components/settings/customModelSaves.logic.ts`
    - `.repos/t3code/apps/web/src/components/settings/ProviderModelsSection.tsx`
    - `.repos/t3code/apps/web/src/components/settings/ProviderInstanceCard.tsx`
    - `.repos/t3code/apps/web/src/modelSelection.ts`
    - `.repos/t3code/packages/shared/src/model.ts`
    - `.repos/t3code/packages/provider-core/src/server/snapshotProbe.ts`
    - `.repos/t3code/apps/server/src/provider/ClaudeModelCatalog.ts`
    - `.repos/t3code/apps/server/src/provider/CodexProvider.ts`
  - Acceptance lines
    - In [models-picker-permissions-12.md](models-picker-permissions-12.md): MO-08.43, MO-08.44, MO-08.45, MO-08.46, MO-08.47, MO-08.48, MO-08.49, MO-08.50, MO-08.51, MO-08.52
    - In [models-picker-permissions-13.md](models-picker-permissions-13.md): MO-08.53, MO-08.54, MO-08.55, MO-08.56, MO-08.57, MO-08.58, MO-08.59, MO-08.60, MO-08.61, MO-08.62, MO-08.63, MO-08.64, MO-08.65, MO-08.66, MO-08.67, MO-08.68, MO-08.69, MO-08.70, MO-08.1, MO-08.2, MO-08.3, MO-08.4, MO-08.5, MO-08.6, MO-08.7, MO-08.8, MO-08.9, MO-08.10, MO-08.11, MO-08.12, MO-08.13, MO-08.14, MO-08.15, MO-08.16, MO-08.17, MO-08.18, MO-08.19, MO-08.20, MO-08.21, MO-08.22, MO-08.23, MO-08.24, MO-08.25, MO-08.26, MO-08.27, MO-08.28, MO-08.29, MO-08.30, MO-08.31
    - In [models-picker-permissions-14.md](models-picker-permissions-14.md): MO-08.32, MO-08.33, MO-08.34, MO-08.35, MO-08.36, MO-08.37, MO-08.38, MO-08.39, MO-08.40, MO-08.41, MO-08.42
  - Rows that bear on it
    - In [harness-setup-accounts-17.md](harness-setup-accounts-17.md): SET-06, HA-04, SP-HA-265
    - In [composer-input-mentions-3.md](composer-input-mentions-3.md): PH-34
    - In [models-list-meter-2.md](models-list-meter-2.md): SP-HA-312
    - In [models-picker-permissions-14.md](models-picker-permissions-14.md): SP-HA-150, SP-HA-161, SP-HA-169, SP-HA-170, SP-HA-171, SP-HA-172, SP-HA-173, SP-HA-174, SP-HA-175, SP-HA-176, SP-HA-177, SP-HA-178, SP-HA-179, SP-HA-180, SP-HA-181, SP-HA-182, LO-32, SP-HA-261, SP-HA-319, AS-3913, AS-3914
    - In [models-list-meter-3.md](models-list-meter-3.md): SP-HA-300, SP-MP-62, SP-HA-162
    - In [harness-setup-accounts-16.md](harness-setup-accounts-16.md): SP-HA-52
    - In [harness-setup-accounts-19.md](harness-setup-accounts-19.md): AS-4008
    - In [models-list-meter-4.md](models-list-meter-4.md): SP-HA-320
    - In [harness-setup-options-6.md](harness-setup-options-6.md): AS-3901
    - In [models-picker-permissions-3.md](models-picker-permissions-3.md): SP-MP-50
<!-- prettier-ignore-end -->
<!-- decisions:end -->
