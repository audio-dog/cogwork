// PROTOTYPE — throwaway. The reply banner of the composer of an open thread of the chat home layout
// prototype (wayfinder ticket #1535), after t3code: the reply banner of `ChatComposer.tsx` with
// `ComposerBanner.tsx`. The other parts of the composer live in the `layout-prototype-composer-parts-*`
// files.
// Delete this file with the other layout-prototype files.

import { Button } from "@cogwork/ui/components/button";
import { RiCloseLine, RiReplyLine } from "@remixicon/react";

import type { ReplyTarget } from "../store/layout-prototype-chat";
import { useChatSession } from "./layout-prototype-chat-context";

/** C6, CO-28: the banner above the card names the reply that the next message answers. */
export function ReplyBanner({ target }: { target: ReplyTarget }) {
  const { actions } = useChatSession();
  return (
    <div data-slot="composer-banner-attachment" data-composer-reply-banner="">
      <div
        data-slot="composer-banner"
        className="relative rounded-t-2xl border border-b-0 bg-card px-1 pt-1 pb-[calc(1rem+1px+0.25rem)] text-xs/4"
      >
        <div className="grid w-full min-w-0 grid-cols-[1.75rem_minmax(0,1fr)_auto] items-center gap-x-1">
          <span aria-hidden className="flex items-center justify-center text-muted-foreground [&>svg]:size-3">
            <RiReplyLine />
          </span>
          <span className="flex min-w-0 items-center gap-1">
            <span className="shrink-0 font-medium">Replying to</span>
            <span aria-hidden className="mx-1 flex-none text-muted-foreground/40">
              ·
            </span>
            <span className="min-w-0 truncate text-muted-foreground">{target.excerpt}</span>
          </span>
          <Button size="icon-xs" variant="ghost" aria-label="Cancel reply" onClick={actions.cancelReply}>
            <RiCloseLine />
          </Button>
        </div>
      </div>
    </div>
  );
}
