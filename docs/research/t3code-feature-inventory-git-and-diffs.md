# t3code feature inventory: Git, diffs, checkpoints, and terminal

Part of the [t3code feature inventory](./t3code-feature-inventory.md). Date: 2026-12-03. Resolves
[#1515](https://github.com/audio-dog/cogwork/issues/1515).

The index gives the terms, the evidence labels (**[S]**, **[D]**, **[I]**), and the path prefixes.

## Git, branches, and worktrees (15 features)

In t3code a person selects the branch and the checkout for each thread. In Cogwork the Engine does
that: the **Worktree manager** makes the worktree of a `full` Run, and the Engine owns push.

| ID | Feature | The person sees and does | Agents | t3code source | Cogwork today | Out of scope |
|---|---|---|---|---|---|---|
| GI-01 | Workspace mode | For each thread the person selects Local (the main checkout) or New worktree (its own branch and folder). | all | `user/thread-sidebar.md`; `web/components/BranchToolbarEnvModeSelector.tsx` | Partial: the Permission profile decides. `full` gets a branch worktree; `read-only` gets the Workspace checkout (`eng/worktree.ts`) | — |
| GI-02 | Branch and base branch pickers | The person selects the branch of the thread and the base branch of a new worktree. | all | `user/keybindings.md`; `web/components/BranchPicker.tsx` | none. The Engine names the branch (`eng/worktree-naming.ts`) | — |
| GI-03 | Use a worktree again | "New thread in this worktree" **[D]**, and `mod+shift+l` for the previous worktree. | all | `user/thread-sidebar.md`; `web/components/PreviousWorktreeItemContent.tsx` | Partial: Runs on the same branch share one worktree **[I]** | — |
| GI-04 | Branch naming rules | A fixed prefix (`t3/`), a prefix that the model selects (`feat/`, `fix/`), or custom instructions. | all | `user/project-settings.md`; `web/components/settings/BranchNamingSettings.tsx` | Partial: the Link key is the branch prefix (`eng/worktree-link-key.ts`) | — |
| GI-05 | Git actions | From the thread the person commits, pushes, and opens a pull request. A model writes the messages. Each repository has its own actions. | all | `user/source-control.md`; `web/components/GitActionsControl.tsx` | Partial: the Engine pushes and opens the pull request (`eng/publish-pull-request-tool.ts`). A person has no button | — |
| GI-06 | Initialize Git | A button runs `git init` in a folder that is not a repository. | all | `user/thread-sidebar.md`; `web/components/GitActionsControl.tsx` | none | — |
| GI-07 | Worktree setup card | The thread shows the progress of the setup actions for a new worktree. The agent starts at once or waits. | all | `user/t3-json.md`; `web/components/chat/WorktreeSetupCard.tsx` | Partial: Worktree setup runs with no card (`eng/worktree-setup-tool.ts`) | — |
| GI-08 | Worktree settings | Location of worktrees, submodules, sparse checkout, fast checkout on macOS (Labs). | all | `user/project-settings.md`; `web/components/settings/WorktreesSettings.tsx` | Partial: Worktree settings of a Workspace (`eng/worktree-settings.ts`) | — |
| GI-09 | Worktree cleanup | Rules delete old worktrees (inactive days, merged pull request, settled thread). Delete now shows what it removed and kept. Local changes are safe. | all | `user/project-settings.md`; `web/worktreeCleanup.ts` | Partial: the Worktree manager removes idle worktrees (`eng/worktree-maintenance.ts`); `cogwork worktree` (`cli/worktree-commands.ts`) | — |
| GI-10 | Custom worktree layout | `t3.json` gives `create` and `remove` commands. The person approves the exact command text first. | all | `user/multi-repo-projects.md`; `web/components/WorktreeLayoutApprovalDialogHost.tsx` | none | — |
| GI-11 | Repositories for a worktree thread | In a project with many repositories, the person selects which ones get a worktree. | all | `user/multi-repo-projects.md`; `web/components/WorktreeRepositoriesControl.tsx` | none | — |
| GI-12 | Worktree handoff by the agent **[S]** | An agent moves its thread into a worktree and merges back (`t3_worktree_handoff`, `merge_back`). | agents with t3code MCP tools | `srv/mcp/WorktreeMcpService.ts`; `con/worktreeMcp.ts` | none | — |
| GI-13 | Keep the default branch current | A setting fast-forwards a clean default-branch checkout from its upstream. | all | `user/project-settings.md`; `web/components/settings/ProjectDefaultsSettings.tsx` | Partial: the Engine refreshes the base before it opens a pull request (`packages/engine/GLOSSARY-coordination.md`) | — |
| GI-14 | Branch switch guard | Threads that share a checkout share its branch. t3code blocks a branch switch while one runs. | all | `user/thread-sidebar.md`; `web/components/BranchToolbar.logic.ts` | Partial: a Run holds its worktree until it ends (`packages/engine/GLOSSARY-coordination.md`) | — |
| GI-15 | Open in an editor **[S]** | A picker opens the folder or a file in an installed editor or the file manager. A shortcut opens the favourite editor. | all | `web/components/chat/OpenInPicker.tsx`; `con/editor.ts` | none | — |

## Diffs, checkpoints, and undo (12 features)

| ID | Feature | The person sees and does | Agents | t3code source | Cogwork today | Out of scope |
|---|---|---|---|---|---|---|
| DI-01 | Diff pane | A panel shows changes from one of four sources: one turn, uncommitted, the branch against its base, or one of the last 100 commits. | all | `user/diffs.md`; `web/components/DiffPanel.tsx` | Partial: diff Steps in the Run transcript, from the File-diff feed (`rend/features/run-transcript.ts`; `eng/tools/file-diff-feed.ts`) | — |
| DI-02 | Diff navigation | A file tree, `mod+f` to find in the diff, and a filter that hides test files **[S]**. | all | `user/diffs.md`; `web/components/diffs/DiffFileTree.tsx` | none | — |
| DI-03 | Diff settings | Unified or split layout, colour set, hide whitespace, files open or closed, open panels when a turn ends. | all | `user/diffs.md`; `web/routes/_chat.settings.diffs.tsx` | none | — |
| DI-04 | Inline review comments | The person selects lines in a diff or a file and writes a comment. The comments go to the composer as chips, and one message sends them all. | all | `user/diffs.md`; `web/components/diffs/DiffCommentAnnotation.tsx` | none | — |
| DI-05 | File viewer and editor | A file opens beside the conversation. The person reads it or edits it. Files outside the workspace are read-only. | all | `user/diffs.md`; `web/components/files/FilePreviewPanel.tsx` | Placeholder: the file surface says "No preview yet" (`rend/components/file-surface.tsx`) | — |
| DI-06 | File browser and file picker | A tree of the workspace, and a quick picker by name. | all | `user/diffs.md`; `web/components/files/FileBrowserPanel.tsx` | none | — |
| DI-07 | Rich file previews | Rendered and raw views for Markdown, HTML, CSV, TSV; PDF; ZIP. Also Office files, EPUB, notebooks, fonts, Mermaid **[S]**. | all | `user/diffs.md`; `web/components/files/OfficeViewer.tsx` | none | — |
| DI-08 | Checkpoint for each turn | t3code saves the workspace state at each turn in a hidden Git ref. The person sees the diff of that turn. | all (`appCanCheckpointFilesystem`) | `internals/01_architecture.md`; `srv/checkpointing/CheckpointStore.ts` | none. The File-diff feed compares with the base SHA of the Run only | — |
| DI-09 | Edit from here (rewind) | Under a sent message, the person rewinds the conversation to that point and gets the message back in the composer. "Revert files too" also restores the files. | Claude, Codex, Cursor SDK roll back their conversation. ACP agents start a new session. Muse Code: no rewind | `user/composer.md`; `web/components/chat/useTimelineRewind.ts` | none. Start over deletes all records of a Work item, not one step (`rend/components/start-over-dialog.tsx`) | — |
| DI-10 | Rewind across repositories | A rewind restores each repository that has an earlier snapshot and reports the ones it skipped. | as DI-09 | `user/multi-repo-projects.md`; `srv/checkpointing/Diffs.ts` | none | — |
| DI-11 | Open diff from the activity log | A file change in the activity log has Open diff. | all | `user/activity-log.md`; `web/components/chat/V2ItemInspector.tsx` | Partial: a diff Step opens in the transcript row (`rend/components/run-transcript.tsx`) | — |
| DI-12 | Change count for a turn **[S]** | Each turn shows lines added and removed. | all | `web/components/chat/DiffStatLabel.tsx` | none | — |

## Terminal (7 features)

| ID | Feature | The person sees and does | Agents | t3code source | Cogwork today | Out of scope |
|---|---|---|---|---|---|---|
| TE-01 | Terminal for each thread | A drawer holds terminals that run on the machine of the thread. The person adds, splits, and closes them. | all | `user/terminal.md`; `web/components/ThreadTerminalDrawer.tsx` | Placeholder: the Terminal surface says "Terminal sessions will appear here" (`rend/components/terminal-surface.tsx`) | — |
| TE-02 | Scrollback that stays | Each terminal keeps 5,000 lines on the server. They are there after a reconnect. | all | `user/terminal.md`; `srv/terminal/Manager.ts` | none | — |
| TE-03 | Terminal as a panel tab | A terminal also opens as a tab in the right panel. | all | `user/thread-sidebar.md`; `web/components/RightPanelTabs.tsx` | Placeholder (as TE-01) | — |
| TE-04 | Terminal text as context | The person selects terminal output and adds it to the composer as a chip. | all | `user/composer.md`; `web/components/chat/TerminalContextInlineChip.tsx` | none | — |
| TE-05 | Links in the terminal **[S]** | A URL or a file path in the terminal opens in the browser panel or the file viewer. | all | `web/terminal-links.ts` | none | — |
| TE-06 | Running dev servers | The thread details list the local servers that the terminals or the agent started, with ports. A click opens one in the browser panel. Stop ends it. | all. Agent servers: Claude **[D]** | `user/thread-sidebar.md`; `web/components/chat/ThreadServersPanel.tsx` | none | — |
| TE-07 | Shell selection | `T3CODE_TERMINAL_SHELL` sets the shell of new terminals. | all | `user/terminal.md`; `srv/terminal/Manager.ts` | none | — |
