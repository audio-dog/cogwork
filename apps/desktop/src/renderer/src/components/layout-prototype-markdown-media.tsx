// PROTOTYPE — throwaway. The images of the Markdown of the chat home layout prototype (wayfinder
// ticket #1535), after `ChatMarkdownMedia.tsx`, `markdownImageGallery.ts`, `ExpandedImageDialog.tsx`,
// and `ZoomableImage.tsx` of t3code. The renderer policy loads only `self` and `data:` images, so a
// remote image shows the unavailable state.
// Delete this file with the other layout-prototype files.

import { Button } from "@cogwork/ui/components/button";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@cogwork/ui/components/dialog";
import { cn } from "@cogwork/ui/lib/utils";
import { useAtom } from "@effect/atom-react";
import { RiAlertLine, RiArrowLeftSLine, RiArrowRightSLine, RiCloseLine } from "@remixicon/react";
import type { KeyboardEvent, MouseEvent } from "react";

import { type ImagePreview, markdownAtoms } from "../store/layout-prototype-markdown";
import { useMarkdown } from "./layout-prototype-markdown-context";

/** C16: the images of the message that holds `image`, in order, with `image` selected. */
function galleryOf(image: HTMLImageElement): ImagePreview {
  const root = image.closest("[data-chat-markdown]");
  const images = Array.from(root?.querySelectorAll<HTMLImageElement>("img[data-markdown-image]") ?? [image]);
  return {
    images: images.map((each) => ({ src: each.getAttribute("src") ?? "", name: each.alt.trim() || "image" })),
    index: Math.max(0, images.indexOf(image)),
    zoomedWidth: undefined,
  };
}

function ImageUnavailable({ alt }: { alt: string }) {
  return (
    <span className="inline-block rounded-md border border-border/40 bg-muted/40 px-2 py-1 text-xs text-muted-foreground">
      <span className="inline-flex items-center gap-1.5">
        <RiAlertLine aria-hidden className="size-3.5 shrink-0" />
        {["Image unavailable", alt.trim()].filter(Boolean).join(" · ")}
      </span>
    </span>
  );
}

/** C16: an inline image, at most 30rem each way. A click opens the expanded preview. */
export function MarkdownImage({ src, alt }: { src: string; alt: string }) {
  const { actions } = useMarkdown();
  const [failed, setFailed] = useAtom(markdownAtoms.imageFailed(src));
  if (failed || src === "") return <ImageUnavailable alt={alt} />;
  const name = alt.trim();
  const open = (event: MouseEvent<HTMLButtonElement>) => {
    const image = event.currentTarget.querySelector("img");
    if (image) actions.openImagePreview(galleryOf(image));
  };
  return (
    <button
      type="button"
      aria-label={name ? `Preview ${name}` : "Preview image"}
      className="inline-block max-w-[min(100%,30rem)] cursor-zoom-in rounded-lg align-top focus-visible:outline-2 focus-visible:outline-ring"
      onClick={open}
    >
      <img
        src={src}
        alt={alt}
        data-markdown-image=""
        decoding="async"
        loading="lazy"
        className="h-auto max-h-[30rem] w-auto max-w-full rounded-lg border border-border/40 object-contain"
        onError={() => setFailed(true)}
      />
    </button>
  );
}

const step = (preview: ImagePreview, offset: number): ImagePreview => ({
  ...preview,
  index: (preview.index + offset + preview.images.length) % preview.images.length,
  zoomedWidth: undefined,
});

/** C16: the zoom toggles between the fitted size and twice that size. */
function ZoomableImage({
  preview,
  onChange,
}: {
  preview: ImagePreview;
  onChange: (preview: ImagePreview) => void;
}) {
  const item = preview.images[preview.index];
  if (!item) return <ImageUnavailable alt="" />;
  const zoomed = preview.zoomedWidth !== undefined;
  const toggleZoom = (event: MouseEvent<HTMLButtonElement>) => {
    const width = event.currentTarget.querySelector("img")?.getBoundingClientRect().width ?? 0;
    onChange({ ...preview, zoomedWidth: zoomed ? undefined : width * 2 });
  };
  return (
    <figure className="flex max-h-full max-w-[calc(92vw-96px)] flex-col items-center">
      <div className="max-h-[calc(92vh-3rem)] max-w-full overflow-auto rounded-lg bg-background shadow-2xl ring-1 ring-border/70">
        <button
          type="button"
          aria-label={`${item.name}, zoomable image`}
          className={cn("block", zoomed && "cursor-zoom-out", !zoomed && "cursor-zoom-in")}
          onClick={toggleZoom}
        >
          <img
            key={`${preview.index}:${item.src}`}
            src={item.src}
            alt={item.name}
            draggable={false}
            style={zoomed ? { width: preview.zoomedWidth } : undefined}
            className={cn(
              "block select-none",
              zoomed && "max-w-none",
              !zoomed && "max-h-[calc(92vh-3rem)] max-w-[calc(92vw-96px)] object-contain",
            )}
          />
        </button>
      </div>
      <figcaption
        className="mt-2 truncate text-xs text-muted-foreground"
        aria-live="polite"
        aria-atomic="true"
      >
        {item.name}
        {preview.images.length > 1 && ` (${preview.index + 1}/${preview.images.length})`}
      </figcaption>
    </figure>
  );
}

/** C16: the expanded preview of an image, with the other images of the message one step away. */
export function ExpandedImageDialog({
  preview,
  onChange,
}: {
  preview: ImagePreview | undefined;
  onChange: (preview: ImagePreview | undefined) => void;
}) {
  const several = (preview?.images.length ?? 0) > 1;
  const navigate = (offset: number) => {
    if (preview) onChange(step(preview, offset));
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "ArrowLeft") navigate(-1);
    if (event.key === "ArrowRight") navigate(1);
  };
  return (
    <Dialog
      open={preview !== undefined}
      onOpenChange={(open) => {
        if (!open) onChange(undefined);
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="h-[92vh] max-h-[92vh] w-[92vw] max-w-[92vw] place-items-center bg-transparent p-0 ring-0 sm:max-w-[92vw]"
        onKeyDown={onKeyDown}
      >
        <DialogTitle className="sr-only">Expanded image preview</DialogTitle>
        <DialogClose
          render={
            <Button
              type="button"
              size="icon"
              variant="secondary"
              aria-label="Close image preview"
              className="absolute end-0 top-0 z-20"
            />
          }
        >
          <RiCloseLine aria-hidden />
        </DialogClose>
        {several && (
          <Button
            type="button"
            size="icon"
            variant="secondary"
            aria-label="Previous media"
            className="absolute start-0 top-1/2 -translate-y-1/2"
            onClick={() => navigate(-1)}
          >
            <RiArrowLeftSLine aria-hidden />
          </Button>
        )}
        {preview && <ZoomableImage preview={preview} onChange={onChange} />}
        {several && (
          <Button
            type="button"
            size="icon"
            variant="secondary"
            aria-label="Next media"
            className="absolute end-0 top-1/2 -translate-y-1/2"
            onClick={() => navigate(1)}
          >
            <RiArrowRightSLine aria-hidden />
          </Button>
        )}
      </DialogContent>
    </Dialog>
  );
}
