# The groups of features that Cogwork cut or moved

t3code has groups of features for a second machine, for a built-in browser, and for a UI that a person
makes. Most of them are not in this spec: the map moved them out, or they come later. Each one is listed
here, so an agent that finds one in the files of t3code knows the answer. Four features of these groups
are In: the error screen, a thread that continues with no window, HTML pages in a reply, and diagrams and
math in a reply.

The words are those of the glossaries.

## The error screen

A page can fail, and an address can be wrong. The person then has a way to continue and a text to report.
The two screens have no UI prototype, so their lines come from the UI of t3code (CD-04).

<!-- decisions:features XX-3 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **XX-3** (feature, In, chat only, proof: scenario) Error screen (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: "Something went wrong" with Copy error, Try again, Reload app, **Use bundled frontend**. Also "Page not found" with Go home.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/routes/__root.tsx`
    - `.repos/t3code/apps/web/src/components/ui/standalone-page.tsx`
    - `.repos/t3code/apps/web/src/hooks/useCopyToClipboard.ts`
    - `.repos/t3code/apps/web/src/lib/chunkReloadGuard.ts`
  - Acceptance lines
    - In [out-of-scope-groups-2.md](out-of-scope-groups-2.md): XX-3.1, XX-3.2, XX-3.3, XX-3.4, XX-3.5, XX-3.6, XX-3.7, XX-3.8, XX-3.9, XX-3.10, XX-3.11, XX-3.12
  - Rows that bear on it
    - **CF-02** (feature, Later, chat only, proof: none, the answer is Later) Restore the bundled frontend; recovery (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
    - In [out-of-scope-groups-2.md](out-of-scope-groups-2.md): RD-709, AS-6903, AS-6905, RD-632, RD-816, RD-826, RD-835
    - In [deletion-desktop.md](deletion-desktop.md): AS-7404, MA-305
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## A thread continues when the window is closed

A person closes the window and does different work while the agents continue.

<!-- decisions:features RM-10a -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **RM-10a** (feature, In, chat only, proof: scenario) A thread continues when the person closes the window (+) · Reason: Local part. The daemon stays alive · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - Acceptance lines
    - In [out-of-scope-groups-2.md](out-of-scope-groups-2.md): RM-10a.1, RM-10a.2, RM-10a.3, RM-10a.4, RM-10a.5, RM-10a.6, RM-10a.7, RM-10a.8, RM-10a.9, RM-10a.10, RM-10a.11
  - Rows that bear on it
    - In [out-of-scope-groups-2.md](out-of-scope-groups-2.md): PO-A5, PO-42, MA-1114, RD-1018, RD-1020, RD-1021, AS-6901, HI-06, RD-917
    - In [notifications-3.md](notifications-3.md): SP-GE-60, SP-GE-15
    - In [approvals-questions-3.md](approvals-questions-3.md): SP-12
    - In [deletion-desktop-2.md](deletion-desktop-2.md): RD-1015
    - In [notifications-4.md](notifications-4.md): AS-5209
    - In [deletion-desktop.md](deletion-desktop.md): AS-7401
    - In [out-of-scope-groups-3.md](out-of-scope-groups-3.md): RD-839, RD-1005, RD-1010, RD-1011, RD-1012, RD-1023, RD-1024
    - In [deletion-packages-2.md](deletion-packages-2.md): AS-7602
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Visual replies

The agent can show a chart, a diagram or a mockup in the thread, in place of a description.

<!-- decisions:features BR-10 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **BR-10** (feature, In, chat only, proof: scenario) Visual replies (HTML renders) (T) · Reason: `html_preview`, `html_render` · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: The agent makes a chart, a diagram, or a mockup as an HTML page. The page shows above the reply in a sandbox, and opens full size.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/html-renders.md`
    - `.repos/t3code/apps/server/src/mcp/toolkits/html/tools.ts`
    - `.repos/t3code/apps/server/src/mcp/toolkits/html/handlers.ts`
    - `.repos/t3code/apps/server/src/htmlRender/HtmlRender.ts`
    - `.repos/t3code/packages/shared/src/htmlRender.ts`
    - `.repos/t3code/apps/web/src/session-logic.ts`
    - `.repos/t3code/apps/web/src/components/chat/TimelineAssistantRows.tsx`
    - `.repos/t3code/apps/web/src/components/chat/HtmlRenderFrame.tsx`
    - `.repos/t3code/apps/web/src/components/chat/HtmlRenderDialog.tsx`
    - `.repos/t3code/apps/web/src/components/files/BrowserDocumentFrame.tsx`
    - `.repos/t3code/apps/web/src/hooks/useHtmlRenderTheme.ts`
    - `.repos/t3code/apps/web/src/components/chat/chatCanvasLayout.ts`
  - Acceptance lines
    - In [out-of-scope-groups-3.md](out-of-scope-groups-3.md): BR-10.1, BR-10.2, BR-10.3, BR-10.4, BR-10.5, BR-10.6, BR-10.7, BR-10.8, BR-10.9, BR-10.10, BR-10.11, BR-10.12, BR-10.13, BR-10.14, BR-10.15, BR-10.16, BR-10.17
  - Rows that bear on it
    - In [approvals-questions-8.md](approvals-questions-8.md): TO-11
    - In [git-branches-commit-8.md](git-branches-commit-8.md): FS-R2
    - In [out-of-scope-groups-3.md](out-of-scope-groups-3.md): LP-241, LP-217, SP-AP-33, AS-6902, AS-6904
    - In [composer-commands-drafts-6.md](composer-commands-drafts-6.md): SP-AP-169
    - In [composer-commands-drafts-7.md](composer-commands-drafts-7.md): MA-628
    - In [approvals-questions-5.md](approvals-questions-5.md): AM-04
    - In [issues-6.md](issues-6.md): TO-22, TO-23
    - In [approvals-questions-12.md](approvals-questions-12.md): TO-40
    - In [approvals-questions-6.md](approvals-questions-6.md): RD-2102
    - In [deletion-desktop.md](deletion-desktop.md): MA-328
    - In [verification-proof-5.md](verification-proof-5.md): MD-06
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Diagrams and math

Agents write diagrams as Mermaid code and formulas as LaTeX. This feature draws them.

<!-- decisions:features BR-12 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **BR-12** (feature, In, chat only, proof: scenario) Mermaid diagrams and LaTeX math · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: Mermaid code blocks show as diagrams . A setting renders LaTeX math.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/appearance.md`
    - `.repos/t3code/apps/web/src/components/ChatMarkdown.tsx`
    - `.repos/t3code/apps/web/src/components/chat/MarkdownMermaidCodeBlock.tsx`
    - `.repos/t3code/apps/web/src/components/chat/MermaidDiagram.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ExpandedImageDialog.tsx`
    - `.repos/t3code/apps/web/src/markdown/wordsHast.ts`
    - `.repos/t3code/packages/shared/src/markdownMath.ts`
    - `.repos/t3code/apps/web/src/markdown-clipboard.ts`
  - Acceptance lines
    - In [out-of-scope-groups-3.md](out-of-scope-groups-3.md): BR-12.1, BR-12.2, BR-12.3, BR-12.4, BR-12.5, BR-12.6, BR-12.7, BR-12.8, BR-12.9, BR-12.10, BR-12.11, BR-12.12, BR-12.13
  - Rows that bear on it
    - In [diffs-files-12.md](diffs-files-12.md): LP-248
    - In [composer-commands-drafts-6.md](composer-commands-drafts-6.md): SP-AP-57, SP-AP-169
    - In [out-of-scope-groups-3.md](out-of-scope-groups-3.md): RD-1108
    - In [approvals-questions-10.md](approvals-questions-10.md): MA-624
    - In [approvals-questions-6.md](approvals-questions-6.md): RD-2102
    - In [deletion-desktop.md](deletion-desktop.md): MA-328
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The next sections

The sections that come after this point are in these files:

- [out-of-scope-groups-4.md](out-of-scope-groups-4.md)
- [out-of-scope-groups-5.md](out-of-scope-groups-5.md)
- [out-of-scope-groups-6.md](out-of-scope-groups-6.md)
