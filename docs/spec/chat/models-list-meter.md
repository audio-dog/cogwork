# The list of models, the context window, and the texts that a Harness writes

A Harness account gives a list of models, and a person makes that list fit their work. This area has the
section "Models" of the page Harnesses: which models the model picker shows, in which order, and which
are favourites. It has the marks of a new model and of an older model in the picker. It has the row that
shows how full the context window of a thread is, and the form in which the composer shows the effort.
It has the cause that shows when a Permission mode cannot run. It also has the short texts that a Harness
writes for the person: titles, branch names, commit messages and the text of a pull request. The model
picker itself, the effort, the Permission modes and the custom models are in the area of the picker.

The words are those of the glossaries. A **Harness account** is one sign-in of one Harness on this
machine (ADR 0069).

## Hide and order the models

A Harness can give many models, and a person uses only some of them.

<!-- decisions:features MO-09 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **MO-09** (feature, In, chat only, proof: scenario) Hide and order models (S) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-agent-control.md)
  - In t3code: The person hides models from the picker and changes their order.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/settings/ProviderModelsSection.tsx`
    - `.repos/t3code/apps/web/src/components/settings/ProviderInstanceCard.tsx`
    - `.repos/t3code/apps/web/src/components/settings/ProviderSettingsPanel.tsx`
    - `.repos/t3code/apps/web/src/modelOrdering.ts`
    - `.repos/t3code/apps/web/src/modelSelection.ts`
    - `.repos/t3code/apps/web/src/hooks/useSettings.ts`
    - `.repos/t3code/apps/web/src/components/chat/ModelPickerContent.tsx`
    - `.repos/t3code/packages/shared/src/serverSettings.ts`
    - `.repos/t3code/packages/contracts/src/settings.ts`
  - Acceptance lines
    - In [models-list-meter-2.md](models-list-meter-2.md): MO-09.1, MO-09.2, MO-09.3, MO-09.4, MO-09.5, MO-09.6, MO-09.7, MO-09.8, MO-09.9, MO-09.10, MO-09.11, MO-09.12, MO-09.13, MO-09.14, MO-09.15, MO-09.16, MO-09.17, MO-09.18, MO-09.19, MO-09.20, MO-09.21, MO-09.22, MO-09.23, MO-09.24, MO-09.25, MO-09.26, MO-09.27, MO-09.28, MO-09.29, MO-09.30, MO-09.31, MO-09.32, MO-09.33, MO-09.34, MO-09.35, MO-09.36, MO-09.37, MO-09.38, MO-09.39, MO-09.40, MO-09.41, MO-09.42, MO-09.43, MO-09.44, MO-09.45, MO-09.46
  - Rows that bear on it
    - In [harness-setup-accounts-17.md](harness-setup-accounts-17.md): SET-06, HA-04
    - In [models-list-meter-2.md](models-list-meter-2.md): SP-HA-312, SP-HA-145, SP-HA-146, SP-HA-147, SP-HA-148, SP-HA-149, SP-HA-151, SP-HA-152, SP-HA-154, SP-HA-155
    - In [models-list-meter-3.md](models-list-meter-3.md): SP-HA-156, SP-HA-159, SP-HA-160, SP-HA-162, SP-HA-163, SP-HA-164, SP-HA-165, SP-HA-166, SP-HA-167, SP-HA-168, SP-HA-300, SP-MP-62, SP-HA-263, SP-HA-262, SP-HA-264, AS-4002, LO-20, SP-HA-297
    - In [harness-setup-accounts-11.md](harness-setup-accounts-11.md): SP-HA-308
    - In [harness-setup-accounts-20.md](harness-setup-accounts-20.md): SP-HA-60
    - In [harness-setup-accounts-4.md](harness-setup-accounts-4.md): SP-HA-3
    - In [harness-setup-accounts-19.md](harness-setup-accounts-19.md): AS-4008
    - In [harness-setup-accounts-16.md](harness-setup-accounts-16.md): SP-HA-52
    - In [harness-setup-options-6.md](harness-setup-options-6.md): AS-3901
    - In [harness-setup-accounts-6.md](harness-setup-accounts-6.md): RD-2112
    - In [deletion-desktop.md](deletion-desktop.md): MA-328
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Favourite models

A person who changes between a few models finds them in one place, with no search.

<!-- decisions:features MO-12 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **MO-12** (feature, In, chat only, proof: scenario) Model favourites (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-agent-control.md)
  - In t3code: A star on a model, in the picker and in Settings → Providers → Models. The picker has a Favorites group.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/chat/ModelListRow.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ModelPickerContent.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ModelPickerSidebar.tsx`
    - `.repos/t3code/apps/web/src/components/settings/ProviderModelsSection.tsx`
    - `.repos/t3code/apps/web/src/components/settings/ProviderSettingsPanel.tsx`
    - `.repos/t3code/apps/web/src/modelOrdering.ts`
    - `.repos/t3code/apps/web/src/hooks/useSettings.ts`
    - `.repos/t3code/packages/shared/src/serverSettings.ts`
    - `.repos/t3code/packages/contracts/src/settings.ts`
  - Acceptance lines
    - In [models-list-meter-3.md](models-list-meter-3.md): MO-12.1, MO-12.2, MO-12.3, MO-12.4, MO-12.5, MO-12.6, MO-12.7, MO-12.8, MO-12.9, MO-12.10, MO-12.11, MO-12.12, MO-12.13, MO-12.14, MO-12.15, MO-12.16, MO-12.17, MO-12.18, MO-12.19, MO-12.20, MO-12.21, MO-12.22, MO-12.23, MO-12.24, MO-12.25, MO-12.26, MO-12.27, MO-12.28, MO-12.29
  - Rows that bear on it
    - In [harness-setup-options-6.md](harness-setup-options-6.md): LP-284
    - In [models-list-meter-2.md](models-list-meter-2.md): SP-HA-312, SP-HA-149, SP-HA-152
    - In [models-list-meter-3.md](models-list-meter-3.md): SP-HA-153, SP-HA-300, SP-HA-263
    - In [models-list-meter-4.md](models-list-meter-4.md): SP-HA-157, SP-HA-158, SP-HA-320, SP-MP-12, SP-MP-19, SP-MP-20, SP-MP-21, SP-MP-34, SP-MP-56, SP-MP-60, SP-MP-8, SP-MP-49, AS-4010
    - In [harness-setup-accounts-20.md](harness-setup-accounts-20.md): SP-HA-60
    - In [harness-setup-accounts-19.md](harness-setup-accounts-19.md): AS-4008
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## New models and older models

A person sees that a Harness has a new model, and the older models do not fill the list. This part of the
picker has no UI prototype, so its lines come from the UI of t3code (CD-04).

<!-- decisions:features MO-16 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **MO-16** (feature, In, chat only, proof: scenario) "New" badge; a group for older models (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-agent-control.md)
  - In t3code: A new model has a badge. Older models are in a group that the person opens.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/chat/ModelListRow.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ModelPickerContent.tsx`
    - `.repos/t3code/apps/web/src/components/chat/modelPickerKeys.ts`
    - `.repos/t3code/apps/web/src/modelSelection.ts`
    - `.repos/t3code/packages/provider-core/src/server/ModelCatalog.ts`
    - `.repos/t3code/apps/server/src/provider/ModelManifest.ts`
    - `.repos/t3code/apps/server/src/provider/model-manifest.json`
  - Acceptance lines
    - In [models-list-meter-4.md](models-list-meter-4.md): MO-16.1, MO-16.2, MO-16.3, MO-16.4, MO-16.5, MO-16.6, MO-16.7, MO-16.8, MO-16.9, MO-16.10, MO-16.11, MO-16.12, MO-16.13, MO-16.14, MO-16.15, MO-16.16, MO-16.17
  - Rows that bear on it
    - In [harness-setup-options-3.md](harness-setup-options-3.md): SP-Q409
    - In [composer-input-mentions-3.md](composer-input-mentions-3.md): PH-34
    - In [models-list-meter-3.md](models-list-meter-3.md): SP-MP-62
    - In [models-list-meter-4.md](models-list-meter-4.md): SP-MP-40, SP-MP-41, AS-4001
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The context window of a thread

A thread with a full context window loses its older parts. The person sees how much space is left.

<!-- decisions:features MO-10 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **MO-10** (feature, In, chat only, proof: scenario) Context window meter · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-agent-control.md)
  - In t3code: The thread details show how much of the context window is in use. Changed: Cursor SDK does not declare `reportsContextWindow`, and the web has no reader of the flag. I could not confirm if the meter shows for Cursor SDK.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/chat/ThreadDetailsUsage.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ThreadDetailsPanel.tsx`
    - `.repos/t3code/apps/web/src/components/chat/compaction.logic.ts`
    - `.repos/t3code/apps/web/src/lib/contextWindow.ts`
    - `.repos/t3code/packages/client-runtime/src/state/contextWindow.ts`
    - `.repos/t3code/apps/web/src/components/ChatView.tsx`
    - `.repos/t3code/apps/server/src/orchestration-v2/Adapters/ClaudeAdapterV2.ts`
    - `.repos/t3code/apps/server/src/provider/ClaudeTurnTokenUsage.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Adapters/CodexAdapterV2.ts`
    - `.repos/t3code/packages/provider-cursor/src/server/adapter.ts`
    - `.repos/t3code/docs/user/composer.md`
  - Acceptance lines
    - In [models-list-meter-4.md](models-list-meter-4.md): MO-10.1, MO-10.2, MO-10.3
    - In [models-list-meter-5.md](models-list-meter-5.md): MO-10.4, MO-10.5, MO-10.6, MO-10.7, MO-10.8, MO-10.9, MO-10.10, MO-10.11, MO-10.12, MO-10.13
  - Rows that bear on it
    - In [models-list-meter-5.md](models-list-meter-5.md): HE-10, IN-01, IN-04, ET-17, MA-207, MA-250, MA-726, MA-1027, MA-1026, HE-14, SP-AP-50
    - In [composer-input-mentions-3.md](composer-input-mentions-3.md): PH-34
    - In [git-branches-commit-9.md](git-branches-commit-9.md): LP-293
    - In [harness-setup-options-5.md](harness-setup-options-5.md): MA-418
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The effort as a word or as bars

Some persons read a word faster, and some persons read bars faster.

<!-- decisions:features MO-15 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **MO-15** (feature, In, chat only, proof: scenario) Effort as a label or as bars (N) (S) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-agent-control.md)
  - In t3code: An Appearance setting shows the effort as a label or as bars.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/settings/AppearanceSettingsPanel.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ComposerModelEffort.tsx`
    - `.repos/t3code/apps/web/src/components/chat/EffortGlyph.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ComposerControlsBar.tsx`
    - `.repos/t3code/packages/contracts/src/settings.ts`
  - Acceptance lines
    - In [models-list-meter-5.md](models-list-meter-5.md): MO-15.1, MO-15.2, MO-15.3, MO-15.4, MO-15.5, MO-15.6, MO-15.7, MO-15.8, MO-15.9, MO-15.10, MO-15.11, MO-15.12
  - Rows that bear on it
    - In [approvals-questions-10.md](approvals-questions-10.md): LP-280
    - In [models-list-meter-5.md](models-list-meter-5.md): SP-AP-56, SP-AP-233, SP-AP-32, SP-AP-195
    - In [composer-send-2.md](composer-send-2.md): SP-AP-237
    - In [composer-commands-drafts-6.md](composer-commands-drafts-6.md): SP-AP-169
    - In [composer-commands-drafts-5.md](composer-commands-drafts-5.md): LP-D10
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## A Permission mode that cannot run

The settings of a Harness, or the work that a thread does now, can stop a Permission mode. The person
sees the cause, and not a control that does nothing.

<!-- decisions:features MO-14 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **MO-14** (feature, In, chat only, proof: scenario) A mode that is not available shows the cause (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-agent-control.md)
  - In t3code: The picker shows a mode as unavailable and gives the cause: Claude settings turn auto mode off, or the managed policy limit.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/permission-modes.md`
    - `.repos/t3code/apps/web/src/components/chat/runtimeModeConfig.ts`
    - `.repos/t3code/apps/web/src/components/chat/ComposerFooterControls.tsx`
    - `.repos/t3code/apps/web/src/components/ComposerContextPermissions.tsx`
    - `.repos/t3code/apps/web/src/state/runtimeModeLimits.ts`
    - `.repos/t3code/packages/client-runtime/src/contractLabels.ts`
    - `.repos/t3code/apps/server/src/provider/ProviderRegistry.ts`
    - `.repos/t3code/apps/server/src/provider/Drivers/ClaudeDriver.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Adapters/ClaudeAdapterV2.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Orchestrator.ts`
  - Acceptance lines
    - In [models-list-meter-6.md](models-list-meter-6.md): MO-14.1, MO-14.2, MO-14.3, MO-14.4, MO-14.5, MO-14.6, MO-14.7, MO-14.8, MO-14.9, MO-14.10, MO-14.11, MO-14.12, MO-14.13, MO-14.14, MO-14.15, MO-14.16, MO-14.17, MO-14.18, MO-14.19, MO-14.20, MO-14.21
  - Rows that bear on it
    - In [composer-commands-drafts-2.md](composer-commands-drafts-2.md): HI-01, PO-04
    - In [models-list-meter-6.md](models-list-meter-6.md): SP-15, SP-16, HT-1322, LP-126, LP-285, SP-TH-83, SP-TH-138, HI-51, AS-4003, AS-4005, MA-Q13
    - In [harness-test-recordings-2.md](harness-test-recordings-2.md): MA-705
    - In [approvals-questions-4.md](approvals-questions-4.md): MA-1005
    - In [mcp-project-skills-5.md](mcp-project-skills-5.md): PO-22
    - In [approvals-questions-2.md](approvals-questions-2.md): CU-04
    - In [models-list-meter-7.md](models-list-meter-7.md): AS-3907, SL-39
    - In [harness-setup-accounts-16.md](harness-setup-accounts-16.md): HA-07
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The next sections

The sections that come after this point are in these files:

- [models-list-meter-10.md](models-list-meter-10.md)
