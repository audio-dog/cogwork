# Harness setup accounts: the next sections of the area (part 23)

This file continues [harness-setup-accounts.md](harness-setup-accounts.md). It holds the next sections of
that file.

## Many accounts for one Harness

A person can have one account for work and one for home, and select one for each thread.

<!-- decisions:features PS-05 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **PS-05** (feature, In, chat only, proof: scenario) Many accounts for one Harness · Reason: Term proposed: **Harness instance**. Change (2026-12-16): The maintainer rejected "Harness instance". "Instance" already means a running copy of the app. · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-agent-control.md) [2](https://github.com/audio-dog/cogwork/issues/1711#issuecomment-7785113381)
  - In t3code: The person adds a second instance with its own login.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/settings/AddProviderInstanceDialog.tsx`
    - `.repos/t3code/apps/web/src/components/settings/AddProviderInstanceDialog.logic.ts`
    - `.repos/t3code/apps/web/src/components/settings/AddProviderInstanceWizardSteps.tsx`
    - `.repos/t3code/apps/web/src/components/settings/ProviderWizardAuthenticationStep.tsx`
    - `.repos/t3code/apps/web/src/components/settings/ProviderSettingsPanel.tsx`
    - `.repos/t3code/apps/web/src/components/settings/ProviderInstanceCard.tsx`
    - `.repos/t3code/apps/server/src/provider/ProviderInstanceRegistry.ts`
    - `.repos/t3code/apps/server/src/provider/Drivers/CodexHomeLayout.ts`
    - `.repos/t3code/apps/server/src/provider/Drivers/ClaudeHome.ts`
    - `.repos/t3code/apps/server/src/serverSettings.ts`
  - Acceptance lines
    - In [harness-setup-accounts-14.md](harness-setup-accounts-14.md): PS-05.84, PS-05.85, PS-05.86, PS-05.87, PS-05.88, PS-05.89, PS-05.90, PS-05.91, PS-05.92, PS-05.93, PS-05.94, PS-05.95, PS-05.96, PS-05.97, PS-05.98, PS-05.99, PS-05.100, PS-05.101, PS-05.102, PS-05.103, PS-05.104, PS-05.105, PS-05.106, PS-05.107, PS-05.108, PS-05.109, PS-05.1, PS-05.2, PS-05.3, PS-05.4
    - In [harness-setup-accounts-15.md](harness-setup-accounts-15.md): PS-05.5, PS-05.6, PS-05.7, PS-05.8, PS-05.9, PS-05.10, PS-05.11, PS-05.12, PS-05.13, PS-05.14, PS-05.15, PS-05.16, PS-05.17, PS-05.18, PS-05.19, PS-05.20, PS-05.21, PS-05.22, PS-05.23, PS-05.24, PS-05.25, PS-05.26, PS-05.27, PS-05.28, PS-05.29, PS-05.30, PS-05.31, PS-05.32, PS-05.33, PS-05.34, PS-05.35, PS-05.36, PS-05.37, PS-05.38, PS-05.39, PS-05.40, PS-05.41, PS-05.42, PS-05.43, PS-05.44, PS-05.45, PS-05.46, PS-05.47, PS-05.48, PS-05.49, PS-05.50, PS-05.51, PS-05.52, PS-05.53, PS-05.54, PS-05.56, PS-05.57, PS-05.58, PS-05.59, PS-05.60, PS-05.61, PS-05.62, PS-05.63, PS-05.64, PS-05.65, PS-05.66, PS-05.67, PS-05.68, PS-05.69, PS-05.70, PS-05.71, PS-05.72, PS-05.73, PS-05.74, PS-05.75, PS-05.77, PS-05.78, PS-05.79, PS-05.80, PS-05.81, PS-05.82
    - In [harness-setup-accounts-16.md](harness-setup-accounts-16.md): PS-05.83
  - Rows that bear on it
    - In [harness-setup-accounts-16.md](harness-setup-accounts-16.md): HA-01, HA-02, HA-06, HA-07, HA-10, SP-HA-17, SP-HA-19, SP-HA-22, SP-HA-33, SP-HA-34, SP-HA-40, SP-HA-52, SP-HA-53, SP-HA-58, SP-HA-61, SP-HA-62, SP-HA-65, SP-HA-183, SP-HA-184, SP-HA-185, SP-HA-186, SP-HA-187, SP-HA-188, SP-HA-189, SP-HA-190, SP-HA-191, SP-HA-193, SP-HA-194, SP-HA-196
    - In [composer-input-mentions-5.md](composer-input-mentions-5.md): HA-03
    - In [harness-setup-accounts-3.md](harness-setup-accounts-3.md): SP-HA-18, SP-HA-26, SP-HA-7
    - In [harness-setup-accounts-6.md](harness-setup-accounts-6.md): SP-HA-35, SP-HA-36, SP-HA-37, SP-HA-39, SP-HA-252, AS-3507, AS-3508, RD-2112
    - In [harness-setup-accounts-11.md](harness-setup-accounts-11.md): SP-HA-192, SP-HA-203, SP-HA-101, SP-HA-105, SP-HA-200, SP-HA-307
    - In [harness-setup-accounts-17.md](harness-setup-accounts-17.md): SP-HA-197, SP-HA-201, SP-HA-202, SP-HA-205, SP-HA-310, SP-HA-311, SP-HA-10, SP-HA-12, HA-07a, HA-07b, HA-04, HA-12, SET-06, SP-HA-38, SP-HA-204, SP-HA-253, SP-HA-255, SP-HA-256, SP-HA-257, SP-HA-258, SP-HA-265, SP-HA-266, SP-HA-267, SP-HA-268, SP-HA-269, SP-HA-274, SP-HA-275, SP-HA-276, SP-HA-277, SP-HA-279, SP-HA-280, SP-HA-281, SP-HA-284, SP-HA-288
    - In [harness-setup-accounts-13.md](harness-setup-accounts-13.md): HA-11, SP-HA-254, SP-HA-296, SP-HA-298, AS-3526
    - In [harness-setup-accounts-4.md](harness-setup-accounts-4.md): SP-HA-271, SP-HA-3
    - In [harness-setup-accounts-5.md](harness-setup-accounts-5.md): MA-1144, HT-1004, HT-1007
    - In [harness-setup-accounts-18.md](harness-setup-accounts-18.md): SP-HA-303, SP-HA-315, SP-HA-322, SP-HA-323, SP-HA-326, SP-Q401, SP-Q402, SP-Q403, SP-Q413, SP-492, SP-D1, SP-D16, SP-FR-193, SP-FR-266, FS-D5, AM-14, HM-31, HT-1010, HT-1011, HT-1012, HT-1013, HT-1309, MA-110
    - In [harness-setup-accounts-14.md](harness-setup-accounts-14.md): SP-HA-324, AS-3517, AS-3525
    - In [git-workspace-worktrees-16.md](git-workspace-worktrees-16.md): SP-D15
    - In [harness-test-cases-3.md](harness-test-cases-3.md): HC-34
    - In [harness-setup-accounts-19.md](harness-setup-accounts-19.md): MA-111, MA-218, MA-219, MA-220, MA-319, MA-320, MA-335, AS-3510, AS-3511, AS-3512, AS-3516, AS-3519, SP-HA-251, AM-02, AS-3809, AS-3903, AS-4008, AS-3523
    - In [harness-setup-accounts-12.md](harness-setup-accounts-12.md): MA-221, SP-Q411, SP-HA-287
    - In [verification-proof-11.md](verification-proof-11.md): AS-2314, AS-2312
    - In [harness-setup-accounts-9.md](harness-setup-accounts-9.md): HA-08, HA-09
    - In [diffs-files-6.md](diffs-files-6.md): SP-FR-132
    - In [git-guards-5.md](git-guards-5.md): SP-FR-134
    - In [deletion-desktop.md](deletion-desktop.md): MA-328
    - In [harness-test-recordings.md](harness-test-recordings.md): TS-05, MA-101
    - In [harness-test-cases-4.md](harness-test-cases-4.md): AS-7701
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The settings of an account

A person can give an account a name, a colour, a program, arguments and variables.

<!-- decisions:features PS-06 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **PS-06** (feature, In, chat only, proof: scenario) Settings of a Harness account · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-agent-control.md)
  - In t3code: Each instance has a binary path, launch arguments, environment variables (some marked sensitive), and an accent colour.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/settings/ProviderSettingsForm.tsx`
    - `.repos/t3code/apps/web/src/components/settings/ProviderInstanceCard.tsx`
    - `.repos/t3code/apps/web/src/components/settings/ProviderAccentColorPicker.tsx`
    - `.repos/t3code/apps/web/src/components/settings/ProviderSettingsPanel.tsx`
    - `.repos/t3code/apps/web/src/providerInstances.ts`
    - `.repos/t3code/apps/web/src/components/ui/draft-input.tsx`
    - `.repos/t3code/packages/contracts/src/providerInstance.ts`
    - `.repos/t3code/apps/server/src/provider/codexLaunchArgs.ts`
    - `.repos/t3code/apps/server/src/settingsSecrets.ts`
    - `.repos/t3code/apps/server/src/serverSettings.ts`
    - `.repos/t3code/packages/provider-core/src/server/instanceEnvironment.ts`
  - Acceptance lines
    - In [harness-setup-accounts-19.md](harness-setup-accounts-19.md): PS-06.29, PS-06.30, PS-06.31, PS-06.32, PS-06.33, PS-06.34, PS-06.35
    - In [harness-setup-accounts-20.md](harness-setup-accounts-20.md): PS-06.36, PS-06.37, PS-06.38, PS-06.39, PS-06.40, PS-06.41, PS-06.42, PS-06.43, PS-06.44, PS-06.45, PS-06.46, PS-06.47, PS-06.48, PS-06.49, PS-06.50, PS-06.51, PS-06.52, PS-06.53, PS-06.54, PS-06.55, PS-06.56, PS-06.57, PS-06.58, PS-06.59, PS-06.60, PS-06.61, PS-06.1, PS-06.2, PS-06.3, PS-06.4, PS-06.5, PS-06.6, PS-06.7, PS-06.8, PS-06.9, PS-06.10, PS-06.11, PS-06.12, PS-06.13, PS-06.14, PS-06.15, PS-06.16, PS-06.17, PS-06.18, PS-06.19, PS-06.20, PS-06.21, PS-06.22, PS-06.23, PS-06.24, PS-06.25, PS-06.26, PS-06.27, PS-06.28
  - Rows that bear on it
    - In [harness-setup-accounts-17.md](harness-setup-accounts-17.md): HA-04, SET-06, SP-HA-274, SP-HA-277, SP-HA-257, SP-HA-265
    - In [harness-setup-accounts-20.md](harness-setup-accounts-20.md): SP-HA-21, SP-HA-57, SP-HA-59, SP-HA-60, SP-HA-77, SP-HA-78
    - In [harness-setup-accounts-3.md](harness-setup-accounts-3.md): SP-HA-50, HA-13, SP-HA-15
    - In [harness-setup-accounts-21.md](harness-setup-accounts-21.md): SP-HA-79, SP-HA-80, SP-HA-81, SP-HA-82, SP-HA-83, SP-HA-84, SP-HA-85, SP-HA-86, SP-HA-87, SP-HA-195, SP-HA-198, SP-HA-199, SP-HA-120, SP-HA-121, SP-HA-122, SP-HA-123, SP-HA-124, SP-HA-125, SP-HA-130, SP-HA-131, SP-HA-132, SP-HA-133, SP-HA-134, SP-HA-135, SP-HA-136, SP-HA-137, SP-HA-138, SP-HA-143, SP-HA-144, HA-A1, SP-HA-259, SP-HA-260
    - In [harness-setup-accounts-16.md](harness-setup-accounts-16.md): SP-HA-194, HA-06, HA-07, SP-HA-65
    - In [harness-setup-accounts-11.md](harness-setup-accounts-11.md): SP-HA-96
    - In [harness-setup-accounts-19.md](harness-setup-accounts-19.md): SP-HA-251, MA-335, AS-3511
    - In [harness-setup-accounts-4.md](harness-setup-accounts-4.md): SP-HA-286, SP-HA-271
    - In [harness-setup-accounts-22.md](harness-setup-accounts-22.md): SP-HA-292, SP-HA-327, SP-Q404, SP-D13, LO-22, RD-229, MA-749, AS-3513, AS-3514, SP-HA-139, SP-HA-140, SP-HA-141, SP-HA-142, SP-HA-309, AS-6704
    - In [harness-setup-accounts-13.md](harness-setup-accounts-13.md): SP-HA-296
    - In [harness-setup-accounts-18.md](harness-setup-accounts-18.md): SP-HA-303, SP-HA-315, SP-Q413
    - In [harness-setup-accounts-5.md](harness-setup-accounts-5.md): SP-HA-325, MA-1144, SP-D12
    - In [process-rules-3.md](process-rules-3.md): DL-17
    - In [harness-setup-accounts-6.md](harness-setup-accounts-6.md): AS-3508, RD-2112
    - In [harness-setup-accounts-12.md](harness-setup-accounts-12.md): SP-HA-232
    - In [deletion-desktop.md](deletion-desktop.md): MA-328
    - In [harness-test-recordings-3.md](harness-test-recordings-3.md): MA-1110
    - In [deletion-packages.md](deletion-packages.md): AS-7601
    - In [verification-proof-11.md](verification-proof-11.md): AS-2312
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Not in this spec

<!-- decisions:out-of-scope PS-03b -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **PS-03b** (feature, Later, chat only, proof: none, the answer is Later) Codex with a ChatGPT account on a runtime that the app manages · Reason: Host login stays the mode (#1520) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-agent-control.md) [2](https://github.com/audio-dog/cogwork/issues/1520#issuecomment-7568622402)
  - Rows that bear on it
    - In [harness-setup-accounts-10.md](harness-setup-accounts-10.md): CX-06
    - In [harness-setup-accounts-9.md](harness-setup-accounts-9.md): HA-08, HA-08a
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The adapter tickets and TanStack AI

These rows are about the work on the plan: which ticket decides on the pull request to TanStack AI. They
bear on no feature.

<!-- decisions:rows CA-10, CA-19, CA-20 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **CA-10** (decision, shared, proof: none, deferred to #1696) The Claude Code commits of the change are then code that Cogwork does not run: [Open the pull request for the live turn against TanStack AI](https://github.com/audio-dog/cogwork/issues/1696) decides if they stay in the pull request. · Sources: [1](https://github.com/audio-dog/cogwork/issues/1697#issuecomment-7567036238)
- **CA-19** (decision, shared, proof: none, a scope rule for #1520 and the Cursor ticket) So [Prototype the Codex adapter on codex app-server with the live turn](https://github.com/audio-dog/cogwork/issues/1520) must report which patches its adapter needs. The same applies to the Cursor ticket. · Reason: If the Codex adapter reads its lines from `sandbox.process.spawn`, as the Claude probe does, the `@tanstack/ai-sandbox` patch goes away for each Harness [I]. · Sources: [1](https://github.com/audio-dog/cogwork/issues/1697#issuecomment-7567309166)
- **CA-20** (decision, shared, proof: none, deferred to #1696) [Open the pull request for the live turn against TanStack AI](https://github.com/audio-dog/cogwork/issues/1696) owns the contents of the pull request, so it owns this decision. · Reason: Can the two patches that stay become smaller, or go away? Not tested. · Sources: [1](https://github.com/audio-dog/cogwork/issues/1697#issuecomment-7567309166)
<!-- prettier-ignore-end -->
<!-- decisions:end -->
