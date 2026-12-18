// PROTOTYPE — throwaway. The inline chips and links of the Markdown of the chat home layout
// prototype (wayfinder ticket #1535), after `MarkdownFileLink.tsx`, `FileTagChip.tsx`,
// `ContextChip.tsx`, `MarkdownExternalLink.tsx`, `externalLinkContextMenu.ts`,
// `MarkdownThreadLink.tsx`, `ThreadContextChip.tsx`, `contextChipParts.tsx`,
// `SkillInlineText.tsx`, and the `.chat-markdown-file-link` rules of `index.css` of t3code.
// Delete this file with the other layout-prototype files.

import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from "@cogwork/ui/components/context-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@cogwork/ui/components/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@cogwork/ui/components/tooltip";
import { cn } from "@cogwork/ui/lib/utils";
import {
  RiChat3Line,
  RiCheckboxBlankCircleLine,
  RiFileLine,
  RiGithubFill,
  RiGlobalLine,
  RiMagicLine,
} from "@remixicon/react";
import type { ReactNode } from "react";

import { usePrototype } from "./layout-prototype-context";

/**
 * A ContextChip of t3code. Its line height is `normal`, under the paragraph's, so a chip never
 * grows the line; the label sets the baseline and the icon centers on it.
 */
const chipClassName =
  "inline-flex max-w-full items-center gap-[0.2em] rounded-sm leading-[normal] font-medium focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-current [&_svg]:block [&_svg]:size-[1em] [&_svg]:shrink-0 [&_svg]:self-center";

function ChipLabel({ children }: { children: ReactNode }) {
  return (
    <span
      data-slot="context-chip-label"
      className="block min-w-0 self-baseline overflow-x-clip text-ellipsis whitespace-nowrap underline decoration-transparent decoration-1 underline-offset-[0.2em] transition-colors motion-reduce:transition-none [:is(button,a):hover>&]:decoration-current"
    >
      {children}
    </span>
  );
}

/**
 * A file chip stays inline-level down to its icon and label, so triple-click selection keeps the
 * whole line and the label sits on the paragraph baseline.
 */
const fileChipClassName =
  "inline-block max-w-full cursor-pointer overflow-x-clip rounded-sm align-baseline leading-[normal] font-medium text-ellipsis whitespace-nowrap text-info-foreground select-text focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-current";

const writeClipboard = (text: string) => {
  navigator.clipboard.writeText(text).then(
    () => undefined,
    () => undefined,
  );
};

const fileName = (path: string) =>
  path
    .replace(/:\d+(?::\d+)?$/, "")
    .split("/")
    .at(-1) ?? path;

/** C9: inline code that names a workspace file. Click opens the Files tab. */
export function FileChip({ path }: { path: string }) {
  const { actions, meta } = usePrototype();
  const relative = path.replace(/^\.\//, "");
  const fullPath = `/Users/you/sites/${meta.thread.project ?? "cogwork"}/${relative}`;
  return (
    <ContextMenu>
      <Tooltip>
        <TooltipTrigger
          render={
            <ContextMenuTrigger
              className={fileChipClassName}
              render={
                <button
                  type="button"
                  aria-label={fileName(path)}
                  dir="ltr"
                  data-markdown-file-link=""
                  onClick={() => actions.showPanelTab("files")}
                />
              }
            />
          }
        >
          <RiFileLine aria-hidden className="me-[0.2em] inline size-[1em] align-[-0.125em]" />
          <span
            data-slot="context-chip-label"
            className="inline underline decoration-transparent decoration-1 underline-offset-[0.2em] transition-colors motion-reduce:transition-none [button:hover>&]:decoration-current"
          >
            {fileName(path)}
          </span>
        </TooltipTrigger>
        <TooltipContent className="font-mono">{fullPath}</TooltipContent>
      </Tooltip>
      <ContextMenuContent>
        <ContextMenuItem onClick={() => actions.showPanelTab("files")}>Open in Cursor</ContextMenuItem>
        <ContextMenuItem onClick={() => actions.showPanelTab("files")}>Reveal in Finder</ContextMenuItem>
        <ContextMenuItem onClick={() => writeClipboard(relative)}>Copy relative path</ContextMenuItem>
        <ContextMenuItem onClick={() => writeClipboard(fullPath)}>Copy full path</ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  );
}

const openInSystemBrowser = (href: string) => {
  window.open(href, "_blank", "noopener,noreferrer");
};

const faviconClassName = "inline-block size-[14px] align-[-0.125em]";

/**
 * The renderer policy blocks remote favicons, so a host shows the globe that t3code shows when a
 * favicon fails; a source control host shows its brand icon, as in t3code.
 */
function LinkFavicon({ host }: { host: string }) {
  return (
    <span aria-hidden className="ms-[0.25em] me-[0.2em]">
      {host === "github.com" ? (
        <RiGithubFill className={faviconClassName} />
      ) : (
        <RiGlobalLine className={faviconClassName} />
      )}
    </span>
  );
}

/** The protocol, else the first code point, stays on the line of the favicon. */
function leadingTextLength(text: string) {
  const protocol = /^https?:\/\//i.exec(text)?.[0];
  if (protocol) return protocol.length;
  return Array.from(text.slice(0, 2))[0]?.length ?? 0;
}

/** Short labels such as PR numbers stay whole in narrow table columns. */
const breakableText = (text: string) =>
  Array.from(text.matchAll(/\s+|\S+/g), ({ 0: word, index }) =>
    word.length <= 16 ? (
      word
    ) : (
      <span key={index} className="wrap-anywhere">
        {word}
      </span>
    ),
  );

const hostOf = (href: string) => URL.parse(href)?.hostname.replace(/^www\./, "") ?? "";

const linkClassName =
  "text-info-foreground no-underline select-text hover:bg-[radial-gradient(circle,currentcolor_0.75px,transparent_1px)] hover:bg-size-[4px_2px] hover:bg-position-[left_bottom] hover:bg-repeat-x focus-visible:bg-[radial-gradient(circle,currentcolor_0.75px,transparent_1px)] focus-visible:bg-size-[4px_2px] focus-visible:bg-position-[left_bottom] focus-visible:bg-repeat-x";

/**
 * C18 (A2): a web link opens the system browser. `text` is the link's text when it holds no other
 * inline syntax; then only its first characters keep to the favicon's line.
 */
export function ExternalLink({
  href,
  label,
  text,
  children,
}: {
  href: string;
  label: string;
  text: string | undefined;
  children: ReactNode;
}) {
  const host = hostOf(href);
  const leading = text ? leadingTextLength(text) : 0;
  return (
    <ContextMenu>
      <ContextMenuTrigger
        className={linkClassName}
        render={<a href={href} aria-label={label} target="_blank" rel="noreferrer" />}
      >
        {text ? (
          <>
            <span className="whitespace-nowrap">
              <LinkFavicon host={host} />
              {text.slice(0, leading)}
            </span>
            {breakableText(text.slice(leading))}
          </>
        ) : (
          <span className="wrap-anywhere">
            <LinkFavicon host={host} />
            {children}
          </span>
        )}
      </ContextMenuTrigger>
      <ContextMenuContent>
        <ContextMenuItem onClick={() => openInSystemBrowser(href)}>Open in system browser</ContextMenuItem>
        <ContextMenuItem onClick={() => writeClipboard(href)}>Copy Link</ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  );
}

function UnresolvedChip({ label, tooltip }: { label: string; tooltip: string }) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <span
            data-state="unresolved"
            aria-label={`Unavailable context, ${label}`}
            className={cn(chipClassName, "text-muted-foreground")}
          />
        }
      >
        <RiCheckboxBlankCircleLine aria-hidden />
        <ChipLabel>{label}</ChipLabel>
      </TooltipTrigger>
      <TooltipContent>{tooltip}</TooltipContent>
    </Tooltip>
  );
}

/** C18: a `thread:<id>` link. It opens the thread; an unknown id shows an unresolved chip. */
export function ThreadChip({ id, label }: { id: string; label: string }) {
  const { actions, meta } = usePrototype();
  const thread = meta.threads.find((candidate) => candidate.id === id);
  if (!thread) return <UnresolvedChip label={label} tooltip="Thread no longer available" />;
  const title = thread.title.trim() || label || "Thread";
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <button
            type="button"
            aria-label={`Thread, ${title}`}
            className={cn(chipClassName, "text-info-foreground cursor-pointer")}
            onClick={() => actions.openThread(id)}
          />
        }
      >
        <RiChat3Line aria-hidden />
        <ChipLabel>{title}</ChipLabel>
      </TooltipTrigger>
      <TooltipContent>{title}</TooltipContent>
    </Tooltip>
  );
}

/** C19: `$skill-name` in a reply. No skill catalog exists here, so no skill has a description. */
export function SkillChip({ name }: { name: string }) {
  return (
    <Popover>
      <PopoverTrigger
        render={
          <button
            type="button"
            aria-label={`Skill ${name}`}
            className={cn(chipClassName, "text-info-foreground cursor-pointer")}
          />
        }
      >
        <RiMagicLine aria-hidden />
        <ChipLabel>{name}</ChipLabel>
      </PopoverTrigger>
      <PopoverContent align="start">
        <div className="flex flex-col gap-3 p-2 text-sm">
          <p className="font-medium">{name}</p>
          <p>No description is available for this skill.</p>
        </div>
      </PopoverContent>
    </Popover>
  );
}
