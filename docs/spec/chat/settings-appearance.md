# Themes, fonts and the display options of Settings

This area holds the look of the app and the settings for it. Most of the features are on the page
Appearance of Settings: the color scheme and the themes, the section "Interface", and the section
"Typography". One feature is on the page Chat, and one is on the page Threads. One feature is about the
themes in the daemon and the agent that changes the look. The theme editor and the dialog "Add a theme" have
no UI prototype, so their lines come from the UI of t3code.

## Themes and the color scheme

This feature is the choice of the color scheme and of the theme, for a person who wants a different look of the app.

<!-- decisions:features ST-06 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **ST-06** (feature, In, chat only, proof: scenario) Themes and appearance · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: Built-in themes, and light, dark, or system. A theme picker opens from each page.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/appearance.md`
    - `.repos/t3code/apps/web/src/components/settings/AppearanceSettingsPanel.tsx`
    - `.repos/t3code/apps/web/src/components/settings/ThemeSettings.tsx`
    - `.repos/t3code/apps/web/src/components/settings/ThemeWireframe.tsx`
    - `.repos/t3code/apps/web/src/components/settings/ThemePreviewCircles.tsx`
    - `.repos/t3code/apps/web/src/hooks/useTheme.ts`
    - `.repos/t3code/apps/web/src/themePalette.ts`
    - `.repos/t3code/packages/shared/src/themePalettes.ts`
    - `.repos/t3code/apps/web/index.html`
    - `.repos/t3code/apps/web/src/components/CommandPaletteThemeItems.tsx`
    - `.repos/t3code/apps/web/src/shortcuts/commandPaletteCommands.ts`
    - `.repos/t3code/apps/desktop/src/electron/ElectronTheme.ts`
  - Acceptance lines
    - In [settings-appearance-2.md](settings-appearance-2.md): ST-06.1, ST-06.2, ST-06.3, ST-06.4, ST-06.5, ST-06.6, ST-06.7, ST-06.8, ST-06.9, ST-06.10, ST-06.11, ST-06.12, ST-06.13, ST-06.14, ST-06.15, ST-06.16, ST-06.17, ST-06.18, ST-06.19, ST-06.20, ST-06.21, ST-06.22, ST-06.23, ST-06.24, ST-06.25, ST-06.26, ST-06.27, ST-06.28, ST-06.30, ST-06.31, ST-06.32, ST-06.33, ST-06.34, ST-06.35, ST-06.36, ST-06.50, ST-06.51, ST-06.52, ST-06.53, ST-06.54, ST-06.55, ST-06.56, ST-06.57, ST-06.58, ST-06.59, ST-06.60, ST-06.61, ST-06.62, ST-06.63, ST-06.64, ST-06.65, ST-06.66, ST-06.67, ST-06.68, ST-06.37, ST-06.38, ST-06.39, ST-06.40, ST-06.41, ST-06.42, ST-06.43, ST-06.44, ST-06.45, ST-06.46
    - In [settings-appearance-3.md](settings-appearance-3.md): ST-06.47, ST-06.48, ST-06.49
  - Rows that bear on it
    - In [settings-appearance-3.md](settings-appearance-3.md): SET-23, SP-AP-1, SP-AP-2, SP-AP-3, SP-AP-4, SP-AP-5, SP-AP-6, SP-AP-7, SP-AP-8, SP-AP-9, SP-AP-12, SP-AP-13, SP-AP-14, SP-AP-15, SP-AP-16, SP-AP-17, SP-AP-18, SP-AP-19, SP-AP-20, SP-AP-21, SP-Q106, SP-AP-160, SP-AP-184, SP-Q101, LO-2, AS-3314, SP-AP-168
    - In [settings-appearance-4.md](settings-appearance-4.md): SP-AP-167, KB-71, KB-72, AS-3301, SP-AP-236, SP-AP-182, MA-604, MA-606, MA-607, MA-609, MA-605, MA-608, MA-611, MA-612, MA-613, MA-615, LP-171
    - In [projects-settings-4.md](projects-settings-4.md): SP-Q4
    - In [models-list-meter-5.md](models-list-meter-5.md): SP-AP-195
    - In [diffs-files-6.md](diffs-files-6.md): SP-FR-69, SP-FR-110, SP-FR-112, SP-FR-116, SP-FR-117, SP-FR-132, SP-FR-144
    - In [mcp-project-skills-4.md](mcp-project-skills-4.md): SP-FR-172
    - In [diffs-files-7.md](diffs-files-7.md): SP-FR-146, SP-FR-251, SP-GE-58
    - In [mcp-settings-agent-8.md](mcp-settings-agent-8.md): SP-FR-207, SET-24
    - In [process-rules-4.md](process-rules-4.md): MA-1101
    - In [harness-setup-accounts-14.md](harness-setup-accounts-14.md): MA-610
    - In [settings-appearance-5.md](settings-appearance-5.md): SP-AP-166, SP-GE-42, AS-3213, AS-3316, RD-939, RD-1028, RD-1031, RD-1037, RD-1039, RD-2107, RD-916, WE-G6
    - In [composer-input-mentions-2.md](composer-input-mentions-2.md): SP-FR-109
    - In [out-of-scope-groups-2.md](out-of-scope-groups-2.md): RD-1021
    - In [deletion-desktop.md](deletion-desktop.md): MA-328
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The theme editor, and the import of a theme

This feature is for a person who wants a theme of their own, or a theme that a different person made.

<!-- decisions:features ST-07 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **ST-07** (feature, In, chat only, proof: scenario) Custom theme editor · Reason: Changed to In. A UI rework is in scope · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: A theme editor changes the palette, imports a VS Code theme, exports JSON, and holds custom CSS and a background image.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/appearance.md`
    - `.repos/t3code/apps/web/src/components/settings/ThemeSettings.tsx`
    - `.repos/t3code/apps/web/src/components/settings/themeEditorStore.ts`
    - `.repos/t3code/apps/web/src/components/settings/ThemeEditorHost.tsx`
    - `.repos/t3code/apps/web/src/components/settings/ThemeEditorPanel.tsx`
    - `.repos/t3code/apps/web/src/components/settings/ThemeColorPicker.tsx`
    - `.repos/t3code/apps/web/src/components/settings/ThemeCssEditor.tsx`
    - `.repos/t3code/apps/web/src/components/settings/themeInspector.ts`
    - `.repos/t3code/apps/web/src/components/settings/ThemeImportDialog.tsx`
    - `.repos/t3code/apps/web/src/components/settings/ThemeSearchSection.tsx`
    - `.repos/t3code/apps/web/src/openVsxThemes.ts`
    - `.repos/t3code/apps/web/src/vscodeThemeImport.ts`
    - `.repos/t3code/apps/web/src/themePalette.ts`
    - `.repos/t3code/apps/web/src/themeCss.ts`
    - `.repos/t3code/apps/desktop/src/ipc/methods/window.ts`
    - `.repos/t3code/apps/web/src/components/ui/color-picker.tsx`
    - `.repos/t3code/apps/web/src/components/CommandPaletteThemeItems.tsx`
    - `.repos/t3code/apps/web/src/shortcuts/commandPaletteCommands.ts`
    - `.repos/t3code/apps/web/src/components/settings/ThemePreviewCircles.tsx`
  - Acceptance lines
    - In [settings-appearance-5.md](settings-appearance-5.md): ST-07.133, ST-07.134, ST-07.135, ST-07.136, ST-07.137, ST-07.138, ST-07.139, ST-07.140, ST-07.141, ST-07.142, ST-07.143, ST-07.144, ST-07.145, ST-07.146, ST-07.147, ST-07.148, ST-07.149, ST-07.150, ST-07.151, ST-07.152, ST-07.153, ST-07.154, ST-07.155, ST-07.156, ST-07.157, ST-07.158
    - In [settings-appearance-6.md](settings-appearance-6.md): ST-07.159, ST-07.160, ST-07.161, ST-07.162, ST-07.163, ST-07.164, ST-07.165, ST-07.166, ST-07.167, ST-07.168, ST-07.169, ST-07.170, ST-07.171, ST-07.172, ST-07.173, ST-07.174, ST-07.175, ST-07.176, ST-07.177, ST-07.178, ST-07.179, ST-07.1, ST-07.2, ST-07.3, ST-07.4, ST-07.5, ST-07.6, ST-07.7, ST-07.8, ST-07.9, ST-07.10, ST-07.11, ST-07.12, ST-07.13, ST-07.14, ST-07.15, ST-07.16, ST-07.17, ST-07.18, ST-07.19, ST-07.20
    - In [settings-appearance-7.md](settings-appearance-7.md): ST-07.21, ST-07.22, ST-07.23, ST-07.24, ST-07.25, ST-07.26, ST-07.27, ST-07.28, ST-07.29, ST-07.30, ST-07.31, ST-07.32, ST-07.33, ST-07.34, ST-07.35, ST-07.36, ST-07.38, ST-07.39, ST-07.40, ST-07.41, ST-07.42, ST-07.43, ST-07.44, ST-07.45, ST-07.46, ST-07.47, ST-07.48, ST-07.49, ST-07.50, ST-07.51, ST-07.52, ST-07.53, ST-07.54, ST-07.55, ST-07.56, ST-07.57, ST-07.58, ST-07.59, ST-07.60, ST-07.61, ST-07.62, ST-07.63
    - In [settings-appearance-8.md](settings-appearance-8.md): ST-07.64, ST-07.65, ST-07.66, ST-07.67, ST-07.68, ST-07.69, ST-07.70, ST-07.71, ST-07.72, ST-07.73, ST-07.74, ST-07.75, ST-07.76, ST-07.77, ST-07.78, ST-07.79, ST-07.80, ST-07.81, ST-07.82, ST-07.83, ST-07.84, ST-07.85, ST-07.86, ST-07.87, ST-07.88, ST-07.89, ST-07.90, ST-07.91, ST-07.92, ST-07.93, ST-07.94, ST-07.95, ST-07.96, ST-07.97, ST-07.98, ST-07.99, ST-07.100, ST-07.101, ST-07.102, ST-07.103
    - In [settings-appearance-9.md](settings-appearance-9.md): ST-07.104, ST-07.105, ST-07.106, ST-07.107, ST-07.108, ST-07.109, ST-07.110, ST-07.111, ST-07.112, ST-07.113, ST-07.114, ST-07.115, ST-07.116, ST-07.117, ST-07.118, ST-07.119, ST-07.120, ST-07.121, ST-07.122, ST-07.123, ST-07.124, ST-07.125, ST-07.126, ST-07.127, ST-07.128, ST-07.129, ST-07.130, ST-07.131, ST-07.132
  - Rows that bear on it
    - **ST-08** (feature, In, chat only, proof: scenario) Themes from the daemon; the agent restyles the app (T) · Reason: Changed to In · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
    - In [settings-appearance-9.md](settings-appearance-9.md): SP-AP-11, SP-AP-24, SP-AP-194, SP-AP-10, SP-AP-161, SP-AP-198, SP-AP-199, SP-AP-200, SP-AP-201, SP-AP-22
    - In [settings-appearance-3.md](settings-appearance-3.md): SP-AP-12, SP-AP-168
    - In [settings-appearance-10.md](settings-appearance-10.md): SP-AP-163, SP-AP-164, SP-AP-226, SP-AP-202, SP-AP-203, SP-AP-206, SP-AP-204, SP-AP-205, SP-AP-213, SP-AP-207, SP-AP-208, SP-AP-210, SP-AP-209, AS-3305, SP-AP-212, SP-AP-214, AS-3303, SP-AP-211, SP-AP-227, SP-AP-228, SP-AP-165, SP-AP-229, SP-AP-162, SP-AP-215, SP-AP-196
    - In [settings-appearance-11.md](settings-appearance-11.md): SP-AP-216, SP-AP-217, SP-AP-222, SP-AP-218, SP-AP-219, SP-AP-220, SP-AP-221, SP-AP-223, SP-AP-224, SP-AP-225, KB-73, SP-AP-23, MA-Q11, AS-3304
    - In [settings-appearance-5.md](settings-appearance-5.md): SP-AP-166, AS-3316
    - In [diffs-files-3.md](diffs-files-3.md): CD-04
    - In [settings-appearance-4.md](settings-appearance-4.md): SP-AP-182, AS-3301
    - In [diffs-files-6.md](diffs-files-6.md): SP-FR-116, SP-FR-117
    - In [mcp-project-skills-4.md](mcp-project-skills-4.md): SP-FR-172
    - In [diffs-files-10.md](diffs-files-10.md): AS-3201
    - In [verification-proof-13.md](verification-proof-13.md): AS-2347
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Themes in the daemon, and the agent that changes the look

This feature is for a person who asks an agent for a different look of the app.

<!-- decisions:features ST-08 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **ST-08** (feature, In, chat only, proof: scenario) Themes from the daemon; the agent restyles the app (T) · Reason: Changed to In · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: The server publishes themes. `t3 theme set` changes connected clients. An agent in Full access can restyle the app.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/appearance.md`
    - `.repos/t3code/apps/server/src/environmentTheme.ts`
    - `.repos/t3code/apps/server/src/mcp/toolkits/theme/tools.ts`
    - `.repos/t3code/apps/server/src/mcp/toolkits/theme/handlers.ts`
    - `.repos/t3code/packages/shared/src/themeCss.ts`
    - `.repos/t3code/apps/web/src/hooks/useEnvironmentTheme.ts`
    - `.repos/t3code/apps/web/src/hooks/useDefaultTheme.ts`
    - `.repos/t3code/apps/web/src/themeBackground.ts`
    - `.repos/t3code/apps/web/src/themePalette.ts`
    - `.repos/t3code/packages/contracts/src/server.ts`
  - Acceptance lines
    - In [settings-appearance-11.md](settings-appearance-11.md): ST-08.22, ST-08.23, ST-08.1, ST-08.2, ST-08.3, ST-08.4, ST-08.5, ST-08.6, ST-08.7, ST-08.8, ST-08.9, ST-08.10, ST-08.11, ST-08.12, ST-08.13, ST-08.14, ST-08.15, ST-08.16, ST-08.17, ST-08.18, ST-08.19
    - In [settings-appearance-12.md](settings-appearance-12.md): ST-08.20, ST-08.21
  - Rows that bear on it
    - In [settings-appearance-3.md](settings-appearance-3.md): SET-23, SP-Q106, SP-AP-160, LO-2
    - In [approvals-questions-8.md](approvals-questions-8.md): TO-11
    - In [harness-setup-accounts-19.md](harness-setup-accounts-19.md): AM-02
    - In [settings-appearance-12.md](settings-appearance-12.md): SET-13, AS-3315
    - In [models-picker-permissions-11.md](models-picker-permissions-11.md): SET-21
    - In [projects-settings-5.md](projects-settings-5.md): SP-FR-263
    - In [approvals-questions-12.md](approvals-questions-12.md): TO-40
    - In [settings-appearance-11.md](settings-appearance-11.md): MA-Q11
    - In [settings-appearance-10.md](settings-appearance-10.md): AS-3303, SP-AP-214, SP-AP-226, SP-AP-229, SP-AP-164
    - In [projects-add-20.md](projects-add-20.md): SET-15
    - In [settings-appearance-4.md](settings-appearance-4.md): SP-AP-236, AS-3301
    - In [settings-appearance-9.md](settings-appearance-9.md): SP-AP-22
    - In [settings-appearance-5.md](settings-appearance-5.md): RD-1028
    - In [diffs-files-6.md](diffs-files-6.md): SP-FR-110
    - In [git-branches-commit-5.md](git-branches-commit-5.md): AS-3250
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Fonts

This feature is for a person who reads the text of the app better in a different font or size.

<!-- decisions:features ST-09 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **ST-09** (feature, In, chat only, proof: scenario) Fonts (S) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: Settings select the font for the UI, the code, and the terminal.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/settings/TypographySettings.tsx`
    - `.repos/t3code/apps/web/src/components/settings/FontFamilyPicker.tsx`
    - `.repos/t3code/apps/web/src/components/settings/SettingsFontPreviews.tsx`
    - `.repos/t3code/apps/web/src/appearanceFonts.ts`
    - `.repos/t3code/apps/web/src/appInit.tsx`
    - `.repos/t3code/apps/web/src/terminal/ghostty/surface.ts`
    - `.repos/t3code/apps/web/src/components/ThreadTerminalDrawer.tsx`
    - `.repos/t3code/apps/web/src/components/chat/PierreEntryIcon.tsx`
    - `.repos/t3code/apps/web/src/components/chat/UserMessageContextChips.tsx`
    - `.repos/t3code/apps/web/src/pierre-icons.ts`
  - Acceptance lines
    - In [settings-appearance-12.md](settings-appearance-12.md): ST-09.55, ST-09.56, ST-09.57, ST-09.58, ST-09.59, ST-09.60, ST-09.61, ST-09.62, ST-09.63, ST-09.64, ST-09.65, ST-09.66, ST-09.1, ST-09.2, ST-09.3, ST-09.4, ST-09.5, ST-09.6, ST-09.7, ST-09.8, ST-09.9, ST-09.10, ST-09.11, ST-09.12, ST-09.13, ST-09.14, ST-09.15, ST-09.16, ST-09.17, ST-09.18, ST-09.19, ST-09.20, ST-09.21, ST-09.22, ST-09.23, ST-09.24, ST-09.25, ST-09.26, ST-09.27, ST-09.28, ST-09.29, ST-09.30, ST-09.31, ST-09.32, ST-09.33, ST-09.34, ST-09.35, ST-09.36, ST-09.37, ST-09.38, ST-09.39, ST-09.40, ST-09.41, ST-09.42, ST-09.43, ST-09.44, ST-09.45, ST-09.46, ST-09.47
    - In [settings-appearance-13.md](settings-appearance-13.md): ST-09.48, ST-09.49, ST-09.50, ST-09.51, ST-09.52, ST-09.53, ST-09.54
  - Rows that bear on it
    - In [notifications-3.md](notifications-3.md): SET-01
    - In [settings-appearance-13.md](settings-appearance-13.md): SP-AP-123, SP-AP-124, SP-AP-125, SP-AP-126, SP-AP-127, SP-AP-128, SP-AP-129, SP-AP-130, SP-AP-131, SP-AP-132, SP-AP-137, SP-AP-138, SP-AP-139, SP-AP-140, SP-AP-142, SP-AP-143, SP-AP-144, SP-AP-145, SP-AP-146, SP-AP-147, SP-AP-148, SP-AP-149
    - In [composer-commands-drafts-6.md](composer-commands-drafts-6.md): SP-AP-136, SP-AP-141, SP-AP-180
    - In [settings-appearance-14.md](settings-appearance-14.md): SP-AP-150, SP-AP-151, SP-AP-153, SP-AP-154, SP-D11, SP-AP-197, SP-AP-185, SP-AP-186, SP-AP-187, AS-3310, SP-AP-189, SP-Q105, SP-AP-232, AS-3309, SP-AP-177, AS-3307, SP-FR-114, SP-AP-183, SP-AP-179, AS-3308, SP-AP-230, AS-3306, SP-AP-178, AS-3311, SP-FR-62
    - In [composer-commands-drafts-5.md](composer-commands-drafts-5.md): SP-AP-133, SP-AP-134, SP-AP-135
    - In [composer-commands-drafts-4.md](composer-commands-drafts-4.md): SP-D10, SP-AP-181
    - In [models-list-meter-5.md](models-list-meter-5.md): SP-AP-195
    - In [diffs-files-6.md](diffs-files-6.md): SP-FR-110, SP-FR-112, SP-FR-132, SP-FR-116, SP-FR-117, SP-FR-144
    - In [settings-appearance-4.md](settings-appearance-4.md): SP-AP-182, LP-171, MA-604
    - In [diffs-files-7.md](diffs-files-7.md): SP-FR-146, SP-FR-251, SP-GE-58
    - In [mcp-project-skills-4.md](mcp-project-skills-4.md): SP-FR-172
    - In [settings-appearance-5.md](settings-appearance-5.md): SP-GE-42, AS-3213, RD-2107
    - In [mcp-settings-agent-8.md](mcp-settings-agent-8.md): SP-FR-207
    - In [projects-settings-5.md](projects-settings-5.md): SP-FR-263
    - In [deletion-desktop.md](deletion-desktop.md): MA-328
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The next sections

The sections that come after this point are in these files:

- [settings-appearance-19.md](settings-appearance-19.md)
