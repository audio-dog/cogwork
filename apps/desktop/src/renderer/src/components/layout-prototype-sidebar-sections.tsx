// PROTOTYPE — throwaway. The shelves, the folders and the Project headings of the thread list of
// the chat home layout prototype (wayfinder ticket #1535), after `SidebarListMarkers.tsx` and
// `SidebarProjectFolderHeader.tsx` of t3code.
// Delete this file with the other layout-prototype files.

import { Button } from "@cogwork/ui/components/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@cogwork/ui/components/collapsible";
import { SidebarGroup, SidebarGroupLabel, SidebarMenuButton } from "@cogwork/ui/components/sidebar";
import { Tooltip, TooltipContent, TooltipTrigger } from "@cogwork/ui/components/tooltip";
import { RiAddLine, RiArrowRightSLine, RiFolderLine, RiGitBranchLine } from "@remixicon/react";

import { usePrototype } from "./layout-prototype-context";
import type { Thread } from "./layout-prototype-data";
import { ProjectMonogram } from "./layout-prototype-project-monogram";
import { motionStyle, Rows } from "./layout-prototype-sidebar-rows";
import { isWorking, type SidebarSection } from "./layout-prototype-sidebar-views";

/** A shelf of t3code (`CollapsibleSectionHeader`): the label, then the count and the arrow at the right. */
function ThreadShelf({ section }: { section: Extract<SidebarSection, { kind: "shelf" }> }) {
  return (
    <Collapsible render={<SidebarGroup className="px-2 py-0" />}>
      <SidebarGroupLabel
        data-thread-row
        style={motionStyle(`shelf-${section.id}`)}
        render={<CollapsibleTrigger />}
        className="group/shelf mx-0.5 w-auto cursor-pointer gap-2 [&_svg]:size-3"
      >
        <span className="min-w-0 flex-1 truncate text-start">{section.label}</span>
        <span className="font-normal tabular-nums">{section.threads.length}</span>
        <RiArrowRightSLine className="transition-transform group-aria-expanded/shelf:rotate-90 motion-reduce:transition-none" />
      </SidebarGroupLabel>
      <CollapsibleContent>
        <Rows threads={section.threads} zone={section.id} row={section.row} />
      </CollapsibleContent>
    </Collapsible>
  );
}

const needsYou = (thread: Thread) => thread.activity === "approval" || thread.activity === "input";

/** The dot of a closed folder: the most urgent state of the threads in it. */
function FolderDot({ threads }: { threads: ReadonlyArray<Thread> }) {
  if (threads.some(needsYou)) return <span className="size-1.5 shrink-0 rounded-full bg-warning" />;
  if (threads.some((thread) => thread.activity === "failed")) {
    return <span className="size-1.5 shrink-0 rounded-full bg-destructive" />;
  }
  if (threads.some((thread) => thread.unread))
    return <span className="size-1.5 shrink-0 rounded-full bg-success" />;
  if (threads.some(isWorking)) return <span className="bg-info size-1.5 shrink-0 rounded-full" />;
  return null;
}

type FolderSection = Extract<SidebarSection, { kind: "folder" }>;

function FolderMark({ section }: { section: FolderSection }) {
  if (section.mark === "branch") return <RiGitBranchLine className="text-muted-foreground" />;
  if (section.project) return <ProjectMonogram project={section.project} />;
  return <RiFolderLine className="text-muted-foreground" />;
}

const newThreadLabel = (section: FolderSection) =>
  section.mark === "branch" ? `New thread on ${section.label}` : `New thread in ${section.label}`;

/**
 * A folder of t3code (`SidebarProjectFolderHeader`). The count and the dot show only while the
 * folder is closed. The new-thread button shows on hover.
 */
function ThreadFolder({ section }: { section: FolderSection }) {
  const { actions } = usePrototype();
  return (
    <Collapsible defaultOpen className="mt-2 first:mt-0">
      <div data-thread-row style={motionStyle(section.id)} className="group/folder-head relative">
        <SidebarMenuButton
          render={<CollapsibleTrigger />}
          className="group/folder gap-2.5 px-2.5 font-medium text-sidebar-foreground/90 [&_svg]:size-3.5"
        >
          <FolderMark section={section} />
          <span className="min-w-0 flex-1 truncate">{section.label}</span>
          <span className="flex items-center gap-2 group-hover/folder-head:invisible group-aria-expanded/folder:hidden">
            <FolderDot threads={section.threads} />
            <span className="text-xs font-normal text-muted-foreground tabular-nums">
              {section.threads.length}
            </span>
          </span>
          <RiArrowRightSLine className="text-muted-foreground transition-transform group-aria-expanded/folder:rotate-90 motion-reduce:transition-none" />
        </SidebarMenuButton>
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                aria-label={newThreadLabel(section)}
                size="icon-xs"
                variant="ghost"
                className="absolute top-1 right-6 hidden text-muted-foreground group-hover/folder-head:flex group-has-focus-visible/folder-head:flex"
                onClick={actions.startNewThread}
              />
            }
          >
            <RiAddLine />
          </TooltipTrigger>
          <TooltipContent side="top">{newThreadLabel(section)}</TooltipContent>
        </Tooltip>
      </div>
      <CollapsibleContent>
        <Rows threads={section.threads} zone="list" row={section.row} />
      </CollapsibleContent>
    </Collapsible>
  );
}

function ProjectHeading({ section }: { section: Extract<SidebarSection, { kind: "heading" }> }) {
  return (
    <SidebarGroupLabel
      data-thread-row
      style={motionStyle(section.id)}
      className="mt-3 gap-1.5 px-2.5 first:mt-0"
    >
      {section.project && <ProjectMonogram project={section.project} />}
      {section.project ?? "No project"}
    </SidebarGroupLabel>
  );
}

export function OpenSection({ section }: { section: SidebarSection }) {
  if (section.kind === "heading") return <ProjectHeading section={section} />;
  if (section.kind === "folder") return <ThreadFolder section={section} />;
  return <Rows threads={section.threads} zone="list" row={section.row} />;
}

export function Shelf({ section }: { section: SidebarSection }) {
  if (section.kind !== "shelf") return null;
  return <ThreadShelf section={section} />;
}
