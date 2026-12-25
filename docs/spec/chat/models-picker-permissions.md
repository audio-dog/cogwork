# The model picker, the Harness of a thread, and the Permission mode

This area is what a person chooses before a message goes to an agent: the model, the Harness that runs
it, the effort and the other options of the model, and the Permission mode. The choices are in the
composer of a thread and in the row below the composer of the home screen. Their first values come from
the pages Threads and Projects of Settings. The same model picker is in the composer and in each row of
Settings that holds a model. The area also has the custom models of the page Harnesses.

The words are those of the glossaries. A **Harness account** is one sign-in of one Harness on this
machine. The favourites, the hidden models and the order of the models are in the area of the list of
models.

## Model picker

The model picker is how a person finds a model and selects it for the next message, or for new threads.

<!-- decisions:features MO-01 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **MO-01** (feature, In, chat only, proof: scenario) Model picker · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-agent-control.md)
  - In t3code: A picker lists providers and models, with search and keyboard control. The person changes the model in the middle of a thread.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/keybindings.md`
    - `.repos/t3code/apps/web/src/components/chat/ProviderModelPicker.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ModelPickerContent.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ModelPickerSidebar.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ModelListRow.tsx`
    - `.repos/t3code/apps/web/src/components/chat/composerShortcuts.ts`
    - `.repos/t3code/apps/web/src/components/chat/useComposerSelection.ts`
    - `.repos/t3code/apps/web/src/components/chat/useApplyThreadModelPick.ts`
    - `.repos/t3code/apps/web/src/modelSelection.ts`
    - `.repos/t3code/apps/web/src/providerInstances.ts`
    - `.repos/t3code/apps/web/src/components/settings/ProjectDefaultsSettings.tsx`
    - `.repos/t3code/apps/server/src/orchestration-v2/Orchestrator.ts`
  - Acceptance lines
    - In [models-picker-permissions-2.md](models-picker-permissions-2.md): MO-01.1, MO-01.2, MO-01.3, MO-01.4, MO-01.5, MO-01.6, MO-01.7, MO-01.8, MO-01.9, MO-01.10, MO-01.11, MO-01.12, MO-01.13, MO-01.14, MO-01.15, MO-01.16, MO-01.17, MO-01.18, MO-01.19, MO-01.20, MO-01.21, MO-01.22, MO-01.23, MO-01.24, MO-01.25, MO-01.26, MO-01.27, MO-01.28, MO-01.29, MO-01.30, MO-01.31, MO-01.32, MO-01.33, MO-01.34, MO-01.35, MO-01.36, MO-01.37, MO-01.38, MO-01.39, MO-01.76, MO-01.77, MO-01.78, MO-01.79, MO-01.80, MO-01.81, MO-01.82, MO-01.83, MO-01.84, MO-01.85, MO-01.86, MO-01.87, MO-01.88, MO-01.89, MO-01.90, MO-01.91, MO-01.92, MO-01.93, MO-01.94, MO-01.95, MO-01.40, MO-01.41, MO-01.42, MO-01.43
    - In [models-picker-permissions-3.md](models-picker-permissions-3.md): MO-01.44, MO-01.45, MO-01.46, MO-01.47, MO-01.48, MO-01.49, MO-01.50, MO-01.51, MO-01.52, MO-01.53, MO-01.54, MO-01.55, MO-01.56, MO-01.57, MO-01.58, MO-01.59, MO-01.60, MO-01.61, MO-01.62, MO-01.63, MO-01.64, MO-01.65, MO-01.66, MO-01.67, MO-01.68, MO-01.69, MO-01.70, MO-01.71, MO-01.72, MO-01.73, MO-01.74, MO-01.75
  - Rows that bear on it
    - In [composer-input-mentions-5.md](composer-input-mentions-5.md): HA-03
    - In [harness-setup-accounts-3.md](harness-setup-accounts-3.md): HA-14, SP-HA-27, SP-HA-28
    - In [models-picker-permissions-3.md](models-picker-permissions-3.md): PH-05, SP-PR-22, SP-PR-23, SP-TH-124, SP-TH-12, SP-TH-13, SP-TH-14, SP-TH-15, LP-222, SP-MP-50, SP-MP-14, SP-MP-11
    - In [approvals-questions-10.md](approvals-questions-10.md): LP-280
    - In [harness-setup-options-6.md](harness-setup-options-6.md): LP-284, AS-3901
    - In [harness-setup-options-3.md](harness-setup-options-3.md): SP-Q409
    - In [models-picker-permissions-4.md](models-picker-permissions-4.md): SP-MP-15, SP-MP-31, SP-MP-22, AS-3902, SP-MP-32, SP-MP-57, AS-3909, SP-MP-16, SP-MP-17, SP-MP-55, SP-MP-18, SP-MP-9, SP-MP-3, SP-MP-35, SP-MP-39, SP-MP-68, SP-MP-7, SP-MP-6, SP-MP-10, SP-TH-111, SP-TH-2, SP-MP-52, SP-MP-2, SP-MP-51, SP-TH-91, SP-TH-128, SP-TH-92, SP-MP-33, SP-TH-129
    - In [models-list-meter-4.md](models-list-meter-4.md): SP-MP-60, SP-HA-320, SP-MP-21, SP-MP-8, SP-MP-40, SP-MP-49, SP-MP-41, SP-MP-12
    - In [models-list-meter-3.md](models-list-meter-3.md): SP-HA-263, SP-HA-262
    - In [harness-setup-accounts-14.md](harness-setup-accounts-14.md): SP-HA-324, AS-3525
    - In [harness-setup-accounts-4.md](harness-setup-accounts-4.md): SP-HA-246, SP-HA-245
    - In [models-list-meter-9.md](models-list-meter-9.md): SP-MP-48, SP-D6, RD-2114, AS-211
    - In [git-workspace-worktrees-3.md](git-workspace-worktrees-3.md): SP-PR-250
    - In [harness-setup-accounts-19.md](harness-setup-accounts-19.md): AS-3903
    - In [diffs-files-6.md](diffs-files-6.md): SP-FR-132
    - In [diffs-files-7.md](diffs-files-7.md): SP-FR-146
    - In [models-picker-permissions-5.md](models-picker-permissions-5.md): SP-MP-66, SP-MP-58, SP-TH-6, KB-58, KB-59, KB-49, KB-50, KB-51, KB-52, KB-53, KB-54, KB-55, KB-56, KB-57, SP-MP-63, SP-MP-1, SP-MP-4, SP-MP-5, SP-MP-13, SP-MP-44, SP-MP-45, SP-MP-59, SP-MP-61, SP-MP-65, SP-Q204, LO-31, LO-42, SP-TH-110
    - In [composer-send-2.md](composer-send-2.md): KB-60
    - In [models-picker-permissions-6.md](models-picker-permissions-6.md): SP-Q506, HT-611, MA-213, MA-806, RD-822, RD-1913, WE-G3, WE-D6, SP-PR-244, SP-TH-93, SP-MP-38, AS-3908, PF-04, MA-734, RD-701, RD-506, RD-1906, RD-1907, RD-1908, RD-1912, RD-1917, RD-1918, RD-1919, AS-3912, AS-210, MD-01
    - In [harness-test-cases-2.md](harness-test-cases-2.md): HC-14
    - In [mcp-project-skills-5.md](mcp-project-skills-5.md): PO-22
    - In [git-branches-commit-8.md](git-branches-commit-8.md): PO-23
    - In [approvals-questions-6.md](approvals-questions-6.md): RD-2102
    - In [deletion-desktop.md](deletion-desktop.md): MA-328
    - In [harness-setup-accounts-7.md](harness-setup-accounts-7.md): RD-657, RD-825
    - In [harness-setup-accounts-5.md](harness-setup-accounts-5.md): CA-03
    - In [process-rules-3.md](process-rules-3.md): DL-01
    - In [harness-test-recordings-2.md](harness-test-recordings-2.md): MA-416
    - In [harness-test-cases-4.md](harness-test-cases-4.md): AS-7701
    - In [harness-test-recordings.md](harness-test-recordings.md): MA-101
    - In [harness-test-recordings-3.md](harness-test-recordings-3.md): CU-01
    - In [verification-proof-13.md](verification-proof-13.md): AS-2355
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Change the Harness in a thread

A person can continue a thread with a different agent, for example at a usage limit.

<!-- decisions:features MO-02 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **MO-02** (feature, In, chat only, proof: scenario) Change the Harness in a thread · Reason: Portable handoff. ADR to write · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-agent-control.md)
  - In t3code: The person selects a different provider. t3code gives the new session a part of the history.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/portable-handoffs.md`
    - `.repos/t3code/packages/client-runtime/src/handoff.ts`
    - `.repos/t3code/apps/web/src/components/ChatView.tsx`
    - `.repos/t3code/apps/web/src/components/chat/V2LifecycleRow.tsx`
    - `.repos/t3code/apps/web/src/components/chat/useComposerSelection.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Orchestrator.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ProviderSwitchService.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ProviderSessionTransitionPolicy.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ProviderTurnStartService.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ContextHandoffService.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ContextHandoffDelivery.ts`
  - Acceptance lines
    - In [models-picker-permissions-6.md](models-picker-permissions-6.md): MO-02.22, MO-02.23, MO-02.24, MO-02.1, MO-02.2, MO-02.3, MO-02.4, MO-02.5, MO-02.6, MO-02.7
    - In [models-picker-permissions-7.md](models-picker-permissions-7.md): MO-02.8, MO-02.9, MO-02.10, MO-02.11, MO-02.12, MO-02.13, MO-02.14, MO-02.15, MO-02.16, MO-02.17, MO-02.18, MO-02.19, MO-02.20, MO-02.21
  - Rows that bear on it
    - In [diffs-rewind-toolbar-2.md](diffs-rewind-toolbar-2.md): PH-01
    - In [models-picker-permissions-3.md](models-picker-permissions-3.md): PH-05, LP-222
    - In [diffs-rewind-toolbar-3.md](diffs-rewind-toolbar-3.md): PH-10
    - In [diffs-rewind-toolbar-4.md](diffs-rewind-toolbar-4.md): PH-11, PH-61, PH-70, CM-22
    - In [models-picker-permissions-7.md](models-picker-permissions-7.md): PH-60, FS-D3, HT-712, AS-3905, AS-3906, HT-711, PH-71, PH-A6, PH-12, HM-27, CM-05, SL-17, PO-33, AS-420
    - In [harness-setup-accounts-16.md](harness-setup-accounts-16.md): HA-10
    - In [composer-commands-drafts-2.md](composer-commands-drafts-2.md): PO-04
    - In [mcp-project-skills-5.md](mcp-project-skills-5.md): PO-22
    - In [harness-test-cases-2.md](harness-test-cases-2.md): HC-18
    - In [git-branches-commit-8.md](git-branches-commit-8.md): PO-23
    - In [composer-send-4.md](composer-send-4.md): PH-04
    - In [harness-setup-accounts-18.md](harness-setup-accounts-18.md): HT-1012
    - In [harness-test-cases-3.md](harness-test-cases-3.md): HC-19
    - In [diffs-rewind-toolbar-5.md](diffs-rewind-toolbar-5.md): CS-08
    - In [process-rules-3.md](process-rules-3.md): DL-16
    - In [approvals-questions-9.md](approvals-questions-9.md): LP-267
    - In [harness-test-cases-4.md](harness-test-cases-4.md): AS-7701
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Reasoning effort

The effort is how much the model thinks before it answers.

<!-- decisions:features MO-03 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **MO-03** (feature, In, chat only, proof: scenario) Reasoning effort · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-agent-control.md)
  - In t3code: A picker and two shortcuts set the effort level.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/keybindings.md`
    - `.repos/t3code/apps/web/src/components/chat/ComposerModelEffort.tsx`
    - `.repos/t3code/apps/web/src/components/chat/TraitsPicker.tsx`
    - `.repos/t3code/apps/web/src/components/chat/composerProviderState.tsx`
    - `.repos/t3code/apps/web/src/components/chat/composerShortcuts.ts`
    - `.repos/t3code/apps/web/src/components/chat/composerEventScope.ts`
    - `.repos/t3code/apps/web/src/components/chat/ChatComposer.tsx`
    - `.repos/t3code/packages/client-runtime/src/modelTraits.ts`
  - Acceptance lines
    - In [models-picker-permissions-7.md](models-picker-permissions-7.md): MO-03.19, MO-03.20, MO-03.1, MO-03.2, MO-03.3, MO-03.4, MO-03.5, MO-03.6, MO-03.7
    - In [models-picker-permissions-8.md](models-picker-permissions-8.md): MO-03.8, MO-03.9, MO-03.10, MO-03.11, MO-03.12, MO-03.13, MO-03.14, MO-03.15, MO-03.16, MO-03.17, MO-03.18
  - Rows that bear on it
    - In [models-picker-permissions-8.md](models-picker-permissions-8.md): CA-08, SP-KB-111, SP-MP-43, SP-MP-29, MA-725, SP-MP-27, KB-40, KB-38, RD-719, AS-3911
    - In [approvals-questions-10.md](approvals-questions-10.md): LP-280
    - In [harness-setup-options-6.md](harness-setup-options-6.md): LP-284
    - In [models-picker-permissions-3.md](models-picker-permissions-3.md): SP-MP-50
    - In [composer-commands-drafts-2.md](composer-commands-drafts-2.md): HI-01
    - In [harness-setup-accounts-19.md](harness-setup-accounts-19.md): AS-3903
    - In [composer-send-2.md](composer-send-2.md): KB-39, SP-AP-237
    - In [models-picker-permissions-6.md](models-picker-permissions-6.md): RD-1908, RD-1912, RD-1906
    - In [models-list-meter-5.md](models-list-meter-5.md): SP-AP-56
    - In [models-list-meter-9.md](models-list-meter-9.md): AS-212
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Speed and the other options of a model

Some models have more options than the effort. The controls of these options have no UI prototype, so
their lines come from the UI of t3code (CD-04).

<!-- decisions:features MO-04 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **MO-04** (feature, In, chat only, proof: scenario) Speed and the other options of a model · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-agent-control.md)
  - In t3code: The Traits control sets the service tier and other options that the model has (for example Codex Cyber Access).
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/providers-codex.md`
    - `.repos/t3code/apps/web/src/components/chat/ComposerModelEffort.tsx`
    - `.repos/t3code/apps/web/src/components/chat/EffortGlyph.tsx`
    - `.repos/t3code/apps/web/src/components/chat/TraitsPicker.tsx`
    - `.repos/t3code/packages/client-runtime/src/modelTraits.ts`
    - `.repos/t3code/packages/shared/src/model.ts`
    - `.repos/t3code/apps/server/src/provider/ClaudeModelCatalog.ts`
    - `.repos/t3code/apps/server/src/provider/CodexProvider.ts`
    - `.repos/t3code/packages/provider-cursor/src/server/sdkModel.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Adapters/ClaudeAdapterV2.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Adapters/CodexAdapterV2.ts`
    - `.repos/t3code/apps/server/src/claudeModelOptions.ts`
  - Acceptance lines
    - In [models-picker-permissions-8.md](models-picker-permissions-8.md): MO-04.18, MO-04.19, MO-04.20, MO-04.21, MO-04.22, MO-04.23, MO-04.24, MO-04.25, MO-04.26, MO-04.27, MO-04.28, MO-04.29, MO-04.30, MO-04.31, MO-04.32, MO-04.1, MO-04.2, MO-04.3
    - In [models-picker-permissions-9.md](models-picker-permissions-9.md): MO-04.4, MO-04.5, MO-04.6, MO-04.7, MO-04.8, MO-04.9, MO-04.10, MO-04.11, MO-04.12, MO-04.13, MO-04.14, MO-04.15, MO-04.16, MO-04.17
  - Rows that bear on it
    - In [composer-input-mentions-5.md](composer-input-mentions-5.md): HA-03
    - In [models-picker-permissions-9.md](models-picker-permissions-9.md): SP-MP-42, LO-55
    - In [composer-input-mentions-3.md](composer-input-mentions-3.md): PH-34
    - In [models-picker-permissions-8.md](models-picker-permissions-8.md): RD-719
    - In [composer-commands-drafts-2.md](composer-commands-drafts-2.md): HI-01
    - In [verification-proof-13.md](verification-proof-13.md): AS-2357
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The next sections

The sections that come after this point are in these files:

- [models-picker-permissions-15.md](models-picker-permissions-15.md)
