# Diffs and files: the diff pane, comments, the file viewer and checkpoints

This area is about how a person looks at the work of an agent. The tab "Diff" of the right panel shows
what changed. The tab "Files" and the file picker open the files of the working folder. A person reads
or edits a file beside the conversation, and writes comments on lines for the agent. Under the turn
diff is the checkpoint that Cogwork takes at each turn.

The rewind, the ref to compare with, the diff toolbar, the file actions and the search in a rendered
file are in the area `diffs-rewind-toolbar`. The right panel that holds these tabs is in
[threads-panel.md](threads-panel.md).

## Diff pane with its sources

A person sees the changes of a turn, of the working folder, of the branch or of one commit.

<!-- decisions:features DI-01 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **DI-01** (feature, In, chat only, proof: scenario) Diff pane with its sources · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: A panel shows changes from one of four sources: one turn, uncommitted, the branch against its base, or one of the last 100 commits.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/diffs.md`
    - `.repos/t3code/apps/web/src/components/DiffPanel.tsx`
    - `.repos/t3code/apps/web/src/components/DiffPanelShell.tsx`
    - `.repos/t3code/apps/web/src/components/diffs/StyledDiffCodeView.tsx`
    - `.repos/t3code/apps/web/src/components/diffs/useReviewFilePatches.ts`
    - `.repos/t3code/apps/web/src/components/diffs/diffHeaderClick.ts`
    - `.repos/t3code/apps/web/src/components/diffs/useCodeViewScrollRestore.ts`
    - `.repos/t3code/apps/web/src/diffPanelStore.ts`
    - `.repos/t3code/apps/web/src/lib/diffRendering.ts`
    - `.repos/t3code/apps/web/src/lib/diffFileContents.ts`
    - `.repos/t3code/apps/web/src/lib/diffCollapse.ts`
    - `.repos/t3code/apps/web/src/components/chat/useRightPanelActions.ts`
    - `.repos/t3code/packages/client-runtime/src/state/review.ts`
    - `.repos/t3code/packages/client-runtime/src/state/threadRepositories.ts`
    - `.repos/t3code/apps/server/src/review/ReviewService.ts`
    - `.repos/t3code/apps/server/src/vcs/GitVcsDriverCore.ts`
    - `.repos/t3code/apps/server/src/vcs/VcsStatusBroadcaster.ts`
    - `.repos/t3code/apps/web/src/components/diffs/AnnotatableCodeView.tsx`
    - `.repos/t3code/apps/server/src/checkpointing/CheckpointDiffQuery.ts`
  - Acceptance lines
    - In [diffs-files-2.md](diffs-files-2.md): DI-01.1, DI-01.2, DI-01.3, DI-01.4, DI-01.5, DI-01.6, DI-01.7, DI-01.8, DI-01.9, DI-01.10, DI-01.11, DI-01.12, DI-01.13, DI-01.14, DI-01.15, DI-01.16, DI-01.17, DI-01.18, DI-01.19, DI-01.20, DI-01.21, DI-01.22, DI-01.23, DI-01.24, DI-01.25, DI-01.26, DI-01.27, DI-01.28, DI-01.29, DI-01.30, DI-01.55, DI-01.56, DI-01.57, DI-01.58, DI-01.59, DI-01.60, DI-01.61, DI-01.62, DI-01.63, DI-01.64, DI-01.65, DI-01.66, DI-01.67, DI-01.68, DI-01.69
    - In [diffs-files-3.md](diffs-files-3.md): DI-01.31, DI-01.32, DI-01.33, DI-01.34, DI-01.35, DI-01.36, DI-01.37, DI-01.38, DI-01.39, DI-01.40, DI-01.41, DI-01.42, DI-01.43, DI-01.44, DI-01.45, DI-01.46, DI-01.47, DI-01.48, DI-01.49, DI-01.50, DI-01.51, DI-01.52, DI-01.53, DI-01.54
  - Rows that bear on it
    - In [diffs-files-3.md](diffs-files-3.md): GC-41, GC-42, GC-43, GC-44, GC-A1, CD-04, KB-70, LP-150, SP-DI-4, MA-616, AS-304, WR-67, SP-GE-27
    - In [composer-input-mentions-5.md](composer-input-mentions-5.md): MA-905
    - In [composer-commands-drafts-6.md](composer-commands-drafts-6.md): SP-AP-152, SP-AP-136, SP-AP-141, SP-AP-180
    - In [diffs-files-4.md](diffs-files-4.md): SP-SC-119, FS-A2, PM-20, SET-07, AS-4401, AS-4402, SP-Q505
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Diff navigation

A person finds one file or one word in a large diff.

<!-- decisions:features DI-02 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **DI-02** (feature, In, chat only, proof: scenario) Diff navigation · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: A file tree, `mod+f` to find in the diff, and a filter that hides test files .
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/diffs.md`
    - `.repos/t3code/apps/web/src/components/DiffPanel.tsx`
    - `.repos/t3code/apps/web/src/components/diffs/DiffFileTree.tsx`
    - `.repos/t3code/apps/web/src/components/diffs/diffFileTree.logic.ts`
    - `.repos/t3code/apps/web/src/components/diffs/useCodeViewFileReveal.ts`
    - `.repos/t3code/apps/web/src/components/diffs/useHideTestFiles.ts`
    - `.repos/t3code/apps/web/src/components/files/FileExplorerPane.tsx`
    - `.repos/t3code/apps/web/src/components/files/fileTreeExpansion.ts`
    - `.repos/t3code/apps/web/src/components/diffs/StyledDiffCodeView.tsx`
    - `.repos/t3code/packages/shared/src/changedFileKind.ts`
    - `.repos/t3code/packages/client-runtime/src/diffFileOrder.ts`
  - Acceptance lines
    - In [diffs-files-4.md](diffs-files-4.md): DI-02.28, DI-02.29, DI-02.30, DI-02.31, DI-02.32, DI-02.33, DI-02.34, DI-02.35, DI-02.36, DI-02.37, DI-02.38, DI-02.39, DI-02.40, DI-02.41, DI-02.42, DI-02.43, DI-02.1, DI-02.2, DI-02.3, DI-02.4, DI-02.5, DI-02.6, DI-02.7, DI-02.8, DI-02.9, DI-02.10, DI-02.11, DI-02.12, DI-02.13, DI-02.14, DI-02.15, DI-02.16, DI-02.17
    - In [diffs-files-5.md](diffs-files-5.md): DI-02.18, DI-02.19, DI-02.20, DI-02.21, DI-02.22, DI-02.23, DI-02.24, DI-02.25, DI-02.26, DI-02.27
  - Rows that bear on it
    - In [diffs-files-3.md](diffs-files-3.md): GC-A1, CD-04
    - In [diffs-files-5.md](diffs-files-5.md): KB-12
    - In [diffs-files-4.md](diffs-files-4.md): SET-07
    - In [composer-commands-drafts-6.md](composer-commands-drafts-6.md): AS-4503
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Diff settings

A person selects how each diff looks, and which panel opens by itself when a turn ends.

<!-- decisions:features DI-03 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **DI-03** (feature, In, chat only, proof: scenario) Diff settings (S) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: Unified or split layout, colour set, hide whitespace, files open or closed, open panels when a turn ends.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/diffs.md`
    - `.repos/t3code/apps/web/src/routes/_chat.settings.diffs.tsx`
    - `.repos/t3code/apps/web/src/components/settings/SettingsPanels.tsx`
    - `.repos/t3code/apps/web/src/components/DiffPanel.tsx`
    - `.repos/t3code/apps/web/src/diffPanelStore.ts`
    - `.repos/t3code/apps/web/src/hooks/useProactivePanels.ts`
    - `.repos/t3code/apps/web/src/appInit.tsx`
    - `.repos/t3code/apps/web/src/index.css`
    - `.repos/t3code/packages/contracts/src/settings.ts`
    - `.repos/t3code/apps/web/src/components/ChatView.logic.ts`
  - Acceptance lines
    - In [diffs-files-5.md](diffs-files-5.md): DI-03.38, DI-03.39, DI-03.40, DI-03.41, DI-03.42, DI-03.43, DI-03.44, DI-03.45, DI-03.46, DI-03.47, DI-03.1, DI-03.2, DI-03.3, DI-03.4, DI-03.5, DI-03.6, DI-03.7, DI-03.8, DI-03.9, DI-03.10, DI-03.11, DI-03.12, DI-03.13, DI-03.14, DI-03.15, DI-03.16, DI-03.17, DI-03.18, DI-03.19, DI-03.20, DI-03.21, DI-03.22, DI-03.23, DI-03.24, DI-03.25, DI-03.26, DI-03.27, DI-03.28, DI-03.29, DI-03.30, DI-03.31, DI-03.32, DI-03.33, DI-03.34, DI-03.35
    - In [diffs-files-6.md](diffs-files-6.md): DI-03.36, DI-03.37
  - Rows that bear on it
    - In [diffs-files-6.md](diffs-files-6.md): FS-R1, SP-DI-1, SP-DI-2, SP-DI-3, SP-DI-5, SP-DI-6, SP-DI-7, SP-DI-8, SP-DI-9, SP-DI-10, SP-DI-11, SP-DI-12, SP-DI-13, SP-DI-14, SP-DI-15, SP-DI-16, SP-Q103, SP-FR-24, SP-FR-64, SP-FR-69, SP-FR-99, SP-FR-110, SP-FR-112, SP-FR-116, SP-FR-117, SP-FR-132, SP-FR-144
    - In [diffs-files-3.md](diffs-files-3.md): GC-A1, SP-DI-4
    - In [composer-input-mentions-2.md](composer-input-mentions-2.md): SP-CH-20, SP-FR-109
    - In [diffs-files-7.md](diffs-files-7.md): SP-FR-146, SP-FR-214, SP-FR-251, SP-GE-45, SP-GE-58, SP-Q15, AS-307, RD-2110, AS-4405, SP-FR-138
    - In [deletion-desktop.md](deletion-desktop.md): MA-328
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Comments on diff lines and file lines

A person collects remarks on many lines and sends them to the agent in one message.

<!-- decisions:features DI-04 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **DI-04** (feature, In, chat only, proof: scenario) Comments on diff lines and file lines · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: The person selects lines in a diff or a file and writes a comment. The comments go to the composer as chips, and one message sends them all.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/diffs.md`
    - `.repos/t3code/apps/web/src/components/diffs/DiffCommentAnnotation.tsx`
    - `.repos/t3code/apps/web/src/components/diffs/AnnotatableCodeView.tsx`
    - `.repos/t3code/apps/web/src/components/diffs/commentSubmitShortcut.ts`
    - `.repos/t3code/apps/web/src/components/files/FilePreviewPanel.tsx`
    - `.repos/t3code/apps/web/src/components/files/fileCommentAnnotations.ts`
    - `.repos/t3code/apps/web/src/reviewCommentContext.ts`
    - `.repos/t3code/apps/web/src/composerDraftStore.ts`
    - `.repos/t3code/apps/web/src/lib/composerContextRecords.ts`
    - `.repos/t3code/apps/web/src/components/composerContextPresentation.tsx`
    - `.repos/t3code/apps/web/src/components/chat/UserMessageContextChips.tsx`
    - `.repos/t3code/apps/web/src/components/chat/UserMessageReviewCommentCard.tsx`
    - `.repos/t3code/packages/shared/src/diffExcerpt.ts`
  - Acceptance lines
    - In [diffs-files-7.md](diffs-files-7.md): DI-04.29, DI-04.30, DI-04.1, DI-04.2, DI-04.3, DI-04.4, DI-04.5, DI-04.6, DI-04.7, DI-04.8, DI-04.9, DI-04.10, DI-04.11, DI-04.12, DI-04.13, DI-04.14, DI-04.15, DI-04.16, DI-04.17, DI-04.18, DI-04.19, DI-04.20, DI-04.21, DI-04.22, DI-04.23, DI-04.24, DI-04.25
    - In [diffs-files-8.md](diffs-files-8.md): DI-04.26, DI-04.27, DI-04.28
  - Rows that bear on it
    - In [diffs-files-3.md](diffs-files-3.md): GC-A1, CD-04
    - In [composer-commands-drafts-4.md](composer-commands-drafts-4.md): LP-290, LP-233, MA-434, AS-4202
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## File viewer and editor

A person reads or corrects a file and keeps the conversation in view.

<!-- decisions:features DI-05 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **DI-05** (feature, In, chat only, proof: scenario) File viewer and editor · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: A file opens beside the conversation. The person reads it or edits it. Files outside the workspace are read-only.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/diffs.md`
    - `.repos/t3code/apps/web/src/components/files/FilePreviewPanel.tsx`
    - `.repos/t3code/apps/web/src/components/files/FileBreadcrumbs.tsx`
    - `.repos/t3code/apps/web/src/components/files/filePath.ts`
    - `.repos/t3code/apps/web/src/components/files/filePreviewMode.ts`
    - `.repos/t3code/apps/web/src/components/files/fileSaveSessions.ts`
    - `.repos/t3code/apps/web/src/components/files/fileSaveCoordinator.ts`
    - `.repos/t3code/apps/web/src/components/files/fileEditorDismissal.ts`
    - `.repos/t3code/apps/web/src/components/files/useEditableAfterHighlight.ts`
    - `.repos/t3code/apps/web/src/components/files/ReadOnlySourcePreview.tsx`
    - `.repos/t3code/apps/web/src/components/files/LargeFilePreview.tsx`
    - `.repos/t3code/apps/web/src/components/files/fileSurfaceChrome.tsx`
    - `.repos/t3code/apps/web/src/components/files/projectFilesQueryState.ts`
    - `.repos/t3code/apps/web/src/diffFileActions.ts`
    - `.repos/t3code/apps/server/src/workspace/WorkspaceFileSystem.ts`
    - `.repos/t3code/apps/web/src/components/files/LargeTextViewer.tsx`
  - Acceptance lines
    - In [diffs-files-8.md](diffs-files-8.md): DI-05.28, DI-05.29, DI-05.30, DI-05.31, DI-05.32, DI-05.33, DI-05.37, DI-05.38, DI-05.39, DI-05.40, DI-05.41, DI-05.42, DI-05.1, DI-05.2, DI-05.3, DI-05.4, DI-05.5, DI-05.6, DI-05.7, DI-05.8, DI-05.9, DI-05.10, DI-05.11, DI-05.12, DI-05.13, DI-05.14, DI-05.15, DI-05.16, DI-05.17, DI-05.18, DI-05.19, DI-05.20, DI-05.21, DI-05.22, DI-05.23, DI-05.24, DI-05.25, DI-05.26
    - In [diffs-files-9.md](diffs-files-9.md): DI-05.27
  - Rows that bear on it
    - In [diffs-files-3.md](diffs-files-3.md): GC-A1, CD-04, MA-616, WR-67, AS-304
    - In [diffs-files-9.md](diffs-files-9.md): LP-251, RD-634, KB-85, AS-4406
    - In [composer-commands-drafts-6.md](composer-commands-drafts-6.md): SP-AP-152, SP-AP-136, SP-AP-141, SP-AP-180, AS-4503
    - In [diffs-files-4.md](diffs-files-4.md): SET-07
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## File browser and quick file picker

A person opens a file from the tree of the working folder, or by a part of its name.

<!-- decisions:features DI-06 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **DI-06** (feature, In, chat only, proof: scenario) File browser and quick file picker · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: A tree of the workspace, and a quick picker by name.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/files/FileBrowserPanel.tsx`
    - `.repos/t3code/apps/web/src/components/files/useDirectoryEntries.ts`
    - `.repos/t3code/apps/web/src/components/files/fileTreeExpansion.ts`
    - `.repos/t3code/apps/web/src/components/files/fileTreePathReconciliation.ts`
    - `.repos/t3code/apps/web/src/components/files/fileTreeDragMention.ts`
    - `.repos/t3code/apps/web/src/components/files/FileExplorerPane.tsx`
    - `.repos/t3code/apps/web/src/components/files/ProjectFilePicker.tsx`
    - `.repos/t3code/apps/web/src/components/files/ProjectFilePicker.logic.ts`
    - `.repos/t3code/apps/web/src/components/files/projectFilesQueryState.ts`
    - `.repos/t3code/apps/web/src/hooks/useActiveProjectTarget.ts`
    - `.repos/t3code/apps/web/src/components/CommandPalette.tsx`
    - `.repos/t3code/apps/web/src/shortcuts/commandPaletteCommands.ts`
    - `.repos/t3code/apps/server/src/workspace/WorkspaceEntries.ts`
    - `.repos/t3code/apps/server/src/workspace/WorkspaceSearchIndex.ts`
  - Acceptance lines
    - In [diffs-files-9.md](diffs-files-9.md): DI-06.39, DI-06.40, DI-06.41, DI-06.42, DI-06.43, DI-06.44, DI-06.45, DI-06.46, DI-06.47, DI-06.48, DI-06.49, DI-06.50, DI-06.1, DI-06.2, DI-06.3, DI-06.4, DI-06.5, DI-06.6, DI-06.7, DI-06.8, DI-06.9, DI-06.10, DI-06.11, DI-06.12, DI-06.13, DI-06.14, DI-06.15, DI-06.16, DI-06.17, DI-06.18, DI-06.19, DI-06.20, DI-06.21, DI-06.22, DI-06.23, DI-06.24, DI-06.25, DI-06.26
    - In [diffs-files-10.md](diffs-files-10.md): DI-06.27, DI-06.28, DI-06.29, DI-06.30, DI-06.31, DI-06.32, DI-06.33, DI-06.34, DI-06.35, DI-06.36, DI-06.37, DI-06.38
  - Rows that bear on it
    - In [diffs-files-3.md](diffs-files-3.md): GC-A1, CD-04, MA-616, WR-67, AS-304
    - In [diffs-files-10.md](diffs-files-10.md): LP-148, LP-153, KB-3, AS-306, LP-149, AS-3201
    - In [diffs-files-5.md](diffs-files-5.md): KB-12
    - In [diffs-files-4.md](diffs-files-4.md): SET-07
    - In [diffs-files-9.md](diffs-files-9.md): AS-4406
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The next sections

The sections that come after this point are in these files:

- [diffs-files-14.md](diffs-files-14.md)
