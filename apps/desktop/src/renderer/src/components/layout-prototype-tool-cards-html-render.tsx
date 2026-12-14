// PROTOTYPE — throwaway. The frame of the HTML render card and its full screen dialog in the
// timeline of the chat home layout prototype (wayfinder ticket #1535), after `HtmlRenderFrame.tsx`
// and `HtmlRenderDialog.tsx` of t3code.
// Delete this file with the other layout-prototype files.

import { Button } from "@cogwork/ui/components/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "@cogwork/ui/components/dialog";
import { Tooltip, TooltipContent, TooltipTrigger } from "@cogwork/ui/components/tooltip";
import { useAtom } from "@effect/atom-react";
import { RiAddLine, RiCloseLine, RiExpandDiagonalLine, RiSubtractLine } from "@remixicon/react";
import { useRef, type RefObject } from "react";

import { htmlRenderContentHeightAtom, htmlRenderZoomAtom } from "../store/layout-prototype-tool-cards";
import type { ToolCall } from "./layout-prototype-chat-tools";

const htmlRenderMinHeight = 80;
const htmlRenderMaxHeight = 20_000;
const htmlRenderDefaultHeight = 160;

/** The page follows the light or dark scheme of the frame, and t3code gives it the system font. */
const htmlRenderBaseStyle = "<style>html{color-scheme:light dark;font-family:system-ui,sans-serif}</style>";

export const frameHeight = (contentHeight: number | undefined) =>
  contentHeight === undefined
    ? htmlRenderDefaultHeight
    : Math.min(htmlRenderMaxHeight, Math.max(htmlRenderMinHeight, Math.ceil(contentHeight)));

const pageHeight = (frame: HTMLIFrameElement | null) =>
  frame?.contentDocument?.documentElement.getBoundingClientRect().height;

/**
 * The renderer CSP has no inline scripts, and `srcdoc` inherits it, so the page cannot run scripts.
 * `allow-same-origin` lets the host read the height of the page; with no `allow-scripts` the page
 * cannot use that origin.
 */
export function HtmlRenderDocument({
  call,
  frameRef,
  onContentHeight,
}: {
  call: ToolCall<"html_render">;
  frameRef?: RefObject<HTMLIFrameElement | null>;
  onContentHeight: (height: number | undefined) => void;
}) {
  return (
    <iframe
      ref={frameRef}
      title={call.input.title}
      srcDoc={`${htmlRenderBaseStyle}${call.input.html}`}
      sandbox="allow-same-origin"
      onLoad={(event) => onContentHeight(pageHeight(event.currentTarget))}
      className="block size-full border-0 scheme-light dark:scheme-dark"
    />
  );
}

export function HtmlRenderFullScreen({ call }: { call: ToolCall<"html_render"> }) {
  const { title } = call.input;
  const [zoom, setZoom] = useAtom(htmlRenderZoomAtom(call.id));
  const [contentHeight, setContentHeight] = useAtom(htmlRenderContentHeightAtom(`${call.id}:expanded`));
  const frameRef = useRef<HTMLIFrameElement>(null);

  // Zoom divides the layout width of the page, so the page reflows and the frame takes its new height.
  function zoomTo(next: number) {
    setZoom(next);
    requestAnimationFrame(() => setContentHeight(pageHeight(frameRef.current)));
  }

  return (
    <Dialog
      onOpenChange={(open) => {
        if (!open) setZoom(1);
      }}
    >
      <Tooltip>
        <TooltipTrigger
          render={
            <DialogTrigger
              render={<Button aria-label="Open full screen" size="icon-xs" variant="secondary" />}
            />
          }
        >
          <RiExpandDiagonalLine />
        </TooltipTrigger>
        <TooltipContent side="left">Open full screen</TooltipContent>
      </Tooltip>
      <DialogContent
        showCloseButton={false}
        className="block w-[min(92vw,1176px)] max-w-none bg-transparent p-0 ring-0 sm:max-w-none"
      >
        <DialogTitle className="sr-only">Expanded {title} preview</DialogTitle>
        <div className="relative">
          <DialogClose
            render={
              <Button
                aria-label="Close"
                size="icon-xs"
                variant="secondary"
                className="absolute end-0 -top-10"
              />
            }
          >
            <RiCloseLine />
          </DialogClose>
          <div className="max-h-[min(86vh,calc(100vh-160px))] overflow-y-auto overscroll-contain rounded-lg bg-background p-4 shadow-2xl ring-1 ring-border/70">
            <div style={{ zoom, height: frameHeight(contentHeight) }}>
              <HtmlRenderDocument call={call} frameRef={frameRef} onContentHeight={setContentHeight} />
            </div>
          </div>
          <div className="mt-2 flex min-w-0 items-center justify-center gap-3 text-xs text-muted-foreground">
            <span className="truncate">{title}</span>
            <div className="flex shrink-0 items-center gap-1">
              <Button
                aria-label="Zoom out"
                size="icon-sm"
                variant="secondary"
                disabled={zoom === 0.5}
                onClick={() => zoomTo(zoom - 0.25)}
              >
                <RiSubtractLine />
              </Button>
              <Button aria-label="Reset zoom" size="sm" variant="secondary" onClick={() => zoomTo(1)}>
                {Math.round(zoom * 100)}%
              </Button>
              <Button
                aria-label="Zoom in"
                size="icon-sm"
                variant="secondary"
                disabled={zoom === 2}
                onClick={() => zoomTo(zoom + 0.25)}
              >
                <RiAddLine />
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
