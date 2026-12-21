// PROTOTYPE — throwaway. The notice lookup, the cut-off mark and the inline button that the banners
// and the status lines of the chat home layout prototype (wayfinder ticket #1535) share, after
// `ThreadNow.tsx` and `ComposerBanner.tsx` of t3code.
// Delete this file with the other layout-prototype files.

import { cn } from "@cogwork/ui/lib/utils";
import type { ComponentProps } from "react";

import type { NoticeKind, ThreadNotice } from "./layout-prototype-chat-scripts";

export type NoticeOf<Kind extends NoticeKind> = Extract<ThreadNotice, { kind: Kind }>;

export const noticeOf = <Kind extends NoticeKind>(notices: ReadonlyArray<ThreadNotice>, kind: Kind) =>
  notices.find((notice): notice is NoticeOf<Kind> => notice.kind === kind);

/**
 * Marks the parent of a text that does not fit with `data-text-cut-off`, so an action that only
 * repeats the text shows when the text is cut off. Only layout knows whether the text fits.
 */
export function trackCutOff(text: HTMLElement | null) {
  if (!text) return;
  const measure = () =>
    text.parentElement?.toggleAttribute("data-text-cut-off", text.scrollWidth > text.clientWidth);
  measure();
  const observer = new ResizeObserver(measure);
  observer.observe(text);
  return () => observer.disconnect();
}

/** `InlineButton` of t3code: an action in a line of text. */
export function InlineButton({
  tone = "default",
  className,
  ...props
}: ComponentProps<"button"> & { tone?: "default" | "muted" }) {
  return (
    <button
      type="button"
      data-slot="inline-button"
      className={cn(
        "inline-flex shrink-0 cursor-pointer items-center gap-0.5 font-medium whitespace-nowrap underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-64",
        tone === "default" && "text-foreground",
        tone === "muted" && "text-muted-foreground hover:text-foreground",
        className,
      )}
      {...props}
    />
  );
}
