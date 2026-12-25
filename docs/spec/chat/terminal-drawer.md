# The terminal of a thread: the drawer, its text, its links and its servers

A person runs commands of their own beside the conversation, in the folder where the agent of the thread
works. This area has the terminal drawer at the bottom of the chat column, the terminals in the right
panel, and the text that a terminal keeps. It also has the ways out of a terminal: its text goes into a
message, its links open, and its local servers show on the details card.

The terminal has no UI prototype. "Run in terminal", the question before a terminal closes, the sign of a
process that runs, the settlement, the menu and the variables of a terminal are in the file of the area
`terminal-actions`.

## Terminal drawer

A person opens terminals for a thread, puts them side by side, and moves between them with the keyboard.

<!-- decisions:features TE-01 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TE-01** (feature, In, chat only, proof: scenario) Terminal drawer for each thread · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: A drawer holds terminals that run on the machine of the thread. The person adds, splits, and closes them.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/terminal.md`
    - `.repos/t3code/apps/web/src/components/ThreadTerminalDrawer.tsx`
    - `.repos/t3code/apps/web/src/components/PersistentThreadTerminals.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ChatTerminalDrawers.tsx`
    - `.repos/t3code/apps/web/src/components/chat/useChatTerminalActions.ts`
    - `.repos/t3code/apps/web/src/components/terminal/useThreadTerminalActions.ts`
    - `.repos/t3code/apps/web/src/terminalUiStateStore.ts`
    - `.repos/t3code/apps/web/src/components/chat/PanelLayoutControls.tsx`
    - `.repos/t3code/apps/web/src/lib/terminalFocus.ts`
    - `.repos/t3code/apps/web/src/lib/cycleThreadTerminal.ts`
    - `.repos/t3code/apps/web/src/lib/terminalCloseShortcut.ts`
    - `.repos/t3code/apps/web/src/terminal/ghostty/surface.ts`
    - `.repos/t3code/packages/shared/src/terminalLabels.ts`
    - `.repos/t3code/apps/server/src/terminal/Manager.ts`
    - `.repos/t3code/apps/server/src/terminal/NodePtyAdapter.ts`
    - `.repos/t3code/apps/server/src/workspace/restoreMissingWorktree.ts`
  - Acceptance lines
    - In [terminal-drawer-2.md](terminal-drawer-2.md): TE-01.1, TE-01.2, TE-01.3, TE-01.4, TE-01.5, TE-01.6, TE-01.7, TE-01.8, TE-01.9, TE-01.10, TE-01.11, TE-01.12, TE-01.13, TE-01.14, TE-01.15, TE-01.16, TE-01.17, TE-01.18, TE-01.19, TE-01.20, TE-01.21, TE-01.22, TE-01.23, TE-01.24, TE-01.25, TE-01.26, TE-01.27, TE-01.28, TE-01.29, TE-01.30, TE-01.31, TE-01.32, TE-01.33, TE-01.34, TE-01.35, TE-01.36, TE-01.37, TE-01.38, TE-01.39, TE-01.40, TE-01.41, TE-01.42, TE-01.43, TE-01.44, TE-01.45, TE-01.46, TE-01.47, TE-01.48, TE-01.49, TE-01.50
    - In [terminal-drawer-3.md](terminal-drawer-3.md): TE-01.51, TE-01.52, TE-01.53, TE-01.54, TE-01.55, TE-01.56, TE-01.57, TE-01.58, TE-01.59, TE-01.60, TE-01.61, TE-01.62, TE-01.63, TE-01.64, TE-01.65, TE-01.66, TE-01.67, TE-01.68, TE-01.69, TE-01.70, TE-01.71, TE-01.72, TE-01.73, TE-01.74, TE-01.75, TE-01.76, TE-01.77, TE-01.78, TE-01.79, TE-01.80, TE-01.81, TE-01.82, TE-01.83, TE-01.84
  - Rows that bear on it
    - **TH-25** (feature, In, chat only, proof: scenario) Right panel with tabs · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
    - **TH-27** (feature, In, chat only, proof: scenario) Side chat (`/side`, `/btw`) · Reason: On Cursor through portable handoff · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
    - In [terminal-actions-2.md](terminal-actions-2.md): SP-A3, LP-129, KB-61
    - In [git-branches-commit-2.md](git-branches-commit-2.md): GC-06
    - In [terminal-drawer-3.md](terminal-drawer-3.md): WR-60, KB-62, KB-69, LP-D9, WR-G4
    - In [terminal-actions-4.md](terminal-actions-4.md): KB-63, KB-65, KB-67, KB-68, AS-5409
    - In [settings-keybindings-app-12.md](settings-keybindings-app-12.md): KB-64, KB-66, AS-3405
    - In [pull-requests-link-7.md](pull-requests-link-7.md): MA-620
    - In [composer-input-mentions-3.md](composer-input-mentions-3.md): GC-01
    - In [git-branches-commit-5.md](git-branches-commit-5.md): GC-16
    - In [approvals-questions-6.md](approvals-questions-6.md): MA-622
    - In [settings-keybindings-app-11.md](settings-keybindings-app-11.md): SP-KB-Q4, SP-KB-311
    - In [settings-keybindings-app-6.md](settings-keybindings-app-6.md): SP-KB-21
    - In [settings-keybindings-app-9.md](settings-keybindings-app-9.md): SP-KB-96
    - In [composer-send-5.md](composer-send-5.md): SP-KB-224
    - In [settings-keybindings-app-10.md](settings-keybindings-app-10.md): SP-KB-227
    - In [composer-commands-drafts-6.md](composer-commands-drafts-6.md): SP-AP-136, SP-AP-180
    - In [settings-appearance-13.md](settings-appearance-13.md): SP-AP-142, SP-AP-144
    - In [settings-appearance-14.md](settings-appearance-14.md): SP-AP-197
    - In [settings-appearance-10.md](settings-appearance-10.md): SP-AP-204
    - In [diffs-files-4.md](diffs-files-4.md): SET-07
    - In [composer-send-3.md](composer-send-3.md): AS-5402
    - In [git-workspace-worktrees-10.md](git-workspace-worktrees-10.md): AS-4610
    - In [settings-appearance-16.md](settings-appearance-16.md): AS-3313
    - In [diffs-files-3.md](diffs-files-3.md): CD-04
    - In [composer-input-mentions-4.md](composer-input-mentions-4.md): CM-41
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Scrollback that stays

A person finds the earlier output of a terminal again.

<!-- decisions:features TE-02 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TE-02** (feature, In, chat only, proof: scenario) Scrollback that stays · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: Each terminal keeps 5,000 lines on the server. They are there after a reconnect.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/terminal.md`
    - `.repos/t3code/apps/server/src/terminal/Manager.ts`
    - `.repos/t3code/apps/server/src/terminal/OutputProtocol.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ResourceCleanupService.ts`
    - `.repos/t3code/packages/shared/src/terminalOutput.ts`
    - `.repos/t3code/packages/client-runtime/src/state/terminalOutput.ts`
    - `.repos/t3code/packages/client-runtime/src/state/terminalSession.ts`
    - `.repos/t3code/apps/web/src/state/terminalSessions.ts`
    - `.repos/t3code/apps/web/src/components/ThreadTerminalDrawer.tsx`
  - Acceptance lines
    - In [terminal-drawer-3.md](terminal-drawer-3.md): TE-02.1, TE-02.2, TE-02.3, TE-02.4, TE-02.5, TE-02.6, TE-02.7, TE-02.8
  - Rows that bear on it
    - In [process-rules-4.md](process-rules-4.md): DF-03, DF-04
    - In [projects-settings-9.md](projects-settings-9.md): SS-03
    - In [terminal-drawer-4.md](terminal-drawer-4.md): AS-5405
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## A terminal in the right panel

A person keeps a terminal beside the conversation, next to the diff and the files.

<!-- decisions:features TE-03 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TE-03** (feature, In, chat only, proof: scenario) A terminal as a panel tab · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: A terminal also opens as a tab in the right panel.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/thread-sidebar.md`
    - `.repos/t3code/apps/web/src/components/RightPanelTabs.tsx`
    - `.repos/t3code/apps/web/src/rightPanelStore.ts`
    - `.repos/t3code/apps/web/src/components/PersistentThreadTerminals.tsx`
    - `.repos/t3code/apps/web/src/components/chat/RightPanelSurfaceContent.tsx`
    - `.repos/t3code/apps/web/src/components/ThreadTerminalDrawer.tsx`
    - `.repos/t3code/apps/web/src/components/chat/useChatTerminalActions.ts`
    - `.repos/t3code/apps/web/src/components/terminal/useThreadTerminalActions.ts`
    - `.repos/t3code/apps/web/src/hooks/useRightPanelSurfaceClose.ts`
    - `.repos/t3code/apps/web/src/lib/cycleThreadTerminal.ts`
  - Acceptance lines
    - In [terminal-drawer-4.md](terminal-drawer-4.md): TE-03.1, TE-03.2, TE-03.3, TE-03.4, TE-03.5, TE-03.6, TE-03.7, TE-03.8, TE-03.9, TE-03.10, TE-03.11, TE-03.12, TE-03.13, TE-03.14, TE-03.15, TE-03.16
  - Rows that bear on it
    - **TH-25** (feature, In, chat only, proof: scenario) Right panel with tabs · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
    - In [diffs-files-10.md](diffs-files-10.md): LP-148, LP-153, LP-149
    - In [diffs-files-3.md](diffs-files-3.md): AS-304, WR-67
    - In [terminal-drawer-4.md](terminal-drawer-4.md): RD-718
    - In [composer-input-mentions-3.md](composer-input-mentions-3.md): GC-01
    - In [terminal-actions-2.md](terminal-actions-2.md): KB-61
    - In [terminal-drawer-3.md](terminal-drawer-3.md): KB-62
    - In [terminal-actions-4.md](terminal-actions-4.md): KB-63, KB-65, KB-67, KB-68, AS-5409
    - In [settings-keybindings-app-12.md](settings-keybindings-app-12.md): KB-64, KB-66
    - In [settings-keybindings-app-11.md](settings-keybindings-app-11.md): SP-KB-Q4
    - In [terminal-actions-3.md](terminal-actions-3.md): AS-5401
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Terminal text in a message

A person gives the agent the output of a command and does not copy it by hand.

<!-- decisions:features TE-04 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TE-04** (feature, In, chat only, proof: scenario) Terminal text as context · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: The person selects terminal output and adds it to the composer as a chip.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/composer.md`
    - `.repos/t3code/apps/web/src/components/chat/TerminalContextInlineChip.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ComposerPendingTerminalContexts.tsx`
    - `.repos/t3code/apps/web/src/components/chat/UserMessageContextChips.tsx`
    - `.repos/t3code/apps/web/src/components/composerContextPresentation.tsx`
    - `.repos/t3code/apps/web/src/components/ThreadTerminalDrawer.tsx`
    - `.repos/t3code/apps/web/src/lib/terminalContext.ts`
    - `.repos/t3code/apps/web/src/lib/composerContextRecords.ts`
    - `.repos/t3code/apps/web/src/composerDraftStore.ts`
    - `.repos/t3code/apps/web/src/components/chat/ChatComposer.tsx`
    - `.repos/t3code/apps/web/src/components/chat/useComposerSend.ts`
    - `.repos/t3code/apps/web/src/components/ChatView.logic.ts`
    - `.repos/t3code/packages/shared/src/composerContextReferences.ts`
  - Acceptance lines
    - In [terminal-drawer-4.md](terminal-drawer-4.md): TE-04.1, TE-04.2, TE-04.3, TE-04.4, TE-04.5, TE-04.6, TE-04.7, TE-04.8, TE-04.9, TE-04.10, TE-04.11, TE-04.12, TE-04.13, TE-04.14, TE-04.15
  - Rows that bear on it
    - In [composer-commands-drafts-4.md](composer-commands-drafts-4.md): LP-233, LP-290, MA-434, AS-4202
    - In [approvals-questions-8.md](approvals-questions-8.md): HI-46
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Links in the terminal

A person goes from the output of a command to the page or to the file that it names.

<!-- decisions:features TE-05 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TE-05** (feature, In, chat only, proof: scenario) Links in the terminal · Reason: A URL opens the system browser · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: A URL or a file path in the terminal opens in the browser panel or the file viewer.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/terminal-links.ts`
    - `.repos/t3code/apps/web/src/components/ThreadTerminalDrawer.tsx`
    - `.repos/t3code/apps/web/src/terminal/ghostty/surface.ts`
    - `.repos/t3code/apps/web/src/browser/useOpenInSystemBrowser.ts`
    - `.repos/t3code/apps/web/src/editorPreferences.ts`
    - `.repos/t3code/apps/web/src/hooks/useFileMetadata.ts`
    - `.repos/t3code/packages/shared/src/fileLinks.ts`
  - Acceptance lines
    - In [terminal-drawer-4.md](terminal-drawer-4.md): TE-05.1, TE-05.2, TE-05.3, TE-05.4, TE-05.5, TE-05.6, TE-05.7, TE-05.8, TE-05.9
  - Rows that bear on it
    - In [diffs-files-4.md](diffs-files-4.md): FS-A2
    - In [diffs-rewind-toolbar-9.md](diffs-rewind-toolbar-9.md): SP-Q511
    - In [diffs-files-9.md](diffs-files-9.md): LP-251
    - In [terminal-drawer-4.md](terminal-drawer-4.md): AS-5403
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Running dev servers

A person sees which local servers a thread started, opens one, and stops one.

<!-- decisions:features TE-06 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TE-06** (feature, In, chat only, proof: scenario) Running dev servers · Reason: A click opens the system browser · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: The thread details list the local servers that the terminals or the agent started, with ports. A click opens one in the browser panel. Stop ends it.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/thread-sidebar.md`
    - `.repos/t3code/apps/web/src/components/chat/ThreadServersPanel.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ThreadDetailsPanel.tsx`
    - `.repos/t3code/apps/web/src/components/chat/threadDetailsItems.ts`
    - `.repos/t3code/apps/web/src/portDiscoveryState.ts`
    - `.repos/t3code/apps/server/src/preview/PortScanner.ts`
    - `.repos/t3code/apps/server/src/terminal/Manager.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Adapters/ClaudeAdapterV2.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Adapters/CodexAdapterV2.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ProviderSessionManager.ts`
  - Acceptance lines
    - In [terminal-drawer-5.md](terminal-drawer-5.md): TE-06.1, TE-06.2, TE-06.3, TE-06.4, TE-06.5, TE-06.6, TE-06.7, TE-06.8, TE-06.9, TE-06.10, TE-06.11, TE-06.12, TE-06.13, TE-06.14, TE-06.15, TE-06.16, TE-06.17, TE-06.18, TE-06.19, TE-06.20
  - Rows that bear on it
    - In [diffs-files-4.md](diffs-files-4.md): FS-A2
    - In [approvals-questions-6.md](approvals-questions-6.md): PO-31
    - In [settings-appearance-15.md](settings-appearance-15.md): SP-AP-34
    - In [settings-appearance-16.md](settings-appearance-16.md): SP-AP-44, SP-AP-171
    - In [git-branches-commit-9.md](git-branches-commit-9.md): LP-293
    - In [terminal-drawer-5.md](terminal-drawer-5.md): MA-1017, AS-5404, AS-5407
    - In [mcp-project-skills-6.md](mcp-project-skills-6.md): MA-1022
    - In [harness-test-recordings-3.md](harness-test-recordings-3.md): MA-1110
    - In [verification-proof-13.md](verification-proof-13.md): AS-2350
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Shell selection

A person uses a shell of their choice in each terminal.

<!-- decisions:features TE-07 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TE-07** (feature, In, chat only, proof: scenario) Shell selection · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: `T3CODE_TERMINAL_SHELL` sets the shell of new terminals.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/terminal.md`
    - `.repos/t3code/apps/server/src/terminal/Manager.ts`
  - Acceptance lines
    - In [terminal-drawer-5.md](terminal-drawer-5.md): TE-07.1, TE-07.2, TE-07.3
  - Rows that bear on it
    - In [git-branches-commit-3.md](git-branches-commit-3.md): PF-18
    - In [deletion-desktop-2.md](deletion-desktop-2.md): RD-1003
    - In [terminal-drawer-5.md](terminal-drawer-5.md): AS-5408
<!-- prettier-ignore-end -->
<!-- decisions:end -->
