// PROTOTYPE — throwaway. The LaTeX math of the Markdown of the chat home layout prototype (wayfinder
// ticket #1535). t3code typesets `$…$` and `$$…$$` itself; this uses the KaTeX that t3code loads for
// diagram labels, with MathML output, which Chromium draws without KaTeX's fonts and CSS.
// Delete this file with the other layout-prototype files.

import katex from "katex";

const typeset = (tex: string, displayMode: boolean) =>
  katex.renderToString(tex, {
    displayMode,
    output: "mathml",
    // A TeX error shows as its source in the error color, not as a thrown error.
    throwOnError: false,
    // No \href, \url, \htmlClass, or other commands that emit active HTML.
    trust: false,
    strict: "ignore",
    maxSize: 20,
    maxExpand: 1000,
  });

/** C15: `$…$` inside a sentence. */
export function InlineMath({ tex }: { tex: string }) {
  return <span data-markdown-math="inline" dangerouslySetInnerHTML={{ __html: typeset(tex, false) }} />;
}

/** C15: a `$$…$$` block, scrolled sideways when wider than the reply. */
export function MathBlock({ tex }: { tex: string }) {
  return (
    <div
      data-markdown-math="display"
      className="my-[0.65rem] overflow-x-auto py-1"
      dangerouslySetInnerHTML={{ __html: typeset(tex, true) }}
    />
  );
}
