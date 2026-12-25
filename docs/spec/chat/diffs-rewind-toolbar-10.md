# Diffs rewind toolbar: the next sections of the area (part 10)

This file continues [diffs-rewind-toolbar.md](diffs-rewind-toolbar.md). It holds the next sections of
that file.

## Find in a file

A person looks for a word in a rendered Markdown file or in a PDF.

<!-- decisions:features DI-16 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **DI-16** (feature, In, chat only, proof: scenario) Find in a rendered Markdown file and a PDF (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: `mod+f` searches a rendered Markdown file and a PDF.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/files/RenderedMarkdownFind.tsx`
    - `.repos/t3code/apps/web/src/components/files/RenderedMarkdownFind.logic.ts`
    - `.repos/t3code/apps/web/src/components/files/ChunkedMarkdown.tsx`
    - `.repos/t3code/apps/web/src/components/chat/threadFindHighlights.ts`
    - `.repos/t3code/apps/web/src/components/files/PdfViewer.tsx`
    - `.repos/t3code/apps/web/src/components/files/pdfLayout.ts`
    - `.repos/t3code/packages/shared/src/keybindings.ts`
    - `.repos/t3code/docs/user/keybindings.md`
  - Acceptance lines
    - In [diffs-rewind-toolbar-9.md](diffs-rewind-toolbar-9.md): DI-16.1, DI-16.2, DI-16.3, DI-16.4, DI-16.5, DI-16.6, DI-16.7, DI-16.8, DI-16.9, DI-16.10, DI-16.11, DI-16.12, DI-16.13, DI-16.14, DI-16.15, DI-16.16, DI-16.17, DI-16.18, DI-16.19, DI-16.20, DI-16.21, DI-16.22, DI-16.23, DI-16.24, DI-16.25, DI-16.26, DI-16.27, DI-16.28, DI-16.29, DI-16.30, DI-16.31, DI-16.32, DI-16.33, DI-16.34
  - Rows that bear on it
    - In [diffs-files-3.md](diffs-files-3.md): GC-A1, CD-04
    - In [diffs-files-5.md](diffs-files-5.md): KB-12
    - In [diffs-files-4.md](diffs-files-4.md): SP-Q505
    - In [composer-commands-drafts-6.md](composer-commands-drafts-6.md): AS-4503
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Not in this spec

<!-- decisions:out-of-scope DI-17 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **DI-17** (feature, Later, chat only, proof: none, the answer is Later) More file kinds: media, SQLite, TAR, disk images, protected files (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: Images, video, audio; SQLite databases (tables, rows by page); TAR, GZ, JAR; OpenDocument, RTF; a password prompt for protected files; Read aloud for an EPUB.
  - Files of t3code to read before the build
    - `.repos/t3code/packages/shared/src/filePreview.ts`
    - `.repos/t3code/apps/web/src/components/files/BinaryViewer.tsx`
    - `.repos/t3code/apps/web/src/components/files/FilePasswordPrompt.tsx`
    - `.repos/t3code/apps/web/src/components/files/EpubNarration.tsx`
<!-- prettier-ignore-end -->
<!-- decisions:end -->
