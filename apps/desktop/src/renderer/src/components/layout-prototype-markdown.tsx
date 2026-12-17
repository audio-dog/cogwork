// PROTOTYPE — throwaway. The Markdown of the replies, the plan card, sent messages, and question
// bodies of the chat home layout prototype (wayfinder ticket #1535), after `ChatMarkdown.tsx`,
// `markdownStreamBlocks.ts`, and the streamed-block fade of `index.css` of t3code. TanStack Markdown
// parses each block; the files `layout-prototype-markdown-*` render it.
// Delete this file with the other layout-prototype files.

import { useAtom } from "@effect/atom-react";
import { useId } from "react";

import { markdownAtoms } from "../store/layout-prototype-markdown";
import { MarkdownBlock } from "./layout-prototype-markdown-blocks";
import { MarkdownContext } from "./layout-prototype-markdown-context";
import { ExpandedImageDialog } from "./layout-prototype-markdown-media";
import { prepareMarkdown, splitMarkdownBlocks } from "./layout-prototype-markdown-parse";

/**
 * C1: the text of a reply. While it streams, only its last block changes, and each new paragraph
 * or code block fades in over 600ms unless the person asks for reduced motion. No cursor.
 */
export function ChatMarkdown({ text, streaming = false }: { text: string; streaming?: boolean }) {
  const key = useId();
  const [preview, setPreview] = useAtom(markdownAtoms.imagePreview(key));
  const prepared = prepareMarkdown(text);
  const blocks = streaming ? (splitMarkdownBlocks(prepared) ?? [prepared]) : [prepared];
  const context = { state: { streaming }, actions: { openImagePreview: setPreview } };
  return (
    <div
      data-chat-markdown=""
      data-streaming={streaming ? "" : undefined}
      className="w-full min-w-0 text-sm leading-relaxed wrap-anywhere text-foreground motion-safe:data-streaming:*:transition-opacity motion-safe:data-streaming:*:duration-600 motion-safe:data-streaming:*:ease-out motion-safe:data-streaming:*:starting:opacity-0 [&>:first-child]:mt-0 [&>:last-child]:mb-0"
    >
      <MarkdownContext value={context}>
        {blocks.map((block, index) => (
          // Streamed blocks only change at the end, so an index names a block for its whole life.
          <MarkdownBlock key={index} text={block} streaming={streaming && index === blocks.length - 1} />
        ))}
      </MarkdownContext>
      <ExpandedImageDialog preview={preview} onChange={setPreview} />
    </div>
  );
}
