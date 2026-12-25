# Settings: the keybindings, the desktop menu, the `cogwork` command and the updates

This area is about the parts of the app that a person controls from outside a thread. A person sees each
command of the app with its key, and gives a command a new key. The desktop menu and the zoom belong to
the window. The page About has the facts of the app and the `cogwork` command for a terminal. A person
also brings the installed Harness CLIs up to date with one click.

The button that opens `keybindings.jsonc`, the command palette and the agent Tool for the settings are in
the file of the frame of Settings. The row "Welcome page" of the page About is in the file of the Harness
accounts. Each App command has its lines with the feature that it runs.

## Keybindings page

A person finds the key of a command, changes it, and sets when it works. The same rules decide which
command a key press runs in the full app.

<!-- decisions:features ST-03 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **ST-03** (feature, In, chat only, proof: scenario) Keybindings page · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: A page lists each command and its shortcut. The person changes or removes a shortcut. `keybindings.json` has `when` conditions.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/keybindings.md`
    - `.repos/t3code/apps/web/src/components/settings/KeybindingsSettings.tsx`
    - `.repos/t3code/apps/web/src/components/settings/KeybindingsSettings.logic.ts`
    - `.repos/t3code/apps/web/src/components/settings/settingsSearch.ts`
    - `.repos/t3code/apps/web/src/keybindings.ts`
    - `.repos/t3code/apps/web/src/keyboardLayout.ts`
    - `.repos/t3code/packages/contracts/src/keybindings.ts`
    - `.repos/t3code/packages/shared/src/keybindings.ts`
    - `.repos/t3code/apps/server/src/keybindings.ts`
    - `.repos/t3code/apps/web/src/shortcuts/dispatcher.ts`
  - Acceptance lines
    - In [settings-keybindings-app-2.md](settings-keybindings-app-2.md): ST-03.1, ST-03.2, ST-03.3, ST-03.4, ST-03.5, ST-03.6, ST-03.7, ST-03.8, ST-03.9, ST-03.10, ST-03.11, ST-03.12, ST-03.13, ST-03.14, ST-03.15, ST-03.16, ST-03.17, ST-03.18, ST-03.19, ST-03.20, ST-03.21, ST-03.22, ST-03.23, ST-03.24, ST-03.25, ST-03.26, ST-03.27, ST-03.28, ST-03.29, ST-03.30, ST-03.31, ST-03.32, ST-03.33, ST-03.34, ST-03.35, ST-03.36, ST-03.37, ST-03.38, ST-03.39, ST-03.40, ST-03.289, ST-03.290, ST-03.291, ST-03.292, ST-03.293, ST-03.294, ST-03.295, ST-03.296, ST-03.297, ST-03.298, ST-03.299, ST-03.300, ST-03.301, ST-03.302, ST-03.303, ST-03.304, ST-03.305, ST-03.306, ST-03.307, ST-03.308, ST-03.309, ST-03.310, ST-03.311, ST-03.312, ST-03.313, ST-03.314, ST-03.315, ST-03.316, ST-03.317, ST-03.318
    - In [settings-keybindings-app-3.md](settings-keybindings-app-3.md): ST-03.319, ST-03.41, ST-03.42, ST-03.43, ST-03.44, ST-03.45, ST-03.46, ST-03.47, ST-03.48, ST-03.49, ST-03.50, ST-03.51, ST-03.52, ST-03.53, ST-03.54, ST-03.55, ST-03.56, ST-03.57, ST-03.58, ST-03.59, ST-03.60, ST-03.61, ST-03.62, ST-03.63, ST-03.64, ST-03.65, ST-03.66, ST-03.67, ST-03.68, ST-03.69, ST-03.70, ST-03.71, ST-03.72, ST-03.73, ST-03.74, ST-03.75, ST-03.76, ST-03.77, ST-03.78, ST-03.79, ST-03.80, ST-03.81, ST-03.82, ST-03.83, ST-03.84, ST-03.85, ST-03.86, ST-03.87, ST-03.88, ST-03.89, ST-03.90, ST-03.91, ST-03.92, ST-03.93, ST-03.94, ST-03.95, ST-03.96, ST-03.97, ST-03.98, ST-03.99, ST-03.100, ST-03.101, ST-03.102, ST-03.103, ST-03.104, ST-03.105, ST-03.106, ST-03.107, ST-03.108, ST-03.109, ST-03.110, ST-03.111, ST-03.112, ST-03.113, ST-03.114
    - In [settings-keybindings-app-4.md](settings-keybindings-app-4.md): ST-03.115, ST-03.116, ST-03.117, ST-03.118, ST-03.119, ST-03.120, ST-03.121, ST-03.122, ST-03.123, ST-03.124, ST-03.125, ST-03.126, ST-03.127, ST-03.128, ST-03.129, ST-03.130, ST-03.131, ST-03.132, ST-03.133, ST-03.134, ST-03.135, ST-03.136, ST-03.137, ST-03.138, ST-03.139, ST-03.140, ST-03.141, ST-03.142, ST-03.143, ST-03.144, ST-03.145, ST-03.146, ST-03.147, ST-03.148, ST-03.149, ST-03.150, ST-03.151, ST-03.152, ST-03.153, ST-03.154, ST-03.155, ST-03.156, ST-03.157, ST-03.158, ST-03.159, ST-03.160, ST-03.161, ST-03.162, ST-03.163, ST-03.164, ST-03.165, ST-03.166, ST-03.167, ST-03.168, ST-03.169, ST-03.170, ST-03.171, ST-03.172, ST-03.173, ST-03.174, ST-03.175, ST-03.176, ST-03.177, ST-03.178, ST-03.179, ST-03.180, ST-03.181, ST-03.182, ST-03.183, ST-03.184, ST-03.185
    - In [settings-keybindings-app-5.md](settings-keybindings-app-5.md): ST-03.186, ST-03.187, ST-03.188, ST-03.189, ST-03.190, ST-03.191, ST-03.192, ST-03.193, ST-03.194, ST-03.195, ST-03.196, ST-03.197, ST-03.198, ST-03.199, ST-03.200, ST-03.201, ST-03.202, ST-03.203, ST-03.204, ST-03.205, ST-03.206, ST-03.207, ST-03.208, ST-03.209, ST-03.210, ST-03.211, ST-03.212, ST-03.213, ST-03.214, ST-03.215, ST-03.216, ST-03.217, ST-03.218, ST-03.219, ST-03.220, ST-03.221, ST-03.222, ST-03.223, ST-03.224, ST-03.225, ST-03.226, ST-03.227, ST-03.228, ST-03.229, ST-03.230, ST-03.231, ST-03.232, ST-03.233, ST-03.234, ST-03.235, ST-03.236, ST-03.237, ST-03.238, ST-03.239, ST-03.240, ST-03.241, ST-03.242, ST-03.243, ST-03.244, ST-03.245, ST-03.246, ST-03.247, ST-03.248, ST-03.249, ST-03.250, ST-03.251, ST-03.252, ST-03.253, ST-03.254, ST-03.255, ST-03.256, ST-03.257
    - In [settings-keybindings-app-6.md](settings-keybindings-app-6.md): ST-03.258, ST-03.259, ST-03.260, ST-03.261, ST-03.262, ST-03.263, ST-03.264, ST-03.265, ST-03.266, ST-03.267, ST-03.268, ST-03.269, ST-03.270, ST-03.271, ST-03.272, ST-03.273, ST-03.274, ST-03.275, ST-03.276, ST-03.277, ST-03.278, ST-03.279, ST-03.280, ST-03.281, ST-03.282, ST-03.283, ST-03.284, ST-03.285, ST-03.286, ST-03.287
  - Rows that bear on it
    - In [settings-frame-17.md](settings-frame-17.md): SET-11, WR-Q11, AS-3203
    - In [settings-frame-12.md](settings-frame-12.md): SET-12, SP-FR-140
    - In [settings-keybindings-app-6.md](settings-keybindings-app-6.md): SP-KB-1, SP-KB-7, SP-KB-8, SP-KB-9, SP-KB-10, SP-KB-11, SP-KB-15, SP-KB-16, SP-KB-18, SP-KB-19, SP-KB-20, SP-KB-21, SP-KB-22, SP-KB-23, SP-KB-25, SP-KB-26, SP-KB-27, SP-KB-28, SP-KB-29
    - In [projects-add-16.md](projects-add-16.md): SP-KB-24, SP-KB-103, SP-KB-34, SP-KB-73, SP-KB-74
    - In [settings-keybindings-app-7.md](settings-keybindings-app-7.md): SP-KB-30, SP-KB-31, SP-KB-32, SP-KB-33, SP-KB-35, SP-KB-36, SP-KB-37, SP-KB-38, SP-KB-39, SP-KB-40, SP-KB-41, SP-KB-43, SP-KB-44, SP-KB-45, SP-KB-47, SP-KB-48, SP-KB-49, SP-KB-50, SP-KB-51, SP-KB-52, SP-KB-53, SP-KB-54, SP-KB-55, SP-KB-57, SP-KB-58, SP-KB-59, SP-KB-60, SP-KB-61, SP-KB-62, SP-KB-63
    - In [settings-keybindings-app-8.md](settings-keybindings-app-8.md): SP-KB-64, SP-KB-65, SP-KB-66, SP-KB-67, SP-KB-69, SP-KB-70, SP-KB-75, SP-KB-76, SP-KB-77, SP-KB-78, SP-KB-79, SP-KB-80, SP-KB-81, SP-KB-82, SP-KB-84, SP-KB-85, SP-KB-86, SP-KB-87, SP-KB-88, SP-KB-89, SP-KB-90, SP-KB-91, SP-KB-92, SP-KB-93, SP-KB-94, SP-KB-95, SP-KB-98
    - In [projects-add-18.md](projects-add-18.md): SP-KB-68, SP-KB-210, SP-KB-219, SP-KB-316, SP-KB-338, SP-KB-Q1, SP-Q504, SP-Q510, SP-D3, SP-KB-220
    - In [settings-keybindings-app-9.md](settings-keybindings-app-9.md): SP-KB-99, SP-KB-100, SP-KB-101, SP-KB-102, SP-KB-104, SP-KB-105, SP-KB-106, SP-KB-107, SP-KB-108, SP-KB-109, SP-KB-110, SP-KB-112, SP-KB-113, SP-KB-114, SP-KB-115, SP-KB-321, SP-KB-322, SP-KB-323, SP-KB-324, SP-KB-325, SP-KB-2, SP-KB-3, SP-KB-17, SP-KB-42, SP-KB-46, SP-KB-56, SP-KB-83, SP-KB-96
    - In [projects-settings-5.md](projects-settings-5.md): SP-D2, SP-KB-6, SP-KB-300, SET-14
    - In [settings-keybindings-app-10.md](settings-keybindings-app-10.md): SP-KB-97, SP-KB-200, SP-KB-202, SP-KB-205, SP-KB-206, SP-KB-207, SP-KB-211, SP-KB-212, SP-KB-213, SP-KB-214, SP-KB-215, SP-KB-218, SP-KB-221, SP-KB-223, SP-KB-225, SP-KB-226, SP-KB-227, SP-KB-228, SP-KB-229, SP-KB-231, SP-KB-233, SP-KB-234, SP-KB-235, SP-KB-236, SP-KB-301, SP-KB-302, SP-KB-303, SP-KB-304, SP-KB-305, SP-KB-306, SP-KB-307
    - In [models-picker-permissions-8.md](models-picker-permissions-8.md): SP-KB-111
    - In [settings-frame-13.md](settings-frame-13.md): SP-KB-201, SP-Q512, SP-FR-269
    - In [settings-frame-14.md](settings-frame-14.md): SP-KB-208, SP-KB-209, SP-KB-332, AS-3235, SP-KB-203
    - In [projects-add-19.md](projects-add-19.md): SP-KB-216, SP-KB-Q9
    - In [composer-send-3.md](composer-send-3.md): SP-KB-217, SP-CH-15
    - In [composer-send-5.md](composer-send-5.md): SP-KB-224
    - In [settings-keybindings-app-11.md](settings-keybindings-app-11.md): SP-KB-308, SP-KB-309, SP-KB-310, SP-KB-311, SP-KB-313, SP-KB-314, SP-KB-315, SP-KB-317, SP-KB-318, SP-KB-319, SP-KB-320, SP-KB-326, SP-KB-327, SP-KB-328, SP-KB-329, SP-KB-330, SP-KB-331, SP-KB-333, SP-KB-335, SP-KB-336, SP-KB-337, SP-KB-339, SP-KB-340, SP-KB-Q2, SP-KB-Q3, SP-KB-Q4, SP-KB-Q6
    - In [settings-frame-15.md](settings-frame-15.md): SP-KB-312
    - In [settings-keybindings-app-12.md](settings-keybindings-app-12.md): SP-KB-Q7, SP-KB-Q8, SP-Q500, SP-Q501, SP-Q502, SP-Q503, LO-23, LO-24, LO-28, LO-29, LO-54, KB-4, KB-11, KB-13, KB-14, KB-28, KB-30, KB-64, KB-66, RD-2113, AS-3405, AS-3406
    - In [diffs-files-4.md](diffs-files-4.md): SP-Q505
    - In [harness-setup-accounts-5.md](harness-setup-accounts-5.md): SP-D8
    - In [git-workspace-worktrees-16.md](git-workspace-worktrees-16.md): SP-D15, AS-3224
    - In [harness-setup-accounts-18.md](harness-setup-accounts-18.md): SP-D16
    - In [settings-frame-4.md](settings-frame-4.md): SP-FR-13, SP-FR-14
    - In [projects-add-20.md](projects-add-20.md): SET-15, MA-1125, MA-1141
    - In [mcp-settings-agent-8.md](mcp-settings-agent-8.md): SET-24
    - In [settings-keybindings-app-13.md](settings-keybindings-app-13.md): AS-3407, AS-3408, AS-3409, AS-3410, AS-3411, AS-3412, AS-3413, AS-3420, SP-Q508, RD-1034, SP-KB-4, SP-KB-5, SP-KB-116, SP-KB-117
    - In [settings-frame-9.md](settings-frame-9.md): AS-3215
    - In [composer-commands-drafts-6.md](composer-commands-drafts-6.md): AS-4503
    - In [settings-frame-7.md](settings-frame-7.md): SP-FR-55
    - In [projects-add-21.md](projects-add-21.md): SP-FR-131
    - In [models-picker-permissions-6.md](models-picker-permissions-6.md): SP-Q506
    - In [git-workspace-worktrees-3.md](git-workspace-worktrees-3.md): SP-Q507
    - In [settings-frame-18.md](settings-frame-18.md): SP-Q509
    - In [diffs-rewind-toolbar-9.md](diffs-rewind-toolbar-9.md): SP-Q511
    - In [git-workspace-worktrees-11.md](git-workspace-worktrees-11.md): RD-410
    - In [deletion-desktop.md](deletion-desktop.md): MA-328
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Update button for the Harness CLIs

A person updates the installed Harness CLIs from the app.

<!-- decisions:features ST-14a -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **ST-14a** (feature, In, chat only, proof: scenario) Update button for the Harness CLIs · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: One Update button in the sidebar updates providers, servers, and the desktop app. A Stable or Nightly track. Release notes. Changed: I found no tray icon. `desk/` has no `Tray` use (S, search). Updates are in the menu and the sidebar only.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/updating.md`
    - `.repos/t3code/apps/web/src/components/ProviderUpdatesAction.tsx`
    - `.repos/t3code/apps/web/src/components/ProviderUpdateLaunchNotification.logic.ts`
    - `.repos/t3code/apps/web/src/components/settings/ProviderInstanceCard.tsx`
    - `.repos/t3code/apps/web/src/components/sidebar/SidebarChrome.tsx`
    - `.repos/t3code/apps/web/src/components/sidebar/SidebarUpdatePill.tsx`
    - `.repos/t3code/apps/web/src/components/sidebar/SidebarProviderUpdatePill.tsx`
    - `.repos/t3code/apps/web/src/components/sidebar/useUpdateEverything.ts`
    - `.repos/t3code/apps/web/src/components/sidebar/UpdateEverythingDialog.tsx`
    - `.repos/t3code/apps/server/src/provider/providerMaintenanceRunner.ts`
    - `.repos/t3code/packages/provider-core/src/server/maintenanceResolver.ts`
  - Acceptance lines
    - In [settings-keybindings-app-13.md](settings-keybindings-app-13.md): ST-14a.29, ST-14a.30, ST-14a.31, ST-14a.1, ST-14a.2, ST-14a.3, ST-14a.4, ST-14a.5, ST-14a.6, ST-14a.7, ST-14a.8, ST-14a.9, ST-14a.10, ST-14a.11, ST-14a.12, ST-14a.13, ST-14a.15, ST-14a.16, ST-14a.17, ST-14a.18, ST-14a.19, ST-14a.20, ST-14a.21, ST-14a.22, ST-14a.23, ST-14a.24, ST-14a.25, ST-14a.26, ST-14a.27, ST-14a.28
  - Rows that bear on it
    - In [harness-setup-options-2.md](harness-setup-options-2.md): SP-HA-45, SP-HA-41
    - In [harness-setup-options-3.md](harness-setup-options-3.md): SP-HA-69, SP-HA-212, SP-HA-213, SP-HA-13, SP-HA-301, SP-HA-221, SP-HA-224, SP-HA-225, SP-HA-226, SP-HA-228, SP-HA-314, SP-HA-14, SP-HA-294, AS-3602, AS-3603, AS-3604, AS-3419
    - In [verification-proof-11.md](verification-proof-11.md): AS-2331
    - In [settings-keybindings-app-14.md](settings-keybindings-app-14.md): AS-3401
    - In [harness-setup-accounts-4.md](harness-setup-accounts-4.md): SP-HA-286
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Desktop menu bar and app zoom

The menu bar and the right-click menu give a person the usual commands of a desktop app.

<!-- decisions:features ST-24 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **ST-24** (feature, In, chat only, proof: scenario) Desktop menu bar and app zoom (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: Menus: Settings (`Cmd/Ctrl+,`), Paste as Text, Reload, Developer Tools, Zoom In / Out / Actual Size, Full Screen, Check for Updates (a dialog offers Download or Restart). A tap on `Alt` shows the menu on Windows and Linux (new). The right-click menu has spelling suggestions and Copy Image. I found no tray icon.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/desktop/src/window/DesktopApplicationMenu.ts`
    - `.repos/t3code/apps/desktop/src/window/AltMenuTap.ts`
    - `.repos/t3code/apps/desktop/src/window/DesktopWindow.ts`
    - `.repos/t3code/apps/desktop/src/window/ContextMenuImage.ts`
    - `.repos/t3code/apps/desktop/src/window/SpellCheckerLanguages.ts`
    - `.repos/t3code/apps/desktop/src/electron/ElectronMenu.ts`
    - `.repos/t3code/apps/web/src/components/AppSidebarLayout.tsx`
    - `.repos/t3code/apps/web/src/lib/desktopPasteAsText.ts`
  - Acceptance lines
    - In [settings-keybindings-app-14.md](settings-keybindings-app-14.md): ST-24.1, ST-24.2, ST-24.3, ST-24.4, ST-24.5, ST-24.6, ST-24.7, ST-24.8, ST-24.9, ST-24.10, ST-24.11, ST-24.42, ST-24.12, ST-24.13, ST-24.14, ST-24.15, ST-24.16, ST-24.17, ST-24.18, ST-24.19, ST-24.20, ST-24.21, ST-24.22, ST-24.23, ST-24.24, ST-24.25, ST-24.26, ST-24.27, ST-24.28, ST-24.29, ST-24.30, ST-24.32, ST-24.33, ST-24.34, ST-24.35, ST-24.36, ST-24.37, ST-24.38, ST-24.40
  - Rows that bear on it
    - In [settings-frame-17.md](settings-frame-17.md): SET-11
    - In [settings-keybindings-app-15.md](settings-keybindings-app-15.md): SP-KB-Q5, SP-KB-230, RD-1026, AS-3402, AS-3414, AS-3421
    - In [composer-send-5.md](composer-send-5.md): SP-KB-224
    - In [settings-frame-8.md](settings-frame-8.md): SP-FR-229
    - In [out-of-scope-groups-3.md](out-of-scope-groups-3.md): RD-1010
    - In [verification-proof-4.md](verification-proof-4.md): AS-2333
    - In [settings-frame-9.md](settings-frame-9.md): AS-3215
    - In [pull-requests-agent-cards-5.md](pull-requests-agent-cards-5.md): LP-250
    - In [out-of-scope-groups-2.md](out-of-scope-groups-2.md): RD-1021
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The next sections

The sections that come after this point are in these files:

- [settings-keybindings-app-17.md](settings-keybindings-app-17.md)
