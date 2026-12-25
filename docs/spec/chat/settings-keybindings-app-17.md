# Settings keybindings app: the next sections of the area (part 17)

This file continues [settings-keybindings-app.md](settings-keybindings-app.md). It holds the next
sections of that file.

## About page and the `cogwork` command

A person reads the version of the app and installs the command line tool.

<!-- decisions:features ST-29 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **ST-29** (feature, In, chat only, proof: scenario) Install the `cogwork` command from Settings (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: About → "t3 command" installs the CLI and adds it to PATH (desktop).
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/settings/CliCommandSettingsRow.tsx`
    - `.repos/t3code/apps/web/src/components/settings/AboutVersionTitle.tsx`
    - `.repos/t3code/apps/web/src/components/settings/SettingsPanels.tsx`
    - `.repos/t3code/apps/web/src/state/desktopCliCommand.ts`
    - `.repos/t3code/apps/desktop/src/ipc/methods/cliCommand.ts`
    - `.repos/t3code/apps/desktop/src/app/DesktopCliCommand.ts`
    - `.repos/t3code/apps/desktop/src/app/DesktopCliShim.ts`
    - `.repos/t3code/packages/shared/src/shell.ts`
  - Acceptance lines
    - In [settings-keybindings-app-15.md](settings-keybindings-app-15.md): ST-29.1, ST-29.2, ST-29.3, ST-29.4, ST-29.5, ST-29.6, ST-29.7, ST-29.8, ST-29.9, ST-29.10, ST-29.11, ST-29.12, ST-29.13, ST-29.14, ST-29.15, ST-29.16, ST-29.17, ST-29.18, ST-29.19, ST-29.20, ST-29.21, ST-29.22, ST-29.23, ST-29.24, ST-29.25, ST-29.26, ST-29.27, ST-29.28, ST-29.29, ST-29.30, ST-29.31, ST-29.32, ST-29.33, ST-29.34, ST-29.35
  - Rows that bear on it
    - In [harness-setup-accounts-8.md](harness-setup-accounts-8.md): SP-AB-3, SP-AB-13
    - In [settings-keybindings-app-15.md](settings-keybindings-app-15.md): SP-AB-8, SP-AB-9, SP-AB-10, SP-AB-11, SP-AB-2, SP-AB-4
    - In [process-rules-2.md](process-rules-2.md): CS-06
    - In [settings-keybindings-app-16.md](settings-keybindings-app-16.md): SP-AB-5, SP-AB-6, SP-AB-7, SP-AB-12, SP-AB-16, SP-AB-17, SP-AB-18, SP-AB-19, SP-AB-20, SP-AB-21, SP-AB-22, SP-AB-23, SP-AB-24, SP-AB-25, SP-AB-27, SP-AB-29, SP-AB-30, SP-AB-31, SP-AB-33, SP-AB-34, LO-1, LO-52, RD-2106, AS-3415, AS-3416, AS-3417
    - In [deletion-desktop.md](deletion-desktop.md): MA-328
    - In [verification-proof-12.md](verification-proof-12.md): AS-2335
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Rows that no feature builds

A later row replaced these rows. Their words name it.

<!-- decisions:rows SP-KB-71, SP-KB-72 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **SP-KB-71** (prototype item, state, shared, proof: none, replaced by SP-KB-Q1) Replaced by SP-KB-Q1. Setting: NS-rule · Reason: `KL:164-167`, `:590-606` (`D:82`, `:218-221`) W Serves: PJ-08 · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/research/settings-pages-catalog-keybindings-new-row-sp-kb-98-to-sp-kb-74.md)
- **SP-KB-72** (prototype item, state, shared, proof: none, replaced by SP-KB-Q1) Replaced by SP-KB-Q1. Setting: NS-rule · Reason: same W Serves: PJ-08 · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/research/settings-pages-catalog-keybindings-new-row-sp-kb-98-to-sp-kb-74.md)
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Not in this build

These features of the subject have a different answer than In.

<!-- decisions:out-of-scope ST-14b, ST-15, ST-16, ST-17, ST-18, ST-19 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **ST-14b** (feature, Later, chat only, proof: none, the answer is Later) Update of the desktop app; tracks; release notes · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: One Update button in the sidebar updates providers, servers, and the desktop app. A Stable or Nightly track. Release notes. Changed: I found no tray icon. `desk/` has no `Tray` use (S, search). Updates are in the menu and the sidebar only.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/updating.md`
    - `.repos/t3code/apps/web/src/components/sidebar/UpdateEverythingDialog.tsx`
  - Rows that bear on it
    - In [settings-keybindings-app-16.md](settings-keybindings-app-16.md): SP-AB-29, SP-AB-31, AS-7208
    - In [settings-keybindings-app-15.md](settings-keybindings-app-15.md): AS-3402
- **ST-15** (feature, Later, chat only, proof: none, the answer is Later) Maintenance · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: Background activity profile (Balanced, Performance, Battery saver), reclaim database space, and retention for captures and logs.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/diagnostics.md`
    - `.repos/t3code/apps/web/src/routes/_chat.settings.maintenance.tsx`
  - Rows that bear on it
    - In [harness-setup-options-3.md](harness-setup-options-3.md): SP-HA-294
- **ST-16** (feature, Later, chat only, proof: none, the answer is Later) Diagnostics · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: Live server logs, trace spans, CPU and memory history, child processes with stop controls, and export to OpenTelemetry. `t3 trace summary` on the host.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/diagnostics.md`
    - `.repos/t3code/apps/web/src/components/settings/DiagnosticsSettings.tsx`
- **ST-17** (feature, Later, chat only, proof: none, the answer is Later) Telemetry and agent feedback · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: Product usage events go to t3code unless the person opts out. Agent feedback (Labs) lets an agent send a bug report after the person approves a card.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/telemetry.md`
    - `.repos/t3code/apps/web/src/components/chat/FeedbackRequestCard.tsx`
  - Rows that bear on it
    - In [settings-keybindings-app-16.md](settings-keybindings-app-16.md): LO-52
    - In [harness-setup-accounts-9.md](harness-setup-accounts-9.md): AS-3501
- **ST-18** (feature, Later, chat only, proof: none, the answer is Later) Quit and close behaviour · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: Quit needs a hold of 1.2 seconds or two presses. A setting changes it.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/keybindings.md`
    - `.repos/t3code/apps/web/src/components/QuitHoldOverlay.tsx`
  - Rows that bear on it
    - In [out-of-scope-groups-2.md](out-of-scope-groups-2.md): AS-6901
- **ST-19** (feature, Later, chat only, proof: none, the answer is Later) Labs page · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: Switches for features that are not final: Workflows, guest links, linked environments, suggested prompt, and more.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/workflows.md`
    - `.repos/t3code/apps/web/src/components/settings/LabsSettingsPanel.tsx`
<!-- prettier-ignore-end -->
<!-- decisions:end -->
