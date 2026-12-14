// PROTOTYPE — throwaway. The copy feedback of the Markdown of the chat home layout prototype
// (wayfinder ticket #1535), after `useCopyToClipboard.ts` of t3code.
// Delete this file with the other layout-prototype files.

import { useAtom } from "@effect/atom-react";
import { useTimeoutEffect } from "@react-hookz/web";
import { useId } from "react";

import { markdownAtoms } from "../store/layout-prototype-markdown";

/** C7, C14: "Copied" shows for 1200ms after a write to the clipboard. */
export function useCopyFeedback() {
  const key = useId();
  const [copied, setCopied] = useAtom(markdownAtoms.copied(key));
  useTimeoutEffect(() => setCopied(false), copied ? 1200 : undefined);
  const settle = (write: Promise<void>) => {
    write.then(
      () => setCopied(true),
      () => setCopied(false),
    );
  };
  return {
    copied,
    copyText: (text: string) => settle(navigator.clipboard.writeText(text)),
    copyItems: (items: ReadonlyArray<ClipboardItem>) => settle(navigator.clipboard.write([...items])),
  };
}
