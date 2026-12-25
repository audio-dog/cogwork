# Usage: the next sections of the area (part 11)

This file continues [usage.md](usage.md). It holds the next sections of that file.

## Limit stop message

A person sees why the turn stopped, and when the Harness account can work again.

<!-- decisions:features US-08 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **US-08** (feature, In, chat only, proof: scenario) Limit stop message · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: When a turn stops at a limit, the thread names the window and the reset time.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/providers-codex.md`
    - `.repos/t3code/apps/web/src/components/chat/UsageLimitRecoveryBanner.tsx`
    - `.repos/t3code/apps/web/src/components/ChatView.tsx`
    - `.repos/t3code/apps/web/src/timestampFormat.ts`
    - `.repos/t3code/packages/shared/src/orchestrationV2ThreadError.ts`
    - `.repos/t3code/packages/provider-core/src/server/failure.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Adapters/ClaudeAdapterV2.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Adapters/CodexAdapterV2.ts`
    - `.repos/t3code/packages/provider-cursor/src/server/adapter.ts`
  - Acceptance lines
    - In [usage-9.md](usage-9.md): US-08.1, US-08.2, US-08.3, US-08.4, US-08.5, US-08.6, US-08.7, US-08.8, US-08.9, US-08.10, US-08.11, US-08.12, US-08.13, US-08.14, US-08.15, US-08.16, US-08.17, US-08.18, US-08.19
  - Rows that bear on it
    - In [composer-commands-drafts-2.md](composer-commands-drafts-2.md): HA-21
    - In [turns-session-status-3.md](turns-session-status-3.md): HA-24, HT-1009, HT-1307, HT-1308, HT-1313, ET-18, MA-226
    - In [timeline-lines-5.md](timeline-lines-5.md): HE-11, HA-19, MA-312, MA-1301, AS-6807
    - In [usage-5.md](usage-5.md): HA-16
    - In [harness-setup-accounts-5.md](harness-setup-accounts-5.md): HA-20
    - In [approvals-questions-9.md](approvals-questions-9.md): LP-267
    - In [projects-settings-11.md](projects-settings-11.md): LP-268
    - In [harness-test-cases-3.md](harness-test-cases-3.md): HC-33
    - In [threads-panel-4.md](threads-panel-4.md): HT-1008
    - In [verification-proof-8.md](verification-proof-8.md): MA-112, MA-113
    - In [usage-7.md](usage-7.md): MA-204, MA-206, MA-240
    - In [usage-9.md](usage-9.md): MA-225, MA-237, MA-239
    - In [harness-setup-accounts-7.md](harness-setup-accounts-7.md): MA-227, MA-228
    - In [projects-settings-12.md](projects-settings-12.md): AS-6803
    - In [harness-test-recordings-2.md](harness-test-recordings-2.md): MA-413, MA-420, MA-421, MA-422
    - In [composer-send-2.md](composer-send-2.md): MA-623
    - In [harness-test-cases-4.md](harness-test-cases-4.md): AS-7701
    - In [harness-test-recordings.md](harness-test-recordings.md): MA-101
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## "% used" or "% left"

One setting changes the direction of each limit bar.

<!-- decisions:features US-09 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **US-09** (feature, In, chat only, proof: scenario) Show "% used" or "% left" (N) (S) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: A switch makes each limit bar show "% used", not "% left".
  - Files of t3code to read before the build
    - `.repos/t3code/packages/contracts/src/settings.ts`
    - `.repos/t3code/packages/shared/src/usageLimits.ts`
    - `.repos/t3code/apps/web/src/components/usage/UsageLimits.tsx`
    - `.repos/t3code/apps/web/src/components/usage/UsageLimitsPooled.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ThreadDetailsUsage.tsx`
    - `.repos/t3code/apps/web/src/components/settings/SettingsPanels.tsx`
  - Acceptance lines
    - In [usage-9.md](usage-9.md): US-09.1, US-09.2, US-09.3, US-09.4, US-09.5, US-09.6, US-09.7, US-09.8, US-09.9, US-09.10
  - Rows that bear on it
    - In [composer-commands-drafts-2.md](composer-commands-drafts-2.md): HA-21
    - In [timeline-lines-6.md](timeline-lines-6.md): SP-GE-25
    - In [usage-10.md](usage-10.md): SP-GE-26
    - In [notifications-3.md](notifications-3.md): SP-GE-35
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Usage filter and retention

Two settings of the Settings file change which turns the page Usage counts.

<!-- decisions:features US-11 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **US-11** (feature, In, chat only, proof: scenario) Usage filter and retention (N) · Reason: Changed to In · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: `usageModelFilter` (include, exclude) and `usageHistoryRetentionDays` (default 92) in `settings.json`. No UI.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/usage.md`
    - `.repos/t3code/packages/contracts/src/settings.ts`
    - `.repos/t3code/packages/contracts/src/usage.ts`
    - `.repos/t3code/apps/web/src/state/usage.ts`
    - `.repos/t3code/apps/server/src/usage/usageAggregation.ts`
    - `.repos/t3code/apps/server/src/usage/UsageService.ts`
  - Acceptance lines
    - In [usage-10.md](usage-10.md): US-11.1, US-11.2, US-11.3, US-11.4, US-11.5, US-11.6, US-11.7, US-11.8, US-11.9, US-11.10
  - Rows that bear on it
    - In [settings-frame-8.md](settings-frame-8.md): SET-17
    - In [projects-settings-9.md](projects-settings-9.md): SS-03
    - In [usage-4.md](usage-4.md): MA-401
    - In [usage-6.md](usage-6.md): AS-6805
    - In [verification-proof-7.md](verification-proof-7.md): AS-2353
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Not in this version

<!-- decisions:out-of-scope US-06, US-07 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **US-06** (feature, Later, chat only, proof: none, the answer is Later) Reset credits · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: The person uses a banked reset credit from the Limits view.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/usage.md`
    - `.repos/t3code/apps/server/src/provider/resetCreditCoordinator.ts`
  - Rows that bear on it
    - In [usage-5.md](usage-5.md): SP-HA-89, SP-HA-291
- **US-07** (feature, Later, chat only, proof: none, the answer is Later) External quota sources · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: Settings add a CLIProxyAPI hub or an HTTP endpoint that reports quota windows.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/usage.md`
    - `.repos/t3code/apps/web/src/components/settings/AddUsageLimitSourceDialog.tsx`
<!-- prettier-ignore-end -->
<!-- decisions:end -->
