# Audit: Git, branches, worktrees (GI); diffs, checkpoints, undo (DI); terminal (TE)

Old commit `cb0bdcc00b8b`, latest `61ee644f16f3`. **S** = read in source, **D** = read in docs. Paths use the prefixes of the index (`web/`, `srv/`, `con/`, `pkg/`, `user/`). I did not run t3code.

## 1. New features

"missed" = in the source at the old commit, with no row. "added" = added after the old commit.

| ID | Feature | The person sees and does | Agents | Evidence | Origin | Out of scope |
|---|---|---|---|---|---|---|
| GI-16 | Start a worktree from the remote | A "Start from remote" switch on a base branch, and a setting "Start new worktrees from remote by default". | all | S `web/components/BranchPicker.tsx`, `web/components/settings/WorktreesSettings.tsx` | missed | — |
| GI-17 | Create a branch or check out a pull request in the branch picker | A new name creates a branch and switches to it. A pull request reference shows "Checkout PR". The menu copies the branch name. | all | S `web/components/BranchToolbarBranchSelector.tsx` | missed | — |
| GI-18 | Commit dialog | The person selects the files, writes a message or leaves it empty for a generated one, then selects Commit or "Commit on new branch". | all | S `web/components/GitActionsControl.tsx` | missed | — |
| GI-19 | Pull | When the branch is behind its upstream, the Git action is Pull. A diverged branch shows a hint only. | all | S `web/components/GitActionsControl.logic.ts` | missed | — |
| GI-20 | Default branch guard | A commit, push, or pull request on the default branch asks first. The person continues, or selects "Check out feature branch & continue". | all | S same two files | missed | — |
| GI-21 | Branch changed banner | A Local thread shows "Branch changed from X" when the checkout is on a different branch. "Restore branch" switches back after a warning about uncommitted changes. | all | S `web/components/chat/ThreadActivityBanners.tsx`, `web/components/chat/ChatOverlayHosts.tsx` | missed | — |
| GI-22 | Resolve conflicts with the agent | A linked pull request with conflicts shows Resolve. The tooltip says the conflicts are resolved in this thread, or the branch is checked out in a new thread. | not checked for each agent | S `web/components/chat/ThreadDetailsPrRow.tsx`, `web/components/pullRequest/PullRequestDetailActions.tsx` | missed | The second button is on the pull request page: pull request review in the app |
| GI-23 | Worktree comes back | After cleanup removed a worktree, the next turn or terminal makes it again from its branch. | all | S `srv/workspace/restoreMissingWorktree.ts` (header and call sites only) | missed | — |
| GI-24 | Worktree status and list tools | The agent reads the worktree of its thread (`t3_worktree_status`) and lists branches and checkouts (`t3_worktree_list`). | Claude, Codex, Cursor SDK (each `supportsMcpTools: true`) | S `srv/mcp/toolkits/worktree/tools.ts` | missed | — |
| GI-25 | Background Git fetch | A setting gives the interval, in seconds, at which t3code refreshes remote branch status. ST-15 has the profile only. | — | S `web/components/settings/BackgroundActivitySettings.tsx` | missed | — |
| DI-13 | Comparison base picker | In Changes, the person selects the ref to compare with: Automatic, a local branch, or its remote version. | all | S `web/components/DiffPanel.tsx` | missed | — |
| DI-14 | Diff toolbar and file header | Refresh, collapse or expand all files, line wrap, copy the file path, open the file in the editor. A large file shows a partial diff with a note. | all | S `web/components/DiffPanel.tsx`, `web/components/diffs/DiffFileStatus.tsx` | missed | — |
| DI-15 | File actions | File tree menu: Open preview, Copy path, Copy mention, Add to chat. Viewer: word wrap, copy contents, save a copy, open in the browser panel. | all | S `web/components/files/FileBrowserPanel.tsx`, `web/components/files/FilePreviewPanel.tsx` | missed | — |
| DI-16 | Find in a file | `mod+f` searches a rendered Markdown file and a PDF. | all | S `web/components/files/RenderedMarkdownFind.tsx`; D `user/keybindings.md` | added | — |
| DI-17 | More file kinds | Images, video, audio; SQLite databases (tables, rows by page); TAR, GZ, JAR; OpenDocument, RTF; a password prompt for protected files; Read aloud for an EPUB. | all | S `pkg/shared/src/filePreview.ts`, `web/components/files/BinaryViewer.tsx`, `FilePasswordPrompt.tsx`, `EpubNarration.tsx` | missed | — |
| TE-08 | Run in terminal | A code block in a message has "Run in terminal". The command runs in a terminal of the thread. | all | S `web/components/chat/MarkdownCodeBlock.tsx`, `web/components/chat/useChatTerminalActions.ts` | missed | — |
| TE-09 | Close confirmation | t3code asks before it closes a terminal and stops its process. A setting turns this off. | all | S `web/lib/terminalCloseConfirm.ts`, `web/components/settings/SettingsPanels.tsx` | missed | — |
| TE-10 | Running process indicator | The thread row shows "Terminal process running". The terminal label is the name of the running command. | all | S `web/components/ThreadStatusIndicators.tsx`, `srv/terminal/Manager.ts` | missed | — |
| TE-11 | Terminals and settlement | Settle closes idle terminals and the terminals of actions with `stopOnSettle`. A terminal that runs a program holds back automatic settlement. | all | D `user/thread-sidebar.md`; S `srv/orchestration-v2/ThreadSettlementService.ts` | missed | — |
| TE-12 | Terminal menu and keys | Menu: Add to chat, Copy, Paste, Jump to latest. Keys scroll by page, jump to start or latest, select all, go to the next terminal. A split group holds 4 terminals. | all | D `user/terminal.md`; S `web/components/ThreadTerminalDrawer.tsx` | missed | — |
| TE-13 | Terminal environment | Each terminal has `T3CODE_THREAD_ID` and `TERM_PROGRAM=t3code`. Project actions also get `T3CODE_PROJECT_ROOT` and `T3CODE_WORKTREE_PATH`. | all | S `srv/terminal/Manager.ts`, `pkg/shared/src/projectScripts.ts` | missed | — |

## 2. Changed rows

No row was removed. The code changes in these areas after the old commit are small.

- **DI-03**: The "open panels" setting now also opens the Subagents tab. Its label is "Open subagents, pull requests, and changes panels proactively". S `web/components/settings/SettingsPanels.tsx`. `user/diffs.md` still has the old label.
- **DI-04**: A draft comment now moves with the lines it quotes when the diff refreshes. S `web/reviewCommentContext.ts` (`relocateDiffReviewComment`).
- **DI-05, DI-07**: The "50 MB" ZIP limit is gone from the docs. A large file opens automatically when the app and the environment are on one machine. A remote file above the limit shows "Load anyway". D `user/diffs.md`; S `web/components/files/fileSurfaceChrome.tsx`.
- **DI-07**: The viewer now lists the contents of a DMG disk image. S `web/components/files/diskImage.ts`. Text in older encodings is now detected. S `pkg/shared/src/filePreview.ts`.
- **TE-05**: Links now include `file://` URLs and paths with spaces below the folder of the terminal. S `web/terminal-links.ts`.
- **TE-06**: The Muse Code adapter now sets `T3CODE_THREAD_ID`, so its servers show too. S `pkg/provider-muse/src/server/adapter.ts`.
- **GI-09**: Cleanup now also handles a pull request checkout with a detached HEAD. S `srv/storageCleanup.ts`.

## 3. Rows that are wrong or that I could not confirm

- **GI-12 (wrong)**: `merge_back` is not a worktree operation. It is `thread.merge_back` (`t3_thread_merge_back`), a context handoff from a forked thread. S `con/orchestrationV2.ts`, `srv/orchestration-v2/ContextHandoffDelivery.ts`. The worktree toolkit has handoff, status, and list only.
- **DI-12 (not confirmed)**: `DiffStatLabel` has one importer, `web/components/DiffPanel.tsx` (file headers), at both commits. I found counts in the Git actions "Changes" total, the commit dialog, and the repository rows of the thread details (`web/components/chat/ThreadRepositorySections.tsx`). I found no count for each turn in the timeline.
- **DI-09 (incomplete)**: "Revert files too" works only for a worktree thread that no other thread or side chat shares. It is disabled in Local. D `user/composer.md`; S `web/components/chat/ChatOverlayHosts.tsx`, `srv/orchestration-v2/CheckpointRestoreSafety.ts`. The Agents column is correct. Pi and OpenCode also roll back.
- **TE-06 (Agents incomplete)**: The docs name Claude only. S: the Claude, Codex, ACP, Pi, and Muse adapters set `T3CODE_THREAD_ID`. I did not find it in `pkg/provider-cursor`, so I could not confirm Cursor SDK.
- **GI-07 (incomplete)**: The card also has Cancel, "Work locally", "Open terminal", and Details. S `web/components/chat/WorktreeSetupCard.tsx`.
- **GI-09 (incomplete)**: The cited `web/worktreeCleanup.ts` supports the "Delete the worktree too?" prompt when the person deletes the last thread of a worktree (S `web/hooks/useThreadActions.ts`). The rules are in `web/components/settings/StorageSettings.tsx`. Cleanup also covers scratch folders (D `user/project-settings.md`).
- **GI-08 (path)**: The worktree location setting is in `web/components/settings/StorageSettings.tsx`, not `WorktreesSettings.tsx`.
- **DI-01 (incomplete)**: A tool call is a fifth source (it overlaps DI-11). A repository picker is beside the source picker.
- **Not found in source**: Git stash, a manual fetch, a revert of one file, and a whole-thread diff other than "Changes". Jujutsu shows in Settings with `implemented: false` (S `srv/sourceControl/SourceControlDiscovery.ts`).

## 4. Open items of the inventory that I resolved

- **"New thread in this worktree" (GI-03)**: This text is not in the source. The action is "New thread on {branch}" in the thread menu. It starts a thread on the same branch and worktree. S `web/components/threadActionMenu.logic.ts`, `web/hooks/useThreadActionMenu.ts`.
- **TE-06 "[D]"**: Now read in source (section 3).
- **`EpubNarration.tsx` (not opened before)**: It is Read aloud for an EPUB (DI-17).

## 5. Coverage

**Read:**
- The part file, the index, the notes, and the other part files (by search, for overlap).
- `user/diffs.md`, `source-control.md`, `terminal.md`, `text-generation.md` in full. The parts of `/tmp/t3code-docs-user.diff` for my areas. `thread-sidebar.md`, `project-settings.md`, `t3-json.md`, `multi-repo-projects.md`, `composer.md`, `keybindings.md`, `cli.md` by search.
- The full diffs of the branch toolbar files, `con/git.ts`, `con/terminal.ts`, `web/terminal-links.ts`, the worktree MCP toolkit, and the first half of the diff of `DiffPanel.tsx`, `GitActionsControl.tsx`, and `web/components/diffs/`.
- The UI strings of the Git actions, diff panel, file panel, terminal drawer, worktree setup card, and storage settings at the latest commit.
- `con/keybindings.ts` and the settings keys in `con/settings.ts`.
- A check that each path cited in the 34 rows is at the latest commit: all are.

**Read in part (search, comments, or changed lines only):**
- `srv/vcs/GitVcsDriverCore.ts` (2,488 changed lines), `srv/git/GitManager.ts`, `srv/terminal/Manager.ts`, the checkpoint services, `srv/storageCleanup.ts`, `srv/preview/PortScanner.ts`, `con/orchestrationV2.ts` (command names), `docs/internals/01_architecture.md` (checkpoint lines).

**Not read:**
- `apps/mobile`, and `apps/mobile-nitro`, a second mobile app added after the old commit. It has terminal, Git, and diff review screens.
- `apps/desktop/src` (search only), `srv/peer/handoff/HandoffGit.ts`, the Ghostty terminal core, and all tests.
- The other providers. I read only their capability constants.
