# The Harnesses, their setup, and their accounts

A thread needs a Harness that is installed and signed in. This area is how a person gets there and stays
there. It has the page Harnesses of Settings, which shows the state of each Harness, and the Welcome page
for the first start. It has the install and the sign-in, and the banner in a thread when they are not
done. It also has the accounts of a Harness: a person can add a second one, and each one has its own
settings. The versions of the CLIs, the model lists and the usage page are in other areas.

The words are those of the glossaries. A **Harness account** is one sign-in of one Harness on this
machine, with its label and its settings. The app says "account".

## The page Harnesses

The page is the one place where a person sees if each Harness can work, and what is wrong when it
cannot.

<!-- decisions:features PS-01 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **PS-01** (feature, In, chat only, proof: scenario) Settings page with each Harness and its status · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-agent-control.md)
  - In t3code: A page lists each provider with its status. The person enables, disables, and refreshes it.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/settings/ProviderSettingsPanel.tsx`
    - `.repos/t3code/apps/web/src/components/settings/ProviderInstanceCard.tsx`
    - `.repos/t3code/apps/web/src/components/settings/providerStatus.ts`
    - `.repos/t3code/apps/web/src/hooks/useRelativeTimeState.ts`
    - `.repos/t3code/apps/server/src/provider/ProviderRegistry.ts`
    - `.repos/t3code/apps/server/src/provider/ClaudeProvider.ts`
    - `.repos/t3code/apps/server/src/provider/CodexProvider.ts`
    - `.repos/t3code/packages/provider-cursor/src/server/status.ts`
  - Acceptance lines
    - In [harness-setup-accounts-2.md](harness-setup-accounts-2.md): PS-01.1, PS-01.2, PS-01.3, PS-01.4, PS-01.5, PS-01.6, PS-01.7, PS-01.8, PS-01.9, PS-01.10, PS-01.11, PS-01.12, PS-01.13, PS-01.14, PS-01.15, PS-01.16, PS-01.17, PS-01.18, PS-01.19, PS-01.20, PS-01.21, PS-01.22, PS-01.23, PS-01.24, PS-01.25, PS-01.26, PS-01.27, PS-01.28, PS-01.29, PS-01.30, PS-01.31, PS-01.32, PS-01.33, PS-01.34, PS-01.35, PS-01.61, PS-01.62, PS-01.63, PS-01.64, PS-01.65, PS-01.66, PS-01.67, PS-01.68, PS-01.69, PS-01.70, PS-01.71, PS-01.36, PS-01.37, PS-01.38, PS-01.39, PS-01.40, PS-01.41, PS-01.42, PS-01.43, PS-01.44, PS-01.45, PS-01.46, PS-01.47, PS-01.48, PS-01.49, PS-01.50, PS-01.51, PS-01.52, PS-01.53, PS-01.54, PS-01.55, PS-01.56, PS-01.57, PS-01.58, PS-01.59
    - In [harness-setup-accounts-3.md](harness-setup-accounts-3.md): PS-01.60
  - Rows that bear on it
    - In [harness-setup-accounts-3.md](harness-setup-accounts-3.md): HA-13, HA-14, SP-HA-18, SP-HA-20, SP-HA-25, SP-HA-26, SP-HA-27, SP-HA-28, SP-HA-29, SP-HA-30, SP-HA-49, SP-HA-50, SP-HA-51, SP-HA-54, SP-HA-66, SP-HA-67, SP-HA-68, SP-HA-304, SP-HA-1, SP-HA-4, SP-HA-6, SP-HA-7, SP-HA-8, SP-HA-9, SP-HA-15, SP-HA-16, SP-HA-272, SP-Q406, HA-18
    - In [harness-setup-accounts-4.md](harness-setup-accounts-4.md): SP-Q407, SP-HA-2, SP-HA-3, SP-HA-5, SP-HA-11, SP-HA-31, SP-HA-32, SP-HA-70, SP-HA-71, SP-HA-72, SP-HA-73, SP-HA-74, SP-HA-75, SP-HA-76, SP-HA-119, SP-HA-217, SP-HA-218, SP-HA-219, SP-HA-220, SP-HA-243, SP-HA-244, SP-HA-245, SP-HA-246, SP-HA-247, SP-HA-248, SP-HA-249, SP-HA-270, SP-HA-271, SP-HA-273, SP-HA-278, SP-HA-282, SP-HA-286, SP-HA-289
    - In [harness-setup-accounts-5.md](harness-setup-accounts-5.md): SP-HA-290, SP-HA-295, SP-HA-299, SP-HA-313, SP-HA-316, SP-HA-325, SP-HA-329, SP-Q400, SP-Q405, SP-Q408, SP-Q414, SP-D8, SP-D12, LO-17, LO-19, LO-21, MA-1144, CA-03, HA-20, HT-1002, HT-1003, HT-1004, HT-1007, MA-103, MA-104, MA-243
    - In [harness-test-cases-3.md](harness-test-cases-3.md): HC-31
    - In [harness-setup-accounts-6.md](harness-setup-accounts-6.md): MA-333, MA-755, RD-507, RD-534, RD-702, RD-703, RD-919, RD-1504, RD-1602, RD-1603, RD-2112, AS-3507, AS-3508, AS-3509, AS-3518, AS-3520, SP-HA-35, SP-HA-36, SP-HA-37, SP-HA-39, SP-HA-252, SP-HA-240, SP-HA-321, SP-HA-328, NW-07
    - In [verification-proof-11.md](verification-proof-11.md): AS-2314, MA-1313
    - In [harness-setup-accounts-7.md](harness-setup-accounts-7.md): MA-227, MA-228, RD-113, RD-310, RD-403, RD-537, RD-657, RD-820, RD-825, RD-2014, AS-5204
    - In [deletion-desktop.md](deletion-desktop.md): MA-328, MA-305
    - In [process-rules-3.md](process-rules-3.md): DL-01
    - In [harness-test-cases-4.md](harness-test-cases-4.md): AS-7701
    - In [harness-test-recordings.md](harness-test-recordings.md): MA-101
    - In [verification-proof-13.md](verification-proof-13.md): AS-2355
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The Welcome page

The first start of the app has no agent that is ready. The page takes a person from there to the first
thread. It has no UI prototype, so its lines come from the UI of t3code (CD-04).

<!-- decisions:features PS-02 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **PS-02** (feature, In, chat only, proof: scenario) Welcome page with setup steps · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-agent-control.md)
  - In t3code: First run finds installed agents, helps the person install and sign in, and starts when one agent is ready.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/welcome-page.md`
    - `.repos/t3code/apps/web/src/components/onboarding/WelcomePage.tsx`
    - `.repos/t3code/apps/web/src/components/onboarding/WelcomeAgentSetup.tsx`
    - `.repos/t3code/apps/web/src/components/onboarding/FirstRunGate.tsx`
    - `.repos/t3code/apps/web/src/onboarding/firstRun.logic.ts`
    - `.repos/t3code/apps/web/src/onboarding/firstRun.ts`
    - `.repos/t3code/apps/web/src/onboarding/welcomePage.logic.ts`
    - `.repos/t3code/apps/web/src/onboarding/welcomeSetup.logic.ts`
    - `.repos/t3code/apps/web/src/onboarding/providerReadiness.logic.ts`
    - `.repos/t3code/apps/web/src/components/settings/CliCommandSettingsRow.tsx`
    - `.repos/t3code/packages/shared/src/vendorCliInstall.ts`
  - Acceptance lines
    - In [harness-setup-accounts-7.md](harness-setup-accounts-7.md): PS-02.45, PS-02.46, PS-02.47, PS-02.48, PS-02.49, PS-02.50, PS-02.51, PS-02.52, PS-02.53, PS-02.54, PS-02.55, PS-02.56, PS-02.57, PS-02.58, PS-02.59, PS-02.1, PS-02.2, PS-02.3, PS-02.4, PS-02.5, PS-02.6, PS-02.7, PS-02.8, PS-02.9
    - In [harness-setup-accounts-8.md](harness-setup-accounts-8.md): PS-02.10, PS-02.11, PS-02.12, PS-02.13, PS-02.14, PS-02.15, PS-02.16, PS-02.17, PS-02.18, PS-02.19, PS-02.20, PS-02.21, PS-02.22, PS-02.23, PS-02.24, PS-02.25, PS-02.26, PS-02.27, PS-02.28, PS-02.29, PS-02.30, PS-02.31, PS-02.32, PS-02.33, PS-02.34, PS-02.35, PS-02.36, PS-02.37, PS-02.38, PS-02.39, PS-02.40, PS-02.41, PS-02.42, PS-02.43, PS-02.44
  - Rows that bear on it
    - In [harness-setup-accounts-8.md](harness-setup-accounts-8.md): SP-AB-3, SP-AB-13
    - In [harness-setup-accounts-9.md](harness-setup-accounts-9.md): SP-AB-14, SP-AB-26, SP-AB-28, SP-Q312, HA-08, HA-08a, HA-09, MA-212, MA-244, MA-245, AS-3501, AS-3502, AS-3503, AS-3504, AS-3505, SP-AB-15, AS-3601, AS-3524
    - In [diffs-files-3.md](diffs-files-3.md): CD-04
    - In [harness-setup-accounts-5.md](harness-setup-accounts-5.md): CA-03
    - In [harness-setup-accounts-4.md](harness-setup-accounts-4.md): SP-HA-286, SP-HA-282
    - In [verification-proof-11.md](verification-proof-11.md): AS-2331
    - In [harness-setup-accounts-6.md](harness-setup-accounts-6.md): SP-HA-35, SP-HA-252
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Install and sign in

A person sets up a Harness in the app, and does not need a terminal.

<!-- decisions:features PS-03 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **PS-03** (feature, In, chat only, proof: scenario) Install and sign in from the app · Reason: Claude Code, Codex, Cursor. Now richer in t3code · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-agent-control.md)
  - In t3code: Codex: ChatGPT sign-in with a runtime that t3code manages. Claude Code: a setup terminal runs the vendor installer. Cursor SDK: browser sign-in or `CURSOR_API_KEY`. Changed: See special item 3. The row is stale for Claude and Codex. Changed: See section 2.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/settings/ProviderAuthenticationSection.tsx`
    - `.repos/t3code/apps/web/src/components/settings/ProviderSetupSection.tsx`
    - `.repos/t3code/apps/web/src/components/settings/ProviderWizardAuthenticationStep.tsx`
    - `.repos/t3code/apps/server/src/provider/ProviderAuthService.ts`
    - `.repos/t3code/packages/provider-core/src/server/providerAuthFlow.ts`
    - `.repos/t3code/apps/server/src/provider/ClaudeAuth.ts`
    - `.repos/t3code/apps/server/src/provider/CodexCliAuth.ts`
    - `.repos/t3code/packages/provider-cursor/src/server/auth.ts`
    - `.repos/t3code/packages/provider-cursor/src/server/credentialStore.ts`
    - `.repos/t3code/apps/server/src/provider/VendorCliInstallation.ts`
    - `.repos/t3code/packages/shared/src/vendorCliInstall.ts`
  - Acceptance lines
    - In [harness-setup-accounts-9.md](harness-setup-accounts-9.md): PS-03.75, PS-03.76, PS-03.77, PS-03.78, PS-03.79, PS-03.80, PS-03.81, PS-03.82, PS-03.83, PS-03.84
    - In [harness-setup-accounts-10.md](harness-setup-accounts-10.md): PS-03.1, PS-03.2, PS-03.3, PS-03.4, PS-03.5, PS-03.6, PS-03.7, PS-03.8, PS-03.9, PS-03.10, PS-03.11, PS-03.12, PS-03.13, PS-03.14, PS-03.15, PS-03.16, PS-03.17, PS-03.18, PS-03.19, PS-03.20, PS-03.21, PS-03.22, PS-03.23, PS-03.24, PS-03.25, PS-03.26, PS-03.27, PS-03.29, PS-03.30, PS-03.31, PS-03.32, PS-03.33, PS-03.34, PS-03.35, PS-03.36, PS-03.37, PS-03.38, PS-03.39, PS-03.40, PS-03.41, PS-03.42, PS-03.43, PS-03.44, PS-03.45, PS-03.46, PS-03.47, PS-03.48, PS-03.49, PS-03.50, PS-03.51, PS-03.52, PS-03.53, PS-03.54, PS-03.55, PS-03.56, PS-03.57, PS-03.58, PS-03.59, PS-03.60, PS-03.61, PS-03.62, PS-03.63, PS-03.64, PS-03.65, PS-03.66, PS-03.67, PS-03.68, PS-03.69, PS-03.70, PS-03.71, PS-03.72, PS-03.73, PS-03.74
  - Rows that bear on it
    - In [harness-setup-accounts-9.md](harness-setup-accounts-9.md): HA-08, HA-08a, HA-09, MA-212, MA-244, MA-245, AS-3504, AS-3505
    - In [harness-setup-accounts-10.md](harness-setup-accounts-10.md): CX-06
    - In [harness-setup-accounts-11.md](harness-setup-accounts-11.md): CU-06, CA-02, CA-11, SP-HA-63, SP-HA-64, SP-HA-192, SP-HA-200, SP-HA-203, SP-HA-206, SP-HA-207, SP-HA-208, SP-HA-305, SP-HA-306, SP-HA-307, SP-HA-308, SP-HA-92, SP-HA-93, SP-HA-94, SP-HA-95, SP-HA-96, SP-HA-97, SP-HA-98, SP-HA-99, SP-HA-100, SP-HA-101, SP-HA-102, SP-HA-103, SP-HA-104, SP-HA-105, SP-HA-106, SP-HA-107
    - In [harness-setup-accounts-4.md](harness-setup-accounts-4.md): SP-HA-71, SP-HA-278, SP-HA-286, SP-HA-271, SP-HA-244
    - In [harness-setup-accounts-12.md](harness-setup-accounts-12.md): SP-HA-108, SP-HA-109, SP-HA-110, SP-HA-111, SP-HA-112, SP-HA-113, SP-HA-114, SP-HA-115, SP-HA-116, SP-HA-117, SP-HA-118, SP-HA-287, SP-Q411, SP-Q412, MA-205, MA-321, MA-221, LO-18, SP-HA-227, SP-HA-230, SP-HA-231, SP-HA-232, SP-HA-233, SP-HA-234, SP-HA-235, SP-HA-236, SP-HA-237, SP-HA-238, SP-HA-239, SP-HA-241
    - In [harness-setup-accounts-3.md](harness-setup-accounts-3.md): HA-14
    - In [harness-setup-accounts-5.md](harness-setup-accounts-5.md): MA-104, SP-HA-329, SP-Q405, SP-D12, LO-17, MA-1144, CA-03, HT-1007, MA-243
    - In [harness-setup-accounts-6.md](harness-setup-accounts-6.md): SP-HA-240, SP-HA-321, AS-3508, RD-2112
    - In [harness-setup-accounts-13.md](harness-setup-accounts-13.md): SP-HA-242, SP-HA-283, SP-HA-285, SP-HA-296, SP-HA-298, SP-HA-317, SP-HA-318, HT-1014, RD-1904, AS-3506, AS-3521, AS-3522, AS-3526
    - In [harness-test-cases-3.md](harness-test-cases-3.md): HC-35
    - In [verification-proof-11.md](verification-proof-11.md): AS-2331
    - In [deletion-desktop.md](deletion-desktop.md): MA-328
    - In [harness-test-recordings.md](harness-test-recordings.md): TS-05
    - In [harness-test-cases-4.md](harness-test-cases-4.md): AS-7701
    - In [harness-test-recordings-3.md](harness-test-recordings-3.md): CU-01
    - In [verification-proof-13.md](verification-proof-13.md): AS-2355
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## A Harness that is not ready

A person can be in a thread, or away from the app, when a Harness is not ready. This feature tells the
person and gives the way to correct it.

<!-- decisions:features PS-04 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **PS-04** (feature, In, chat only, proof: scenario) Banner in the thread when the Harness is not ready · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-agent-control.md)
  - In t3code: A banner in the thread says when the provider is not ready. Changed: The banner has "Set up X". It opens the Welcome page with the setup started.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/chat/ProviderStatusBanner.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ChatBannerLane.tsx`
    - `.repos/t3code/apps/web/src/components/ChatView.tsx`
    - `.repos/t3code/apps/web/src/onboarding/welcomePage.logic.ts`
    - `.repos/t3code/apps/web/src/components/onboarding/WelcomePage.tsx`
    - `.repos/t3code/apps/web/src/components/onboarding/WelcomeAgentSetup.tsx`
    - `.repos/t3code/apps/web/src/routes/welcome.tsx`
  - Acceptance lines
    - In [harness-setup-accounts-13.md](harness-setup-accounts-13.md): PS-04.18, PS-04.19, PS-04.20, PS-04.21, PS-04.1, PS-04.2, PS-04.3, PS-04.4, PS-04.5, PS-04.6, PS-04.7, PS-04.8, PS-04.9, PS-04.10, PS-04.11, PS-04.12, PS-04.13, PS-04.14, PS-04.15, PS-04.16, PS-04.17
  - Rows that bear on it
    - In [harness-setup-accounts-3.md](harness-setup-accounts-3.md): HA-13
    - In [harness-setup-accounts-13.md](harness-setup-accounts-13.md): HA-15, HA-11, SP-HA-254, NW-04
    - In [diffs-rewind-toolbar-5.md](diffs-rewind-toolbar-5.md): LP-265
    - In [harness-setup-accounts-4.md](harness-setup-accounts-4.md): SP-HA-246
    - In [harness-setup-accounts-6.md](harness-setup-accounts-6.md): SP-HA-328, NW-07, AS-3518
    - In [git-branches-commit-3.md](git-branches-commit-3.md): NW-06
    - In [harness-setup-accounts-14.md](harness-setup-accounts-14.md): HT-1015, CA-12, MA-719, MA-720, AS-3517, SP-HA-324, MA-610, RD-638, RD-819, RD-929, AS-7103, AS-3525
    - In [harness-test-cases-3.md](harness-test-cases-3.md): HC-31
    - In [harness-setup-accounts-7.md](harness-setup-accounts-7.md): AS-5204
    - In [harness-test-recordings.md](harness-test-recordings.md): MA-101
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The next sections

The sections that come after this point are in these files:

- [harness-setup-accounts-23.md](harness-setup-accounts-23.md)
