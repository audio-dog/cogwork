// PROTOTYPE — throwaway. The controls above the thread list of the chat home layout prototype
// (wayfinder ticket #1535): the search field, the Projects menu, the View menu, and the new thread
// button. The Projects menu is `SidebarProjectScopeMenu.tsx` of t3code on
// the `Combobox` of `@cogwork/ui`.
// Delete this file with the other layout-prototype files.

import { Button } from "@cogwork/ui/components/button";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  ComboboxTrigger,
} from "@cogwork/ui/components/combobox";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@cogwork/ui/components/dropdown-menu";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@cogwork/ui/components/input-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@cogwork/ui/components/tooltip";
import { cn } from "@cogwork/ui/lib/utils";
import {
  RiCheckLine,
  RiEditBoxLine,
  RiFolderAddLine,
  RiFolderLine,
  RiListSettingsLine,
  RiPushpinFill,
  RiPushpinLine,
  RiSearchLine,
  RiSettings3Line,
} from "@remixicon/react";
import { type KeyboardEvent, type ReactNode, type SyntheticEvent, useRef } from "react";

import { usePrototype } from "./layout-prototype-context";
import { projects } from "./layout-prototype-data";
import { ProjectMonogram } from "./layout-prototype-sidebar";
import { sidebarViews } from "./layout-prototype-sidebar-views";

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
function useScopedProjects() {
  const { state } = usePrototype();
  return projects.map((project) => project.name).filter((name) => state.projectScope.includes(name));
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
  const { state, actions } = usePrototype();
  const pinned = state.pinnedProjects.includes(project);
  const togglePin = (event: SyntheticEvent) => {
    event.preventDefault();
    event.stopPropagation();
    actions.toggleProjectPin(project);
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
  const { state } = usePrototype();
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
        <ScopeMark selected={state.projectScope.length === 0}>
          <RiFolderLine />
        </ScopeMark>
        All projects
      </ComboboxItem>
    );
  }
  return (
    <ComboboxItem value={itemKey} className={scopeRow}>
      <ScopeMark selected={state.projectScope.includes(itemKey)}>
        <ProjectMonogram project={itemKey} />
      </ScopeMark>
      <span className="min-w-0 truncate">{itemKey}</span>
      <ProjectRowButtons project={itemKey} />
    </ComboboxItem>
  );
}

/**
 * TH-39: the Projects menu. A click on a Project shows only that Project. Shift and a click, or
 * Shift+Enter, adds a Project to the scope or removes it, and the menu stays open. A pinned Project
 * is first in the list.
 */
function ProjectScope({ children }: { children: ReactNode }) {
  const { state, actions } = usePrototype();
  const highlighted = useRef<string | null>(null);
  const names = projects.map((project) => project.name);
  const pinned = (name: string) => state.pinnedProjects.includes(name);
  const keys = [addProject, allProjects, ...names.filter(pinned), ...names.filter((name) => !pinned(name))];

  function toggleHighlighted(event: KeyboardEvent<HTMLInputElement>) {
    const key = highlighted.current;
    if (!event.shiftKey || event.key !== "Enter" || key === null || !isProject(key)) return;
    event.preventDefault();
    event.stopPropagation();
    actions.toggleProjectScope(key);
  }

  /** `keepOpen` stops the selection of Base UI, which closes the menu. */
  function chooseKey(key: string | null, withShift: boolean, keepOpen: () => void) {
    if (key === null || key === addProject) return;
    if (key === allProjects) {
      actions.setProjectScope([]);
      return;
    }
    if (withShift) {
      keepOpen();
      actions.toggleProjectScope(key);
      return;
    }
    actions.setProjectScope([key]);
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
function ScopeTriggerMark() {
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

const triggerLabel = (scoped: ReadonlyArray<string>) =>
  scoped.length === 0 ? "Projects" : `Projects: ${scoped.join(", ")}`;

/** The Projects menu behind an icon button, as in t3code. The arrow of `ComboboxTrigger` is not shown. */
function ProjectScopeIconMenu() {
  const scoped = useScopedProjects();
  return (
    <ProjectScope>
      <Tooltip>
        <TooltipTrigger
          render={
            <ComboboxTrigger
              render={
                <Button
                  size="icon-sm"
                  variant="ghost"
                  className="text-muted-foreground [&>svg:last-child]:hidden"
                  aria-label={triggerLabel(scoped)}
                />
              }
            />
          }
        >
          <ScopeTriggerMark />
        </TooltipTrigger>
        <TooltipContent side="bottom">Projects</TooltipContent>
      </Tooltip>
    </ProjectScope>
  );
}

/**
 * The View menu: how the list groups the open threads. The views are data in
 * `layout-prototype-sidebar-views.ts`, so a new view is a new entry there.
 */
function ViewMenu() {
  const { state, actions } = usePrototype();
  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger
          render={
            <DropdownMenuTrigger
              render={
                <Button size="icon-sm" variant="ghost" className="text-muted-foreground" aria-label="View" />
              }
            />
          }
        >
          <RiListSettingsLine />
        </TooltipTrigger>
        <TooltipContent side="bottom">View</TooltipContent>
      </Tooltip>
      <DropdownMenuContent align="end" className="min-w-44">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Group by</DropdownMenuLabel>
          <DropdownMenuRadioGroup value={state.groupBy} onValueChange={actions.setGroupBy}>
            {sidebarViews.map((view) => (
              <DropdownMenuRadioItem key={view.key} value={view.key}>
                {view.label}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuCheckboxItem
            checked={state.twoLineRows}
            disabled={state.groupBy === "status"}
            onCheckedChange={actions.toggleTwoLineRows}
          >
            Two-line rows
          </DropdownMenuCheckboxItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** TH-38: the search field. It has no border, as the search row of t3code. It does not search. */
function SearchField() {
  return (
    <InputGroup className="border-transparent font-medium text-muted-foreground hover:bg-sidebar-accent has-[[data-slot=input-group-control]:focus-visible]:bg-sidebar-accent dark:bg-transparent">
      <InputGroupAddon>
        <RiSearchLine />
      </InputGroupAddon>
      <InputGroupInput type="search" placeholder="Search" aria-label="Search threads" />
    </InputGroup>
  );
}

function NewThreadButton() {
  const { actions } = usePrototype();
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            size="icon-sm"
            variant="ghost"
            className="text-muted-foreground"
            aria-label="New thread"
            onClick={actions.startNewThread}
          />
        }
      >
        <RiEditBoxLine />
      </TooltipTrigger>
      <TooltipContent side="bottom">New thread</TooltipContent>
    </Tooltip>
  );
}

/**
 * The controls above the thread list: the row of t3code (search, Projects, new thread) with the View
 * button. The maintainer chose this arrangement from three.
 */
export function ListHeader() {
  return (
    <div className="flex items-center gap-1 p-2">
      <SearchField />
      <ProjectScopeIconMenu />
      <ViewMenu />
      <NewThreadButton />
    </div>
  );
}
