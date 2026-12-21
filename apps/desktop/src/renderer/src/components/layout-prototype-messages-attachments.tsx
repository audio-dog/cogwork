// PROTOTYPE — throwaway. The files and images of a message of the person of the chat home layout
// prototype (wayfinder ticket #1535), after `TimelineUserMessageRow.tsx` of t3code.
// Delete this file with the other layout-prototype files.

import {
  Attachment,
  AttachmentContent,
  AttachmentDescription,
  AttachmentMedia,
  AttachmentTitle,
  AttachmentTrigger,
} from "@cogwork/ui/components/attachment";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@cogwork/ui/components/dialog";
import { cn } from "@cogwork/ui/lib/utils";
import { RiFileLine, RiFileTextLine } from "@remixicon/react";
import type { UIMessage } from "@tanstack/ai-client";

type MessagePart = UIMessage["parts"][number];
type ImagePart = Extract<MessagePart, { type: "image" }>;
type DocumentPart = Extract<MessagePart, { type: "document" }>;

export const isImagePart = (part: MessagePart): part is ImagePart => part.type === "image";
export const isDocumentPart = (part: MessagePart): part is DocumentPart => part.type === "document";

function decodedText(url: string) {
  const comma = url.indexOf(",");
  const payload = url.slice(comma + 1);
  return url.slice(0, comma).endsWith(";base64") ? atob(payload) : decodeURIComponent(payload);
}

const formatBytes = (bytes: number) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const mimeOf = (part: ImagePart | DocumentPart) => part.source.mimeType ?? "";
const isPastedText = (part: DocumentPart) => mimeOf(part) === "text/plain";
const extensionOf = (part: DocumentPart) => mimeOf(part).split("/")[1]?.toUpperCase() ?? "File";

/**
 * B7: a file in a sent message. `userMessageFileLabel` of t3code names a pasted text "Pasted text";
 * the helper of the scripted chats drops the other file names, so a file shows its type.
 */
export function FileAttachment({ part }: { part: DocumentPart }) {
  if (!isPastedText(part) || !part.source.value.startsWith("data:")) {
    return (
      <Attachment size="sm" className="w-64">
        <AttachmentMedia>
          <RiFileLine />
        </AttachmentMedia>
        <AttachmentContent>
          <AttachmentTitle>{extensionOf(part)}</AttachmentTitle>
        </AttachmentContent>
      </Attachment>
    );
  }
  const content = decodedText(part.source.value);
  return (
    <Dialog>
      <Attachment size="sm" className="w-64">
        <AttachmentMedia>
          <RiFileTextLine />
        </AttachmentMedia>
        <AttachmentContent>
          <AttachmentTitle>Pasted text</AttachmentTitle>
          <AttachmentDescription className="tabular-nums">
            {formatBytes(content.length)}
          </AttachmentDescription>
        </AttachmentContent>
        <DialogTrigger render={<AttachmentTrigger aria-label="Preview Pasted text" />} />
      </Attachment>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Pasted text</DialogTitle>
        </DialogHeader>
        <pre className="max-h-96 overflow-auto rounded-lg bg-muted p-3 font-mono text-xs whitespace-pre-wrap">
          {content}
        </pre>
      </DialogContent>
    </Dialog>
  );
}

/** B7: an image tile; a lone image keeps its own shape, as in t3code. */
function ImageTile({
  part,
  label,
  lone,
  cornerClassName,
}: {
  part: ImagePart;
  label: string;
  lone: boolean;
  cornerClassName: string;
}) {
  return (
    <Dialog>
      <DialogTrigger
        render={
          <button
            type="button"
            aria-label={`Preview ${label}`}
            className={cn(
              "relative block cursor-zoom-in overflow-hidden rounded-2xl bg-background/70 after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:ring-1 after:ring-foreground/10 after:ring-inset",
              lone && cornerClassName,
              !lone && "aspect-[4/3]",
            )}
          />
        }
      >
        <img
          src={part.source.value}
          alt={label}
          decoding="async"
          loading="lazy"
          className={cn(
            "block",
            lone && "h-48 w-auto max-w-full min-w-24 object-contain",
            !lone && "size-full object-cover",
          )}
        />
      </DialogTrigger>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{label}</DialogTitle>
        </DialogHeader>
        <img src={part.source.value} alt={label} className="max-h-[80vh] w-full rounded-lg object-contain" />
      </DialogContent>
    </Dialog>
  );
}

export function ImageTiles({
  images,
  cornerClassName,
}: {
  images: ReadonlyArray<ImagePart>;
  cornerClassName: string;
}) {
  const lone = images.length === 1;
  return (
    <div className={cn("grid", lone && "max-w-full", !lone && "w-80 max-w-full grid-cols-2 gap-2")}>
      {images.map((part, index) => (
        <ImageTile
          key={part.source.value}
          part={part}
          label={lone ? "Image" : `Image ${index + 1}`}
          lone={lone}
          cornerClassName={cornerClassName}
        />
      ))}
    </div>
  );
}
