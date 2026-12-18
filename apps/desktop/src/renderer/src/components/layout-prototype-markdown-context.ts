// PROTOTYPE — throwaway. The context of one rendered Markdown message of the chat home layout
// prototype (wayfinder ticket #1535), after `ChatMarkdownRendererContext` of t3code.
// Delete this file with the other layout-prototype files.

import { createContext, use } from "react";

import type { ImagePreview } from "../store/layout-prototype-markdown";

export interface MarkdownContextValue {
  readonly state: {
    /** The message still streams: a fence may be open, and a diagram waits for its end. */
    readonly streaming: boolean;
  };
  readonly actions: {
    readonly openImagePreview: (preview: ImagePreview) => void;
  };
}

export const MarkdownContext = createContext<MarkdownContextValue | null>(null);

export function useMarkdown() {
  const value = use(MarkdownContext);
  if (!value) throw new Error("useMarkdown needs a ChatMarkdown");
  return value;
}
