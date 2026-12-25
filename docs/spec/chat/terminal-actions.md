# The terminal of a thread: actions

This area holds what a person does with a terminal after it exists, and what Cogwork does with it when no
person acts. A command goes from a reply into a terminal. A terminal closes after a question, or when its
thread settles. A mark on the thread row shows that a program runs. The right-click menu, the keys and the
environment variables of a terminal are here also. The terminal drawer, the terminal tab, the output that
stays, the links and the servers are in the first part of the terminal areas.

## Run in terminal

A reply often has a command that the person runs. The button on the code block saves the copy and the paste.

<!-- decisions:features TE-08 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TE-08** (feature, In, chat only, proof: scenario) "Run in terminal" on a code block (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: A code block in a message has "Run in terminal". The command runs in a terminal of the thread.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/chat/MarkdownCodeBlock.tsx`
    - `.repos/t3code/apps/web/src/components/chat/useChatTerminalActions.ts`
    - `.repos/t3code/apps/web/src/components/ChatMarkdown.tsx`
    - `.repos/t3code/apps/web/src/components/chat/MarkdownCodeBlock.logic.ts`
    - `.repos/t3code/apps/web/src/components/chat/TimelineAssistantRows.tsx`
    - `.repos/t3code/apps/web/src/components/ChatView.tsx`
    - `.repos/t3code/apps/web/src/lib/projectScriptTerminal.ts`
    - `.repos/t3code/apps/web/src/components/terminal/useThreadTerminalActions.ts`
    - `.repos/t3code/apps/web/src/components/terminal/terminalInputWriter.ts`
  - Acceptance lines
    - In [terminal-actions-2.md](terminal-actions-2.md): TE-08.1, TE-08.2, TE-08.3, TE-08.4, TE-08.5, TE-08.6, TE-08.7, TE-08.8
  - Rows that bear on it
    - In [terminal-actions-2.md](terminal-actions-2.md): SP-A3, LP-245, LP-129
    - In [composer-input-mentions-4.md](composer-input-mentions-4.md): CM-41
    - In [composer-input-mentions-3.md](composer-input-mentions-3.md): GC-01
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The question before a close

A close ends the program in the terminal and removes its output, so a person confirms it. The dialog has no UI prototype, so its lines come from the UI of t3code (CD-04). The row on the General page of Settings has a prototype.

<!-- decisions:features TE-09 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TE-09** (feature, In, chat only, proof: scenario) Confirmation before a terminal closes (N) (S) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: t3code asks before it closes a terminal and stops its process. A setting turns this off.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/lib/terminalCloseConfirm.ts`
    - `.repos/t3code/apps/web/src/components/settings/SettingsPanels.tsx`
    - `.repos/t3code/apps/web/src/components/settings/settingsSearch.ts`
    - `.repos/t3code/apps/web/src/components/ConfirmDialogHost.tsx`
    - `.repos/t3code/apps/web/src/confirmDialog.ts`
    - `.repos/t3code/apps/web/src/components/ThreadTerminalDrawer.tsx`
    - `.repos/t3code/apps/web/src/components/chat/useChatTerminalActions.ts`
    - `.repos/t3code/apps/web/src/hooks/useRightPanelSurfaceClose.ts`
    - `.repos/t3code/apps/web/src/components/chat/useChatShortcuts.ts`
    - `.repos/t3code/apps/web/src/lib/terminalCloseShortcut.ts`
    - `.repos/t3code/apps/web/src/components/terminal/useThreadTerminalActions.ts`
    - `.repos/t3code/apps/web/src/components/terminal/closingTerminals.ts`
  - Acceptance lines
    - In [terminal-actions-2.md](terminal-actions-2.md): TE-09.1, TE-09.2, TE-09.3, TE-09.4, TE-09.5, TE-09.6, TE-09.7, TE-09.8, TE-09.9, TE-09.10, TE-09.11, TE-09.12, TE-09.13, TE-09.14, TE-09.15, TE-09.16
  - Rows that bear on it
    - In [diffs-files-6.md](diffs-files-6.md): FS-R1
    - In [terminal-actions-2.md](terminal-actions-2.md): SP-GE-24, SP-GE-20, KB-61
    - In [notifications-3.md](notifications-3.md): SP-GE-35
    - In [mcp-project-skills-4.md](mcp-project-skills-4.md): SET-02
    - In [diffs-files-3.md](diffs-files-3.md): AS-304, CD-04
    - In [harness-setup-accounts-5.md](harness-setup-accounts-5.md): MA-1144
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## A program that runs

A person sees in the thread list which thread has a program in a terminal, and goes to it from there. The name of a terminal helps to find the correct one.

<!-- decisions:features TE-10 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TE-10** (feature, In, chat only, proof: scenario) Running process indicator (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: The thread row shows "Terminal process running". The terminal label is the name of the running command.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/ThreadStatusIndicators.tsx`
    - `.repos/t3code/apps/web/src/components/sidebar/SidebarThreadRow.tsx`
    - `.repos/t3code/apps/web/src/lib/revealThreadTerminal.ts`
    - `.repos/t3code/apps/web/src/lib/terminalFocus.ts`
    - `.repos/t3code/apps/web/src/state/terminalSessions.ts`
    - `.repos/t3code/apps/web/src/components/PersistentThreadTerminals.tsx`
    - `.repos/t3code/apps/web/src/components/RightPanelTabs.tsx`
    - `.repos/t3code/apps/server/src/terminal/Manager.ts`
    - `.repos/t3code/packages/client-runtime/src/state/terminalSession.ts`
    - `.repos/t3code/packages/shared/src/terminalLabelsCopy.ts`
  - Acceptance lines
    - In [terminal-actions-2.md](terminal-actions-2.md): TE-10.1, TE-10.2, TE-10.3, TE-10.4, TE-10.5, TE-10.6, TE-10.7, TE-10.8, TE-10.9, TE-10.10, TE-10.11
  - Rows that bear on it
    - In [share-handoff-4.md](share-handoff-4.md): LP-98
    - In [terminal-actions-2.md](terminal-actions-2.md): SP-AP-95, SP-AP-80
    - In [terminal-actions-3.md](terminal-actions-3.md): AS-403, AS-5401
    - In [diffs-files-3.md](diffs-files-3.md): CD-04
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Terminals and settlement

A settle puts the work of a thread away. This part joins the settle, by a person or automatic, with the terminals of the thread.

<!-- decisions:features TE-11 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TE-11** (feature, In, chat only, proof: scenario) Terminals and settlement (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: Settle closes idle terminals and the terminals of actions with `stopOnSettle`. A terminal that runs a program holds back automatic settlement.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/thread-sidebar.md`
    - `.repos/t3code/apps/server/src/orchestration-v2/ThreadSettlementService.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/PendingSettleScripts.ts`
    - `.repos/t3code/apps/server/src/terminal/Manager.ts`
    - `.repos/t3code/apps/server/src/project/ProjectSetupScriptRunner.ts`
    - `.repos/t3code/apps/web/src/components/chat/useChatTerminalActions.ts`
  - Acceptance lines
    - In [terminal-actions-3.md](terminal-actions-3.md): TE-11.1, TE-11.2, TE-11.3, TE-11.4, TE-11.5, TE-11.6, TE-11.7, TE-11.8, TE-11.9, TE-11.10, TE-11.11, TE-11.12, TE-11.13
  - Rows that bear on it
    - In [git-workspace-worktrees-10.md](git-workspace-worktrees-10.md): SP-PR-208
    - In [projects-add-17.md](projects-add-17.md): SP-PR-108
    - In [terminal-actions-3.md](terminal-actions-3.md): SP-TH-61, SP-TH-59, SP-TH-88, WR-31, WR-Q12, AS-5502
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The menu and the keys

The menu and the keys move the text into and out of a terminal, and move the view. The terminal has no UI prototype, so its lines come from the UI of t3code (CD-04).

<!-- decisions:features TE-12 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TE-12** (feature, In, chat only, proof: scenario) Terminal menu and keys (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: Menu: Add to chat, Copy, Paste, Jump to latest. Keys scroll by page, jump to start or latest, select all, go to the next terminal. A split group holds 4 terminals.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/terminal.md`
    - `.repos/t3code/apps/web/src/components/ThreadTerminalDrawer.tsx`
    - `.repos/t3code/apps/web/src/terminal/ghostty/surface.ts`
    - `.repos/t3code/apps/web/src/keybindings.ts`
    - `.repos/t3code/apps/web/src/lib/cycleThreadTerminal.ts`
    - `.repos/t3code/apps/web/src/lib/terminalFocus.ts`
    - `.repos/t3code/apps/web/src/lib/terminalContext.ts`
    - `.repos/t3code/apps/web/src/components/chat/useChatTerminalActions.ts`
    - `.repos/t3code/apps/web/src/components/chat/useChatShortcuts.ts`
    - `.repos/t3code/apps/web/src/terminalUiStateStore.ts`
    - `.repos/t3code/apps/web/src/rightPanelStore.ts`
    - `.repos/t3code/apps/web/src/types.ts`
    - `.repos/t3code/packages/shared/src/keybindings.ts`
  - Acceptance lines
    - In [terminal-actions-3.md](terminal-actions-3.md): TE-12.1, TE-12.2, TE-12.3, TE-12.4, TE-12.5, TE-12.6, TE-12.7, TE-12.8, TE-12.9, TE-12.10, TE-12.11, TE-12.12, TE-12.13
    - In [terminal-actions-4.md](terminal-actions-4.md): TE-12.14, TE-12.15, TE-12.16, TE-12.17, TE-12.18, TE-12.19, TE-12.20, TE-12.21, TE-12.22, TE-12.23, TE-12.24, TE-12.25, TE-12.26, TE-12.27, TE-12.28, TE-12.29, TE-12.30
  - Rows that bear on it
    - In [settings-frame-17.md](settings-frame-17.md): SET-11, KB-1
    - In [settings-frame-12.md](settings-frame-12.md): SET-12
    - In [settings-keybindings-app-11.md](settings-keybindings-app-11.md): SP-KB-Q4, SP-KB-311
    - In [diffs-files-3.md](diffs-files-3.md): CD-04
    - In [terminal-actions-4.md](terminal-actions-4.md): KB-63, KB-65, KB-67, KB-68, AS-314, AS-5409
    - In [settings-keybindings-app-12.md](settings-keybindings-app-12.md): KB-64, KB-66, AS-3405
    - In [settings-keybindings-app-10.md](settings-keybindings-app-10.md): SP-KB-227
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Environment variables

A command in a terminal can find its thread, its Project folder and its worktree folder from the environment.

<!-- decisions:features TE-13 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TE-13** (feature, In, chat only, proof: scenario) Terminal environment variables (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: Each terminal has `T3CODE_THREAD_ID` and `TERM_PROGRAM=t3code`. Project actions also get `T3CODE_PROJECT_ROOT` and `T3CODE_WORKTREE_PATH`.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/server/src/terminal/Manager.ts`
    - `.repos/t3code/packages/shared/src/projectScripts.ts`
    - `.repos/t3code/apps/web/src/components/terminal/useThreadTerminalActions.ts`
    - `.repos/t3code/apps/web/src/components/PersistentThreadTerminals.tsx`
    - `.repos/t3code/apps/server/src/preview/PortScanner.ts`
    - `.repos/t3code/apps/server/src/project/ProjectSetupScriptRunner.ts`
  - Acceptance lines
    - In [terminal-actions-4.md](terminal-actions-4.md): TE-13.1, TE-13.2, TE-13.3, TE-13.4, TE-13.5, TE-13.6, TE-13.7, TE-13.8, TE-13.9, TE-13.10, TE-13.11
  - Rows that bear on it
    - In [terminal-actions-4.md](terminal-actions-4.md): DA-02, AS-5501
    - In [git-branches-commit-3.md](git-branches-commit-3.md): PF-18
    - In [composer-input-mentions-3.md](composer-input-mentions-3.md): GC-01
    - In [composer-input-mentions-4.md](composer-input-mentions-4.md): CM-41
<!-- prettier-ignore-end -->
<!-- decisions:end -->
