// PROTOTYPE — throwaway. The thread list of the chat home layout prototype (wayfinder ticket
// #1535). `layout-prototype-sidebar-views.ts` says which sections the list has; this file draws
// them. The sizes, the rules and the words are those of the t3code sidebar:
// `SidebarThreadRow.tsx` (the card: 78px, three lines; a row that needs nothing from the person
// recedes), `SidebarListMarkers.tsx` (no section label at rest; the shelves are closed at the
// bottom), and `SidebarProjectFolderHeader.tsx`.
// Delete this file with the other layout-prototype files.

import { Button } from "@cogwork/ui/components/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader } from "@cogwork/ui/components/empty";
import { SidebarContent, SidebarGroup } from "@cogwork/ui/components/sidebar";
import type { CSSProperties } from "react";

import { usePrototype } from "./layout-prototype-context";
import { projects, projectMonogram, type Thread } from "./layout-prototype-data";
import { OpenSection, Shelf } from "./layout-prototype-sidebar-sections";
import { inProjectScope, sidebarSections } from "./layout-prototype-sidebar-views";

export const harnessGlyph = { claude: "claude", codex: "openai", cursor: "cursor" } as const;

const hueOf = (project: string) => projects.find((candidate) => candidate.name === project)?.hue ?? 0;

/**
 * The mark of a Project: its monogram in its colour, as `ProjectMonogram` of t3code. `@cogwork/ui`
 * has no set of Project colours, so the colour is the lightness of the muted text at the hue of the
 * Project. It follows the theme.
 */
export function ProjectMonogram({ project }: { project: string }) {
  const hue = { "--project-hue": hueOf(project) } satisfies CSSProperties;
  return (
    <span
      aria-hidden
      style={hue}
      className="flex size-4 shrink-0 items-center justify-center rounded-sm bg-[oklch(from_var(--muted-foreground)_l_0.13_var(--project-hue)_/_0.16)] text-[8px] leading-none font-bold text-[oklch(from_var(--muted-foreground)_l_0.13_var(--project-hue))]"
    >
      {projectMonogram(project)}
    </span>
  );
}

/** G5, CO-06: the composer takes a thread as context when a row is dropped on it. */
export const threadDragType = "application/x-cogwork-thread";

/** The words of t3code for a list with no open thread. */
const emptyText = (scope: ReadonlyArray<string>, hasShelved: boolean) => {
  if (scope.length === 0) return "No threads yet";
  if (scope.length > 1)
    return hasShelved ? "No active threads in these projects" : "No threads in these projects yet";
  return hasShelved ? `No active threads in ${scope[0]}` : `No threads in ${scope[0]} yet`;
};

function NoOpenThreads({ hasShelved }: { hasShelved: boolean }) {
  const { state, actions } = usePrototype();
  return (
    <Empty className="gap-3 p-4">
      <EmptyHeader>
        <EmptyDescription>{emptyText(state.projectScope, hasShelved)}</EmptyDescription>
      </EmptyHeader>
      {state.projectScope.length > 0 && (
        <EmptyContent>
          <Button size="xs" variant="outline" onClick={() => actions.setProjectScope([])}>
            Show all projects
          </Button>
        </EmptyContent>
      )}
    </Empty>
  );
}

/** CM-A3: the sidebar holds the chat threads, and the thread of a Run in which a person took part. */
export const isOfThePerson = (thread: Thread) => !thread.run || thread.run.personTookPart;

/**
 * The thread list. The shelves are at the bottom of the list, and they scroll with it. A shelf, a
 * folder or a heading with no thread is not in `sidebarSections`, so it is not drawn.
 *
 * The list fades at an edge when it has more rows in that direction, as the sidebar of t3code
 * (`scrollFade` with a size of 0.75rem). The fade goes while the keyboard focus is in the list, so
 * that it does not cut a focus ring.
 *
 * `holds` says which threads the list has. Wayfinder ticket #1755 gives a different rule in variant B.
 */
export function ThreadList({ holds = isOfThePerson }: { holds?: (thread: Thread) => boolean }) {
  const { state, meta } = usePrototype();
  const visible = meta.threads.filter(holds).filter(inProjectScope(state.projectScope));
  const sections = sidebarSections(state.groupBy, visible, { twoLineRows: state.twoLineRows });
  return (
    <SidebarContent
      data-thread-list
      className="scroll-fade-y [--scroll-fade-reveal:0.75rem] [--scroll-fade-size:0.75rem] has-focus-visible:scroll-fade-none"
    >
      <SidebarGroup className="px-2 pt-0 pb-2">
        {sections.open.length === 0 && <NoOpenThreads hasShelved={sections.shelves.length > 0} />}
        {sections.open.map((section) => (
          <OpenSection key={section.id} section={section} />
        ))}
      </SidebarGroup>
      <div className="mt-auto pb-2">
        {sections.shelves.map((section) => (
          <Shelf key={section.id} section={section} />
        ))}
      </div>
    </SidebarContent>
  );
}
