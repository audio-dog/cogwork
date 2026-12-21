// PROTOTYPE — throwaway. The Projects menu of the chat home layout prototype (wayfinder ticket
// #1535): `SidebarProjectScopeMenu.tsx` of t3code on the `Combobox` of `@cogwork/ui`. The thread
// list uses it for the Projects whose threads it shows, and the Workflow editor uses it for the
// Projects of a Workflow (wayfinder ticket #1536).
// Delete this file with the other layout-prototype files.

import { Button } from "@cogwork/ui/components/button";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@cogwork/ui/components/combobox";
import { InputGroupAddon } from "@cogwork/ui/components/input-group";
import { cn } from "@cogwork/ui/lib/utils";
import {
  RiCheckLine,
  RiFolderAddLine,
  RiFolderLine,
  RiPushpinFill,
  RiPushpinLine,
  RiSearchLine,
  RiSettings3Line,
} from "@remixicon/react";
import { type KeyboardEvent, type ReactNode, type SyntheticEvent, useRef } from "react";

import { projects } from "./layout-prototype-data";
import { ProjectMonogram } from "./layout-prototype-project-monogram";
import { useProjectScope } from "./layout-prototype-project-scope-context";

const addProject = "add-project";
const allProjects = "all";
const isProject = (key: string) => key !== addProject && key !== allProjects;

/** t3code: the search shows only the Projects that match. "Add project" and "All projects" go. */
const matchesQuery = (key: string, query: string) => {
  const text = query.trim().toLocaleLowerCase();
  if (text === "") return true;
  return isProject(key) && key.toLocaleLowerCase().includes(text);
};

const scopeLabel = (key: string) => {
  if (key === addProject) return "Add project";
  if (key === allProjects) return "All projects";
  return key;
};

/** The Projects of the scope, in the order of the list. */
export function useScopedProjects() {
  const { state } = useProjectScope();
  return projects.map((project) => project.name).filter((name) => state.scope.includes(name));
}

/** The check on the icon of a row that is in the scope. Base UI has one value, so it cannot mark many rows. */
function ScopeMark({ selected, children }: { selected: boolean; children: ReactNode }) {
  return (
    <span className="relative flex shrink-0">
      {children}
      {selected && (
        <span className="absolute -right-1 -bottom-1 grid size-3 place-items-center rounded-full bg-primary ring-2 ring-popover">
          <RiCheckLine className="size-2 text-primary-foreground!" />
        </span>
      )}
    </span>
  );
}

const stopEvent = (event: SyntheticEvent) => event.stopPropagation();

/** The buttons of a Project row. Settings shows on the highlighted row. A pinned Project keeps its pin. */
function ProjectRowButtons({ project }: { project: string }) {
  const { state, actions } = useProjectScope();
  const pinned = state.pinned.includes(project);
  const togglePin = (event: SyntheticEvent) => {
    event.preventDefault();
    event.stopPropagation();
    actions.togglePin(project);
  };
  return (
    <span className="ml-auto flex shrink-0 items-center">
      <Button
        size="icon-xs"
        variant="ghost"
        tabIndex={-1}
        aria-hidden
        title={`Project settings for ${project}`}
        className="invisible in-data-highlighted:visible"
        onPointerDown={stopEvent}
        onMouseUp={stopEvent}
        onClick={stopEvent}
      >
        <RiSettings3Line />
      </Button>
      <Button
        size="icon-xs"
        variant="ghost"
        tabIndex={-1}
        aria-hidden
        title={pinned ? `Unpin ${project}` : `Pin ${project}`}
        className={cn(!pinned && "opacity-0 in-data-highlighted:opacity-100")}
        onPointerDown={stopEvent}
        onMouseUp={stopEvent}
        onClick={togglePin}
      >
        {pinned ? <RiPushpinFill /> : <RiPushpinLine />}
      </Button>
    </span>
  );
}

const scopeRow = "min-h-8 pe-1.5";

function ScopeItem({ itemKey }: { itemKey: string }) {
  const { state, meta } = useProjectScope();
  if (itemKey === addProject) {
    return (
      <ComboboxItem value={itemKey} className={scopeRow}>
        <RiFolderAddLine />
        Add project
      </ComboboxItem>
    );
  }
  if (itemKey === allProjects) {
    return (
      <ComboboxItem value={itemKey} className={scopeRow}>
        <ScopeMark selected={state.scope.length === 0}>
          <RiFolderLine />
        </ScopeMark>
        {meta.allLabel}
      </ComboboxItem>
    );
  }
  return (
    <ComboboxItem value={itemKey} className={scopeRow}>
      <ScopeMark selected={state.scope.includes(itemKey)}>
        <ProjectMonogram project={itemKey} />
      </ScopeMark>
      <span className="min-w-0 truncate">{itemKey}</span>
      <ProjectRowButtons project={itemKey} />
    </ComboboxItem>
  );
}

/**
 * TH-39: the Projects menu, with the trigger as its children. A click on a Project selects only that Project. Shift and a click, or
 * Shift+Enter, adds a Project to the scope or removes it, and the menu stays open. A pinned Project
 * is first in the list.
 */
export function ProjectScopeMenu({ children }: { children: ReactNode }) {
  const { state, actions } = useProjectScope();
  const highlighted = useRef<string | null>(null);
  const names = projects.map((project) => project.name);
  const pinned = (name: string) => state.pinned.includes(name);
  const keys = [addProject, allProjects, ...names.filter(pinned), ...names.filter((name) => !pinned(name))];

  function toggleHighlighted(event: KeyboardEvent<HTMLInputElement>) {
    const key = highlighted.current;
    if (!event.shiftKey || event.key !== "Enter" || key === null || !isProject(key)) return;
    event.preventDefault();
    event.stopPropagation();
    actions.toggleScope(key);
  }

  /** `keepOpen` stops the selection of Base UI, which closes the menu. */
  function chooseKey(key: string | null, withShift: boolean, keepOpen: () => void) {
    if (key === null || key === addProject) return;
    if (key === allProjects) {
      actions.setScope([]);
      return;
    }
    if (withShift) {
      keepOpen();
      actions.toggleScope(key);
      return;
    }
    actions.setScope([key]);
  }

  return (
    <Combobox
      items={keys}
      value={null}
      autoHighlight
      filter={matchesQuery}
      itemToStringLabel={scopeLabel}
      onItemHighlighted={(key) => {
        highlighted.current = key ?? null;
      }}
      onValueChange={(key, details) =>
        chooseKey(key, details.event instanceof MouseEvent && details.event.shiftKey, () => details.cancel())
      }
    >
      {children}
      <ComboboxContent align="start" className="w-72">
        <ComboboxInput
          showTrigger={false}
          aria-label="Search projects"
          placeholder="Search projects..."
          onKeyDownCapture={toggleHighlighted}
        >
          <InputGroupAddon>
            <RiSearchLine />
          </InputGroupAddon>
        </ComboboxInput>
        <ComboboxEmpty>No matching projects.</ComboboxEmpty>
        <ComboboxList aria-multiselectable>
          {(key: string) => <ScopeItem key={key} itemKey={key} />}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}

/** The trigger shows the scope: a folder for all Projects, or the marks of the first two Projects. */
export function ScopeTriggerMark() {
  const [first, second] = useScopedProjects();
  if (!first) return <RiFolderLine />;
  if (!second) return <ProjectMonogram project={first} />;
  return (
    <span className="flex shrink-0">
      <ProjectMonogram project={first} />
      <span className="-ml-1 flex rounded-sm bg-sidebar ring-2 ring-sidebar">
        <ProjectMonogram project={second} />
      </span>
    </span>
  );
}
