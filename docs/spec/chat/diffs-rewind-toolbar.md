# The rewind, the counts of lines, and the actions on a diff and a file

This area has the ways back and the small controls around a change. A **rewind** takes the conversation
of a thread back to a sent message, and a person can take the files back also. The area also has the
counts of lines of a turn, the ref that a branch is compared with, the toolbar of the tab "Diff", the
actions on a file in the file tree and in the file viewer, and the find in a file. The diff pane, the
file browser and the file viewer are in the area `diffs-files`. A **checkpoint** is the copy of the files
that a rewind restores, and that area has it too.

The tab "Diff", the file tree and the file viewer have no UI prototype. Their lines come from the UI of
t3code (CD-04), with a link to the source.

## Edit from here

A person sees that a turn went in a wrong direction, and wants to write the message again with the
conversation, and maybe the files, as they were before it.

<!-- decisions:features DI-09 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **DI-09** (feature, In, chat only, proof: scenario) Edit from here (rewind); "Revert files too" · Reason: Files: only a worktree thread that no thread shares Change (2026-12-15): **"Revert files too" keeps the rule of t3code:** the thread works in a worktree folder, and no other thread that is not deleted points at the folder or has a live Session there. Two exceptions stay: an idle side chat that changed no file, and a Subagent thread that ended. It is never available in Local mode. · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md) [2](https://github.com/audio-dog/cogwork/issues/1530#issuecomment-7747664764)
  - In t3code: Under a sent message, the person rewinds the conversation to that point and gets the message back in the composer. "Revert files too" also restores the files.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/composer.md`
    - `.repos/t3code/apps/web/src/components/chat/useTimelineRewind.ts`
    - `.repos/t3code/apps/web/src/components/chat/ChatOverlayHosts.tsx`
    - `.repos/t3code/apps/web/src/components/chat/TimelineUserMessageRow.tsx`
    - `.repos/t3code/apps/web/src/components/chat/chatViewSend.ts`
    - `.repos/t3code/apps/web/src/components/ChatView.logic.ts`
    - `.repos/t3code/apps/web/src/session-logic.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Orchestrator.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/CheckpointRollbackService.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/CheckpointRestoreSafety.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/EffectOutbox.ts`
    - `.repos/t3code/apps/server/src/vcs/GitVcsDriver.ts`
    - `.repos/t3code/apps/web/src/components/chat/composerPromptHistory.ts`
    - `.repos/t3code/packages/client-runtime/src/state/threadRepositories.ts`
  - Acceptance lines
    - In [diffs-rewind-toolbar-2.md](diffs-rewind-toolbar-2.md): DI-09.1, DI-09.2, DI-09.3, DI-09.4, DI-09.5, DI-09.6, DI-09.7, DI-09.8, DI-09.9, DI-09.10, DI-09.11, DI-09.12, DI-09.13, DI-09.14, DI-09.15, DI-09.16, DI-09.17, DI-09.18, DI-09.19, DI-09.20, DI-09.21, DI-09.22, DI-09.23, DI-09.24, DI-09.25, DI-09.26, DI-09.27, DI-09.28, DI-09.29, DI-09.30, DI-09.31, DI-09.32, DI-09.33, DI-09.34, DI-09.35, DI-09.36, DI-09.37, DI-09.38, DI-09.39, DI-09.40, DI-09.41, DI-09.42, DI-09.43, DI-09.44, DI-09.45
  - Rows that bear on it
    - In [composer-send-4.md](composer-send-4.md): GC-50, GC-52, GC-A6, PH-82, LP-230, PH-04, LP-234
    - In [composer-send-5.md](composer-send-5.md): GC-51, GC-53, HM-26, AS-4501, AS-4502, AS-4507, AS-4302
    - In [diffs-rewind-toolbar-2.md](diffs-rewind-toolbar-2.md): PH-01
    - In [diffs-rewind-toolbar-3.md](diffs-rewind-toolbar-3.md): PH-10, PH-40, PH-41, PH-51, PH-A2, MA-404, HT-704, HT-705, HT-706, HT-707, HT-708, HT-709, HT-710, HT-717, HT-718, HT-1304, HT-1305
    - In [diffs-rewind-toolbar-4.md](diffs-rewind-toolbar-4.md): HT-1311, HT-1312, MA-902, MA-903, MA-929, MA-928, MA-108, MA-246, PH-11, PH-50, PH-61, PH-70, CM-22, HM-14, HM-15, HM-16, HM-17, HM-18
    - In [harness-test-recordings-2.md](harness-test-recordings-2.md): EF-2
    - In [harness-test-cases-2.md](harness-test-cases-2.md): HC-17
    - In [search-activity-2.md](search-activity-2.md): SS-20
    - In [search-activity-3.md](search-activity-3.md): SS-52, SS-60
    - In [diffs-files-12.md](diffs-files-12.md): GC-40, MA-317, MA-318
    - In [diffs-files-3.md](diffs-files-3.md): GC-41, GC-42
    - In [diffs-rewind-toolbar-5.md](diffs-rewind-toolbar-5.md): HM-19, HM-20, HM-21, HM-22, HM-23, HM-24, HM-25, MA-Q7, MA-Q8, MA-Q9, MA-334, WR-50, LP-265, LP-273, CS-08, AS-6406
    - In [harness-test-cases-5.md](harness-test-cases-5.md): HM-34, AS-7712
    - In [composer-commands-drafts-2.md](composer-commands-drafts-2.md): PO-04
    - In [diffs-files-13.md](diffs-files-13.md): MA-Q10
    - In [share-handoff-6.md](share-handoff-6.md): AS-6408
    - In [harness-test-recordings.md](harness-test-recordings.md): TS-05, MA-101
    - In [harness-test-cases-4.md](harness-test-cases-4.md): AS-7701
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## A rewind across Repositories

A Project can have more than one Repository, and one turn can change files in each of them.

<!-- decisions:features DI-10 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **DI-10** (feature, In, chat only, proof: scenario) Rewind across Repositories · Reason: Change (2026-12-15): A rewind restores each Repository that has a checkpoint, and it names those that it skipped. When a restore fails after it started, Cogwork puts the files back. · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md) [2](https://github.com/audio-dog/cogwork/issues/1530#issuecomment-7747664764)
  - In t3code: A rewind restores each repository that has an earlier snapshot and reports the ones it skipped.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/multi-repo-projects.md`
    - `.repos/t3code/apps/web/src/components/chat/ChatOverlayHosts.tsx`
    - `.repos/t3code/apps/web/src/components/chat/chatViewSend.ts`
    - `.repos/t3code/packages/client-runtime/src/state/threadRepositories.ts`
    - `.repos/t3code/packages/contracts/src/orchestrationV2.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/CheckpointRollbackService.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/CheckpointService.ts`
    - `.repos/t3code/apps/server/src/vcs/GitVcsDriver.ts`
  - Acceptance lines
    - In [diffs-rewind-toolbar-5.md](diffs-rewind-toolbar-5.md): DI-10.1, DI-10.2, DI-10.3, DI-10.4, DI-10.5, DI-10.6, DI-10.7
    - In [diffs-rewind-toolbar-6.md](diffs-rewind-toolbar-6.md): DI-10.8, DI-10.9, DI-10.10, DI-10.11, DI-10.12
  - Rows that bear on it
    - In [diffs-rewind-toolbar-6.md](diffs-rewind-toolbar-6.md): FS-D1, GC-54
    - In [diffs-rewind-toolbar-3.md](diffs-rewind-toolbar-3.md): PH-41
    - In [diffs-files-3.md](diffs-files-3.md): GC-41
    - In [composer-send-5.md](composer-send-5.md): GC-53, AS-4501
    - In [composer-send-4.md](composer-send-4.md): LP-230, GC-50
    - In [composer-input-mentions-5.md](composer-input-mentions-5.md): MA-905
    - In [diffs-files-13.md](diffs-files-13.md): MA-Q10
    - In [diffs-files-12.md](diffs-files-12.md): MA-317, MA-318
    - In [diffs-rewind-toolbar-4.md](diffs-rewind-toolbar-4.md): MA-929
    - In [diffs-rewind-toolbar-5.md](diffs-rewind-toolbar-5.md): LP-265
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Open diff from the activity log

The activity log shows that the agent edited a file. This feature is the way from that row to the change
itself.

<!-- decisions:features DI-11 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **DI-11** (feature, In, chat only, proof: scenario) "Open diff" from the activity log · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: A file change in the activity log has Open diff.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/activity-log.md`
    - `.repos/t3code/apps/web/src/components/chat/V2ItemInspector.tsx`
    - `.repos/t3code/apps/web/src/components/chat/TimelineWorkEntryRow.tsx`
    - `.repos/t3code/apps/web/src/components/chat/useRightPanelActions.ts`
    - `.repos/t3code/apps/web/src/diffPanelStore.ts`
    - `.repos/t3code/apps/web/src/components/DiffPanel.tsx`
    - `.repos/t3code/apps/web/src/lib/toolCallDiff.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Adapters/ClaudeAdapterV2.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Adapters/CodexAdapterV2.ts`
  - Acceptance lines
    - In [diffs-rewind-toolbar-6.md](diffs-rewind-toolbar-6.md): DI-11.1, DI-11.2, DI-11.3, DI-11.4, DI-11.5, DI-11.6, DI-11.7, DI-11.8, DI-11.9, DI-11.10, DI-11.11, DI-11.12, DI-11.13
  - Rows that bear on it
    - In [diffs-files-3.md](diffs-files-3.md): GC-A1, AS-304, GC-41, CD-04
    - In [diffs-rewind-toolbar-6.md](diffs-rewind-toolbar-6.md): HE-04, HE-07, LP-214, MA-410, AS-4504
    - In [harness-test-recordings-2.md](harness-test-recordings-2.md): EF-1, MA-419
    - In [diffs-files-6.md](diffs-files-6.md): SP-DI-11
    - In [verification-proof-7.md](verification-proof-7.md): AS-2352
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The counts of added and removed lines

The counts tell a person how large a change is before the person reads it.

<!-- decisions:features DI-12 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **DI-12** (feature, In, chat only, proof: scenario) Counts of added and removed lines · Reason: Not confirmed for each turn in t3code · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: Each turn shows lines added and removed.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/chat/DiffStatLabel.tsx`
    - `.repos/t3code/apps/web/src/components/chat/V2ItemInspector.tsx`
    - `.repos/t3code/apps/web/src/components/DiffPanel.tsx`
    - `.repos/t3code/apps/web/src/lib/diffRendering.ts`
    - `.repos/t3code/apps/server/src/checkpointing/Diffs.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/CheckpointService.ts`
  - Acceptance lines
    - In [diffs-rewind-toolbar-6.md](diffs-rewind-toolbar-6.md): DI-12.1, DI-12.2, DI-12.3, DI-12.4, DI-12.5, DI-12.6, DI-12.7, DI-12.8, DI-12.9, DI-12.10, DI-12.11, DI-12.12, DI-12.13
  - Rows that bear on it
    - In [diffs-files-3.md](diffs-files-3.md): GC-43, LP-150, CD-04, GC-42
    - In [diffs-rewind-toolbar-6.md](diffs-rewind-toolbar-6.md): LP-214, HE-07
    - In [diffs-files-12.md](diffs-files-12.md): HT-901, HM-10, HM-11, HM-13
    - In [harness-test-recordings-2.md](harness-test-recordings-2.md): EF-1
    - In [diffs-files-6.md](diffs-files-6.md): SP-DI-5, SP-DI-8, SP-DI-11, SP-DI-12
    - In [diffs-files-4.md](diffs-files-4.md): AS-4401, AS-4402
    - In [composer-input-mentions-5.md](composer-input-mentions-5.md): MA-905
    - In [verification-proof-9.md](verification-proof-9.md): MA-125
    - In [harness-test-recordings.md](harness-test-recordings.md): MA-101
    - In [verification-proof-7.md](verification-proof-7.md): AS-2352
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The ref to compare with

A branch can start from a branch that is not the default one. A person then wants to see the changes
against that branch.

<!-- decisions:features DI-13 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **DI-13** (feature, In, chat only, proof: scenario) Picker for the ref to compare with (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: In Changes, the person selects the ref to compare with: Automatic, a local branch, or its remote version.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/DiffPanel.tsx`
    - `.repos/t3code/apps/web/src/lib/baseRefChoices.ts`
    - `.repos/t3code/apps/web/src/diffPanelStore.ts`
    - `.repos/t3code/apps/server/src/review/ReviewService.ts`
    - `.repos/t3code/apps/server/src/vcs/GitVcsDriverCore.ts`
  - Acceptance lines
    - In [diffs-rewind-toolbar-6.md](diffs-rewind-toolbar-6.md): DI-13.1
    - In [diffs-rewind-toolbar-7.md](diffs-rewind-toolbar-7.md): DI-13.2, DI-13.3, DI-13.4, DI-13.5, DI-13.6, DI-13.7, DI-13.8, DI-13.9, DI-13.10, DI-13.11, DI-13.12, DI-13.13, DI-13.14, DI-13.15, DI-13.16, DI-13.17, DI-13.18, DI-13.19, DI-13.20, DI-13.21, DI-13.22, DI-13.23, DI-13.24
  - Rows that bear on it
    - In [diffs-files-3.md](diffs-files-3.md): GC-44, GC-A1, CD-04
    - In [composer-input-mentions-5.md](composer-input-mentions-5.md): MA-905
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The diff toolbar and the header of a file

These are the controls of a person who reads a long diff.

<!-- decisions:features DI-14 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **DI-14** (feature, In, chat only, proof: scenario) Diff toolbar and file header (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: Refresh, collapse or expand all files, line wrap, copy the file path, open the file in the editor. A large file shows a partial diff with a note.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/DiffPanel.tsx`
    - `.repos/t3code/apps/web/src/components/diffs/DiffFileStatus.tsx`
    - `.repos/t3code/apps/web/src/components/DiffFilePathCopyButton.tsx`
    - `.repos/t3code/apps/web/src/components/diffs/diffHeaderClick.ts`
    - `.repos/t3code/apps/web/src/components/diffs/AnnotatableCodeView.tsx`
    - `.repos/t3code/apps/web/src/components/diffs/useReviewFilePatches.ts`
    - `.repos/t3code/apps/web/src/lib/diffCollapse.ts`
    - `.repos/t3code/apps/web/src/diffPanelStore.ts`
    - `.repos/t3code/apps/web/src/diffFileActions.ts`
    - `.repos/t3code/apps/web/src/fileContextMenu.ts`
  - Acceptance lines
    - In [diffs-rewind-toolbar-7.md](diffs-rewind-toolbar-7.md): DI-14.1, DI-14.2, DI-14.3, DI-14.4, DI-14.5, DI-14.6, DI-14.7, DI-14.8, DI-14.9, DI-14.10, DI-14.11, DI-14.12, DI-14.13, DI-14.14, DI-14.15, DI-14.16, DI-14.17, DI-14.18, DI-14.19
    - In [diffs-rewind-toolbar-8.md](diffs-rewind-toolbar-8.md): DI-14.20, DI-14.21, DI-14.23, DI-14.24, DI-14.25, DI-14.26, DI-14.27, DI-14.28, DI-14.29, DI-14.30
  - Rows that bear on it
    - In [diffs-files-3.md](diffs-files-3.md): GC-A1, GC-44, SP-DI-4, CD-04
    - In [composer-input-mentions-5.md](composer-input-mentions-5.md): MA-905
    - In [diffs-files-6.md](diffs-files-6.md): SP-DI-2, SP-DI-3, SP-DI-11
    - In [composer-commands-drafts-6.md](composer-commands-drafts-6.md): SP-AP-152
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The actions on a file

A person takes a file, its path or its text from the file tree or the file viewer to a different place.

<!-- decisions:features DI-15 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **DI-15** (feature, In, chat only, proof: scenario) File actions (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: File tree menu: Open preview, Copy path, Copy mention, Add to chat. Viewer: word wrap, copy contents, save a copy, open in the browser panel.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/files/FileBrowserPanel.tsx`
    - `.repos/t3code/apps/web/src/components/files/FilePreviewPanel.tsx`
    - `.repos/t3code/apps/web/src/components/files/fileSurfaceChrome.tsx`
    - `.repos/t3code/apps/web/src/components/files/LargeTextViewer.tsx`
    - `.repos/t3code/apps/web/src/components/files/useFileDownload.ts`
    - `.repos/t3code/apps/web/src/fileContextMenu.ts`
    - `.repos/t3code/apps/web/src/browser/openFileInPreview.ts`
    - `.repos/t3code/packages/shared/src/composerTrigger.ts`
    - `.repos/t3code/apps/web/src/components/chat/OpenInPicker.tsx`
    - `.repos/t3code/apps/web/src/components/chat/OpenInPicker.logic.ts`
  - Acceptance lines
    - In [diffs-rewind-toolbar-8.md](diffs-rewind-toolbar-8.md): DI-15.1, DI-15.2, DI-15.3, DI-15.4, DI-15.5, DI-15.6, DI-15.7, DI-15.8, DI-15.9, DI-15.10, DI-15.11, DI-15.12, DI-15.13, DI-15.14, DI-15.15, DI-15.16, DI-15.17, DI-15.18, DI-15.19, DI-15.20, DI-15.21, DI-15.22, DI-15.23, DI-15.24, DI-15.25, DI-15.26, DI-15.27, DI-15.28, DI-15.29
    - In [diffs-rewind-toolbar-9.md](diffs-rewind-toolbar-9.md): DI-15.30
  - Rows that bear on it
    - In [diffs-files-3.md](diffs-files-3.md): GC-A1, CD-04
    - In [composer-commands-drafts-6.md](composer-commands-drafts-6.md): SP-AP-152
    - In [diffs-files-4.md](diffs-files-4.md): FS-A2
    - In [diffs-rewind-toolbar-9.md](diffs-rewind-toolbar-9.md): AS-4505, SP-Q511
    - In [diffs-files-12.md](diffs-files-12.md): AS-4404
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The next sections

The sections that come after this point are in these files:

- [diffs-rewind-toolbar-10.md](diffs-rewind-toolbar-10.md)
