// PROTOTYPE — throwaway. The attach button and the attachments of the composer of an open thread of the chat home layout prototype (wayfinder ticket #1535), after t3code `ComposerAttachmentStrip.tsx`.
// Delete this file with the other layout-prototype files.

import { Button } from "@cogwork/ui/components/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@cogwork/ui/components/tooltip";
import { RiAttachment2, RiCloseLine, RiFileLine, RiFolderLine } from "@remixicon/react";
import type { RefObject } from "react";

import type { ComposerAttachment } from "../store/layout-prototype-chat";
import { useChatSession } from "./layout-prototype-chat-context";

/** F8: an image becomes a preview; another file keeps its name. The blob URL is unique, so it is the id. */
function attachmentOf(file: File): ComposerAttachment {
  const url = URL.createObjectURL(file);
  if (file.type.startsWith("image/")) return { id: url, name: file.name, kind: "image", url, file };
  return { id: url, name: file.name, kind: "file", file };
}

export const attachmentsOf = (files: ReadonlyArray<File>) => files.map(attachmentOf);

export function AttachButton({ inputRef }: { inputRef: RefObject<HTMLInputElement | null> }) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label="Attach files"
            onPointerDown={(event) => event.preventDefault()}
            onClick={() => inputRef.current?.click()}
          />
        }
      >
        <RiAttachment2 className="translate-y-px" />
      </TooltipTrigger>
      <TooltipContent side="top">Attach files</TooltipContent>
    </Tooltip>
  );
}

function ImageTile({ attachment }: { attachment: ComposerAttachment }) {
  const { actions } = useChatSession();
  return (
    <div className="group/attachment relative size-16 shrink-0 overflow-hidden rounded-lg border border-border/80 bg-background">
      <img src={attachment.url} alt={attachment.name} className="size-full object-cover" />
      <Button
        size="icon-xs"
        variant="secondary"
        className="absolute top-1 right-1 rounded-full"
        aria-label={`Remove ${attachment.name}`}
        onClick={() => actions.removeAttachment(attachment.id)}
      >
        <RiCloseLine />
      </Button>
    </div>
  );
}

function FileRow({ attachment }: { attachment: ComposerAttachment }) {
  const { actions } = useChatSession();
  return (
    <div className="flex min-w-0 items-center gap-2 py-1 text-sm text-foreground">
      {attachment.kind === "folder" ? (
        <RiFolderLine aria-hidden className="size-4 shrink-0 text-muted-foreground" />
      ) : (
        <RiFileLine aria-hidden className="size-4 shrink-0 text-muted-foreground" />
      )}
      <span className="min-w-0 flex-1 truncate">{attachment.name}</span>
      <Button
        size="icon-xs"
        variant="ghost"
        aria-label={`Remove ${attachment.name}`}
        onClick={() => actions.removeAttachment(attachment.id)}
      >
        <RiCloseLine />
      </Button>
    </div>
  );
}

/** `ComposerAttachmentMediaRow` and `ComposerAttachmentFileList`, above the prompt. */
export function AttachmentStrip() {
  const { state } = useChatSession();
  const images = state.attachments.filter((attachment) => attachment.kind === "image");
  const files = state.attachments.filter((attachment) => attachment.kind !== "image");
  return (
    <>
      {images.length > 0 && (
        <div className="flex max-w-full flex-wrap gap-2">
          {images.map((attachment) => (
            <ImageTile key={attachment.id} attachment={attachment} />
          ))}
        </div>
      )}
      {files.length > 0 && (
        <div className="flex flex-col gap-1">
          {files.map((attachment) => (
            <FileRow key={attachment.id} attachment={attachment} />
          ))}
        </div>
      )}
    </>
  );
}
