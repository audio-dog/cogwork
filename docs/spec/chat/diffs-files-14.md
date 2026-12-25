# Diffs files: the next sections of the area (part 14)

This file continues [diffs-files.md](diffs-files.md). It holds the next sections of that file.

## Views for Markdown, HTML, CSV, TSV, images, PDF

A person sees a document as its reader sees it, and not only its source.

<!-- decisions:features DI-07a -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **DI-07a** (feature, In, chat only, proof: scenario) Views for Markdown, HTML, CSV, TSV, images, PDF · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: Rendered and raw views for Markdown, HTML, CSV, TSV; PDF; ZIP. Also Office files, EPUB, notebooks, fonts, Mermaid .
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/diffs.md`
    - `.repos/t3code/apps/web/src/components/files/FilePreviewPanel.tsx`
    - `.repos/t3code/apps/web/src/components/files/filePreviewMode.ts`
    - `.repos/t3code/apps/web/src/components/files/ChunkedMarkdown.tsx`
    - `.repos/t3code/apps/web/src/components/files/BrowserDocumentFrame.tsx`
    - `.repos/t3code/apps/web/src/components/files/LargeTextViewer.tsx`
    - `.repos/t3code/apps/web/src/components/files/VirtualTablePreview.tsx`
    - `.repos/t3code/apps/web/src/components/files/PreviewImageContent.tsx`
    - `.repos/t3code/apps/web/src/components/files/PdfViewer.tsx`
    - `.repos/t3code/apps/web/src/components/files/pdfLayout.ts`
    - `.repos/t3code/apps/web/src/components/files/FilePasswordPrompt.tsx`
    - `.repos/t3code/apps/web/src/components/files/MermaidViewer.tsx`
    - `.repos/t3code/apps/web/src/components/files/AttachmentFilePreview.tsx`
    - `.repos/t3code/apps/web/src/components/files/previewFailureMessages.ts`
    - `.repos/t3code/packages/shared/src/filePreview.ts`
    - `.repos/t3code/apps/web/src/components/files/largeText.worker.ts`
    - `.repos/t3code/packages/shared/src/delimitedPreview.ts`
    - `.repos/t3code/packages/shared/src/markdownTaskEdits.ts`
    - `.repos/t3code/apps/web/src/components/media/MediaActions.tsx`
  - Acceptance lines
    - In [diffs-files-10.md](diffs-files-10.md): DI-07a.39, DI-07a.40, DI-07a.41, DI-07a.42, DI-07a.43, DI-07a.44, DI-07a.45, DI-07a.46, DI-07a.47, DI-07a.48, DI-07a.49, DI-07a.50, DI-07a.51, DI-07a.52, DI-07a.53, DI-07a.54, DI-07a.55, DI-07a.56, DI-07a.57, DI-07a.58, DI-07a.59, DI-07a.60, DI-07a.61
    - In [diffs-files-11.md](diffs-files-11.md): DI-07a.62, DI-07a.63, DI-07a.64, DI-07a.65, DI-07a.66, DI-07a.67, DI-07a.68, DI-07a.69, DI-07a.70, DI-07a.71, DI-07a.72, DI-07a.73, DI-07a.74, DI-07a.75, DI-07a.76, DI-07a.1, DI-07a.2, DI-07a.3, DI-07a.4, DI-07a.5, DI-07a.6, DI-07a.7, DI-07a.8, DI-07a.9, DI-07a.10, DI-07a.11, DI-07a.12, DI-07a.13, DI-07a.14, DI-07a.15, DI-07a.16, DI-07a.17, DI-07a.18, DI-07a.19, DI-07a.20, DI-07a.21, DI-07a.22, DI-07a.23, DI-07a.24, DI-07a.25, DI-07a.26, DI-07a.27, DI-07a.28, DI-07a.29, DI-07a.30
    - In [diffs-files-12.md](diffs-files-12.md): DI-07a.33, DI-07a.34, DI-07a.35, DI-07a.36, DI-07a.37, DI-07a.38
  - Rows that bear on it
    - In [diffs-files-3.md](diffs-files-3.md): GC-A1, CD-04
    - In [diffs-files-4.md](diffs-files-4.md): FS-A2
    - In [approvals-questions-10.md](approvals-questions-10.md): MA-624
    - In [composer-commands-drafts-7.md](composer-commands-drafts-7.md): MA-628
    - In [composer-commands-drafts-6.md](composer-commands-drafts-6.md): SP-AP-57, SP-AP-152, AS-4204
    - In [diffs-files-12.md](diffs-files-12.md): AS-4403, AS-4404, LP-248
    - In [verification-proof-5.md](verification-proof-5.md): MD-06
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Checkpoint of the files at each turn

Cogwork keeps the state of the files at each turn. The turn diff and the rewind come from it.

<!-- decisions:features DI-08 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **DI-08** (feature, In, chat only, proof: scenario) Checkpoint of the files at each turn · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: t3code saves the workspace state at each turn in a hidden Git ref. The person sees the diff of that turn.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/internals/01_architecture.md`
    - `.repos/t3code/apps/server/src/checkpointing/CheckpointStore.ts`
    - `.repos/t3code/apps/server/src/checkpointing/CheckpointDiffQuery.ts`
    - `.repos/t3code/apps/server/src/checkpointing/Diffs.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/CheckpointService.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/CheckpointCaptureService.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/RunExecutionService.ts`
    - `.repos/t3code/apps/server/src/vcs/GitVcsDriver.ts`
    - `.repos/t3code/apps/server/src/vcs/checkpointCaptureIndex.ts`
    - `.repos/t3code/apps/server/src/storageCleanup.ts`
  - Acceptance lines
    - In [diffs-files-12.md](diffs-files-12.md): DI-08.1, DI-08.2, DI-08.3, DI-08.4, DI-08.5, DI-08.6, DI-08.7, DI-08.8, DI-08.9, DI-08.10, DI-08.11, DI-08.12
  - Rows that bear on it
    - In [diffs-files-12.md](diffs-files-12.md): GC-34, GC-40, HM-10, HM-11, HM-12, HM-13, HT-901, MA-317, MA-318
    - In [diffs-files-3.md](diffs-files-3.md): GC-41, GC-42, GC-43
    - In [verification-proof-9.md](verification-proof-9.md): MA-125
    - In [diffs-files-13.md](diffs-files-13.md): MA-904, MA-906, MA-907, GC-45, RD-1625, RD-1626, RD-1627, RD-1628, RD-1848, MA-Q10, RD-301, RD-1930
    - In [composer-input-mentions-5.md](composer-input-mentions-5.md): MA-905
    - In [harness-test-recordings.md](harness-test-recordings.md): MA-101
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Out of scope

<!-- decisions:out-of-scope DI-07b -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **DI-07b** (feature, Later, chat only, proof: none, the answer is Later) Views for ZIP, Office, EPUB, notebooks, fonts · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: Rendered and raw views for Markdown, HTML, CSV, TSV; PDF; ZIP. Also Office files, EPUB, notebooks, fonts, Mermaid .
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/diffs.md`
    - `.repos/t3code/apps/web/src/components/files/OfficeViewer.tsx`
  - Rows that bear on it
    - In [diffs-files-12.md](diffs-files-12.md): AS-4403, AS-4404
    - In [composer-commands-drafts-6.md](composer-commands-drafts-6.md): AS-4204
<!-- prettier-ignore-end -->
<!-- decisions:end -->
