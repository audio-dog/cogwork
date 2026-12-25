# Usage, limits and prices

This area shows a person how much the agents use. The page Usage has three views: the cost, the tokens,
and the limits of each Harness account. A person allows the reads for each account, and sets the price of
a model that has none. The limits also show in the chat: in a banner above the composer and on the details
card. When a turn stops at a limit, the thread says so. The recovery after such a stop is a feature of a
different area (TC-14).

## Usage page

The page tells a person where the tokens and the money go, for each Harness and each model.

<!-- decisions:features US-01 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **US-01** (feature, In, chat only, proof: scenario) Usage page · Reason: Changed to In · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: A page shows tokens, cache hit rate, and API-equivalent cost for each provider and model, for 24 hours to 90 days. Shortcuts change the view.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/usage.md`
    - `.repos/t3code/apps/web/src/components/usage/UsagePage.tsx`
    - `.repos/t3code/apps/web/src/components/usage/usagePagePreferences.ts`
    - `.repos/t3code/apps/web/src/components/usage/usageShortcuts.ts`
    - `.repos/t3code/apps/web/src/components/usage/UsageProviderChart.tsx`
    - `.repos/t3code/apps/web/src/components/usage/UsageModelDialog.tsx`
    - `.repos/t3code/apps/web/src/components/usage/UsageShareBar.tsx`
    - `.repos/t3code/apps/web/src/components/usage/usageBreakdown.ts`
    - `.repos/t3code/apps/web/src/components/usage/usageProviders.ts`
    - `.repos/t3code/apps/web/src/components/AppRouteModal.tsx`
    - `.repos/t3code/packages/shared/src/usageMerge.ts`
    - `.repos/t3code/packages/shared/src/usageFormat.ts`
    - `.repos/t3code/apps/server/src/usage/usageAggregation.ts`
    - `.repos/t3code/apps/server/src/usage/usagePricing.ts`
    - `.repos/t3code/apps/server/src/usage/UsageService.ts`
    - `.repos/t3code/apps/web/src/shortcuts/commandPaletteCommands.ts`
  - Acceptance lines
    - In [usage-2.md](usage-2.md): US-01.1, US-01.2, US-01.3, US-01.4, US-01.5, US-01.6, US-01.7, US-01.8, US-01.9, US-01.10, US-01.11, US-01.12, US-01.13, US-01.14, US-01.15, US-01.16, US-01.17, US-01.18, US-01.19, US-01.20, US-01.21, US-01.22, US-01.23, US-01.24, US-01.25, US-01.26, US-01.27, US-01.28, US-01.29, US-01.30, US-01.31, US-01.32, US-01.33, US-01.34, US-01.35, US-01.36, US-01.37, US-01.38, US-01.39, US-01.40, US-01.41, US-01.42, US-01.44, US-01.45, US-01.46, US-01.47, US-01.48
    - In [usage-3.md](usage-3.md): US-01.49, US-01.50, US-01.51, US-01.52, US-01.53, US-01.54, US-01.55, US-01.56, US-01.57, US-01.58, US-01.59, US-01.60, US-01.61, US-01.62, US-01.63, US-01.64, US-01.65, US-01.66, US-01.67, US-01.68, US-01.69, US-01.70, US-01.71, US-01.72, US-01.73, US-01.74, US-01.75, US-01.76, US-01.77, US-01.78, US-01.79, US-01.80, US-01.81
  - Rows that bear on it
    - In [usage-3.md](usage-3.md): HA-05, KB-77, KB-78
    - In [settings-frame-8.md](settings-frame-8.md): LP-9
    - In [projects-settings-9.md](projects-settings-9.md): SS-03
    - In [threads-sidebar-tools-15.md](threads-sidebar-tools-15.md): LP-10, LP-164
    - In [settings-frame-9.md](settings-frame-9.md): WR-70
    - In [threads-sidebar-tools-5.md](threads-sidebar-tools-5.md): WR-G2
    - In [usage-4.md](usage-4.md): KB-79, KB-80, KB-81, KB-82, KB-83, KB-84, MA-401, AS-6801, AS-6802, AS-6804
    - In [settings-keybindings-app-11.md](settings-keybindings-app-11.md): SP-KB-335
    - In [threads-panel-9.md](threads-panel-9.md): SS-02
    - In [search-activity-5.md](search-activity-5.md): SS-30
    - In [search-activity-2.md](search-activity-2.md): SS-31, SS-33
    - In [turns-send-queue-2.md](turns-send-queue-2.md): CM-20
    - In [models-list-meter-5.md](models-list-meter-5.md): MA-207, MA-726, IN-04
    - In [turns-send-queue-3.md](turns-send-queue-3.md): MA-428, MA-438
    - In [turns-send-queue-5.md](turns-send-queue-5.md): MA-1310
    - In [diffs-files-3.md](diffs-files-3.md): CD-04
    - In [projects-settings-12.md](projects-settings-12.md): AS-6803
    - In [diffs-files-10.md](diffs-files-10.md): AS-3201
    - In [projects-add-19.md](projects-add-19.md): SP-KB-232
    - In [harness-test-recordings-5.md](harness-test-recordings-5.md): ES-13
    - In [harness-test-recordings-6.md](harness-test-recordings-6.md): MA-430
    - In [settings-keybindings-app-13.md](settings-keybindings-app-13.md): AS-3420
    - In [verification-proof-7.md](verification-proof-7.md): AS-2353
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Usage access

A person decides, for each Harness account, what Cogwork reads.

<!-- decisions:features US-02 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **US-02** (feature, In, chat only, proof: scenario) Usage access · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: t3code reads the local history of an agent only after the person allows it for that agent.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/usage.md`
    - `.repos/t3code/apps/web/src/components/usage/UsageAccessDialog.tsx`
    - `.repos/t3code/apps/web/src/components/usage/UsageAccessReads.tsx`
    - `.repos/t3code/apps/web/src/components/usage/UsagePage.tsx`
    - `.repos/t3code/packages/client-runtime/src/state/usageAccess.ts`
    - `.repos/t3code/apps/web/src/components/settings/ProviderInstanceCard.tsx`
    - `.repos/t3code/packages/contracts/src/providerInstance.ts`
    - `.repos/t3code/packages/provider-core/src/server/usageLimits.ts`
    - `.repos/t3code/apps/server/src/usage/UsageService.ts`
  - Acceptance lines
    - In [usage-4.md](usage-4.md): US-02.1, US-02.2, US-02.3, US-02.4, US-02.5, US-02.6, US-02.7, US-02.8, US-02.9, US-02.10, US-02.11, US-02.12, US-02.13, US-02.14, US-02.15, US-02.16, US-02.17, US-02.18, US-02.19, US-02.20, US-02.21, US-02.22, US-02.23, US-02.24, US-02.25, US-02.26, US-02.27
    - In [usage-5.md](usage-5.md): US-02.28, US-02.29
  - Rows that bear on it
    - In [usage-5.md](usage-5.md): HA-16, HA-17, SP-HA-88, SP-HA-89, SP-HA-90, SP-HA-250, SP-HA-291
    - In [harness-setup-accounts-4.md](harness-setup-accounts-4.md): SP-HA-75
    - In [turns-session-status-3.md](turns-session-status-3.md): SP-HA-91
    - In [projects-settings-8.md](projects-settings-8.md): SP-HA-302
    - In [harness-setup-accounts-5.md](harness-setup-accounts-5.md): SP-Q408
    - In [usage-3.md](usage-3.md): HA-05
    - In [harness-setup-accounts-3.md](harness-setup-accounts-3.md): HA-13, HA-18
    - In [diffs-files-3.md](diffs-files-3.md): CD-04
    - In [usage-4.md](usage-4.md): AS-6801
    - In [projects-settings-12.md](projects-settings-12.md): AS-6803
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Model prices

A person corrects the cost of a model with a price of their own, or counts one model as a different one.

<!-- decisions:features US-03 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **US-03** (feature, In, chat only, proof: scenario) Model prices · Reason: Changed to In · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: The person sets a price for a model, or maps one model id to another.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/usage.md`
    - `.repos/t3code/apps/web/src/components/usage/UsagePriceOverrides.tsx`
    - `.repos/t3code/apps/web/src/components/usage/usagePriceForm.ts`
    - `.repos/t3code/apps/web/src/components/usage/usagePriceTable.ts`
    - `.repos/t3code/apps/web/src/components/usage/usagePriceTargets.ts`
    - `.repos/t3code/apps/web/src/components/usage/UsagePage.tsx`
    - `.repos/t3code/apps/web/src/components/usage/UsageModelDialog.tsx`
    - `.repos/t3code/packages/contracts/src/settings.ts`
    - `.repos/t3code/apps/server/src/usage/usagePricing.ts`
    - `.repos/t3code/apps/server/src/usage/usageAggregation.ts`
    - `.repos/t3code/apps/server/src/usage/UsageService.ts`
  - Acceptance lines
    - In [usage-5.md](usage-5.md): US-03.1, US-03.2, US-03.3, US-03.4, US-03.5, US-03.6, US-03.7, US-03.8, US-03.9, US-03.10, US-03.11, US-03.12, US-03.13, US-03.14, US-03.15, US-03.16, US-03.17, US-03.18, US-03.19, US-03.20, US-03.21, US-03.22, US-03.23, US-03.24, US-03.25, US-03.26, US-03.27, US-03.28, US-03.29, US-03.30
    - In [usage-6.md](usage-6.md): US-03.31, US-03.32, US-03.33, US-03.34, US-03.35, US-03.36, US-03.37, US-03.38, US-03.39, US-03.40
  - Rows that bear on it
    - In [usage-3.md](usage-3.md): HA-05
    - In [turns-send-queue-3.md](turns-send-queue-3.md): MA-438
    - In [search-activity-2.md](search-activity-2.md): SS-31
    - In [models-picker-permissions-11.md](models-picker-permissions-11.md): SET-21
    - In [diffs-files-3.md](diffs-files-3.md): CD-04
    - In [usage-4.md](usage-4.md): AS-6802, AS-6804
    - In [usage-6.md](usage-6.md): AS-6805
    - In [verification-proof-7.md](verification-proof-7.md): AS-2353
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Subscription limits

The view "Limits" shows how much of each limit is left, so a person can plan the work.

<!-- decisions:features US-04 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **US-04** (feature, In, chat only, proof: scenario) Subscription limits · Reason: The fallback model needs it · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: A Limits view shows the quota windows of each account, pooled across machines.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/usage.md`
    - `.repos/t3code/apps/web/src/components/usage/UsageLimitsPooled.tsx`
    - `.repos/t3code/apps/web/src/components/usage/UsageLimits.tsx`
    - `.repos/t3code/apps/web/src/components/usage/UsagePage.tsx`
    - `.repos/t3code/packages/shared/src/usageLimits.ts`
    - `.repos/t3code/packages/shared/src/usageLimitsCopy.ts`
    - `.repos/t3code/apps/server/src/provider/claudeUsageLimits.ts`
    - `.repos/t3code/apps/server/src/provider/codexUsageLimits.ts`
    - `.repos/t3code/packages/provider-cursor/src/server/usageLimits.ts`
    - `.repos/t3code/packages/provider-core/src/server/usageLimits.ts`
    - `.repos/t3code/apps/web/src/timestampFormat.ts`
  - Acceptance lines
    - In [usage-6.md](usage-6.md): US-04.1, US-04.2, US-04.3, US-04.4, US-04.5, US-04.6, US-04.7, US-04.8, US-04.9, US-04.10, US-04.11, US-04.12, US-04.13, US-04.14, US-04.15, US-04.16, US-04.17, US-04.18, US-04.19, US-04.20, US-04.21, US-04.22, US-04.23, US-04.24, US-04.25, US-04.26, US-04.27
    - In [usage-7.md](usage-7.md): US-04.28, US-04.29, US-04.30, US-04.31, US-04.32, US-04.33, US-04.34, US-04.35
  - Rows that bear on it
    - In [usage-5.md](usage-5.md): HA-16, HA-17
    - In [harness-setup-accounts-3.md](harness-setup-accounts-3.md): HA-18, HA-13
    - In [timeline-lines-5.md](timeline-lines-5.md): HA-19
    - In [harness-setup-accounts-5.md](harness-setup-accounts-5.md): HA-20, SP-D12, MA-103, HT-1002, HT-1003, HT-1004, MA-104
    - In [composer-commands-drafts-2.md](composer-commands-drafts-2.md): HA-21
    - In [usage-3.md](usage-3.md): HA-05
    - In [harness-test-cases-3.md](harness-test-cases-3.md): HC-31, HC-32
    - In [process-rules-2.md](process-rules-2.md): CS-05
    - In [usage-7.md](usage-7.md): MA-201, MA-202, MA-203, MA-204, MA-206, MA-222, MA-223, MA-224, MA-234, MA-235, MA-240, MA-241, MA-311
    - In [models-list-meter-5.md](models-list-meter-5.md): MA-207
    - In [harness-setup-accounts-7.md](harness-setup-accounts-7.md): MA-227, MA-228
    - In [projects-settings-12.md](projects-settings-12.md): MA-313, AS-6803
    - In [usage-8.md](usage-8.md): MA-314, HT-1001, HT-1005, HT-1006, HT-1306, HT-1314, AS-6806
    - In [harness-setup-accounts-6.md](harness-setup-accounts-6.md): MA-333
    - In [diffs-files-3.md](diffs-files-3.md): CD-04
    - In [usage-4.md](usage-4.md): AS-6804
    - In [harness-setup-accounts-4.md](harness-setup-accounts-4.md): SP-HA-247
    - In [harness-test-cases-4.md](harness-test-cases-4.md): AS-7705, AS-7701
    - In [turns-session-status-3.md](turns-session-status-3.md): HM-28
    - In [harness-test-recordings.md](harness-test-recordings.md): MA-101
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Limits in the chat

A person looks at the limits of the Harness account of the thread and does not leave the thread.

<!-- decisions:features US-05 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **US-05** (feature, In, chat only, proof: scenario) Limits in the chat · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: `/usage-limits` shows the limits of the current model with no agent run. A row in the thread details shows them also.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/usage.md`
    - `.repos/t3code/apps/web/src/components/ChatView.tsx`
    - `.repos/t3code/apps/web/src/components/chat/useUsageLimitsPanel.ts`
    - `.repos/t3code/apps/web/src/components/chat/ComposerUsageLimits.tsx`
    - `.repos/t3code/apps/web/src/components/usage/UsageLimits.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ThreadDetailsUsage.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ThreadDetailsUsage.logic.ts`
    - `.repos/t3code/apps/web/src/components/chat/useComposerSend.ts`
    - `.repos/t3code/apps/web/src/components/chat/ChatComposer.tsx`
    - `.repos/t3code/apps/web/src/components/usage/UsageAccessDialog.tsx`
    - `.repos/t3code/packages/shared/src/usageLimits.ts`
    - `.repos/t3code/packages/shared/src/usageLimitsCopy.ts`
    - `.repos/t3code/apps/web/src/timestampFormat.ts`
  - Acceptance lines
    - In [usage-8.md](usage-8.md): US-05.1, US-05.2, US-05.3, US-05.4, US-05.5, US-05.6, US-05.7, US-05.8, US-05.9, US-05.10, US-05.11, US-05.12, US-05.13, US-05.14, US-05.15, US-05.16, US-05.17, US-05.18, US-05.19, US-05.20, US-05.21, US-05.22, US-05.23, US-05.24, US-05.25
    - In [usage-9.md](usage-9.md): US-05.26, US-05.27, US-05.28, US-05.29, US-05.30, US-05.31, US-05.32, US-05.33, US-05.34, US-05.35, US-05.36
  - Rows that bear on it
    - In [composer-commands-drafts-2.md](composer-commands-drafts-2.md): HA-21
    - In [git-branches-commit-9.md](git-branches-commit-9.md): LP-293
    - In [usage-3.md](usage-3.md): HA-05
    - In [harness-setup-accounts-3.md](harness-setup-accounts-3.md): HA-18
    - In [harness-setup-accounts-5.md](harness-setup-accounts-5.md): SP-D12
    - In [settings-appearance-16.md](settings-appearance-16.md): SP-AP-49
    - In [projects-settings-8.md](projects-settings-8.md): SP-HA-302
    - In [harness-setup-accounts-7.md](harness-setup-accounts-7.md): MA-227
    - In [diffs-files-3.md](diffs-files-3.md): CD-04
    - In [projects-settings-12.md](projects-settings-12.md): AS-6803
    - In [usage-8.md](usage-8.md): AS-6806
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The next sections

The sections that come after this point are in these files:

- [usage-11.md](usage-11.md)
