// PROTOTYPE — throwaway. The controls above the thread list of the chat home layout prototype
// (wayfinder ticket #1535): the search field, the Projects menu, the View menu, and the new thread
// button. The Projects menu is in `layout-prototype-project-scope.tsx`.
// Delete this file with the other layout-prototype files.

import { Button } from "@cogwork/ui/components/button";
import { ComboboxTrigger } from "@cogwork/ui/components/combobox";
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
import { RiEditBoxLine, RiListSettingsLine, RiSearchLine } from "@remixicon/react";
import { type ReactNode } from "react";

import { usePrototype } from "./layout-prototype-context";
import { ProjectScopeMenu, ScopeTriggerMark, useScopedProjects } from "./layout-prototype-project-scope";
import { ProjectScopeContext, type ProjectScopeValue } from "./layout-prototype-project-scope-context";
import { sidebarViews } from "./layout-prototype-sidebar-views";

/** TH-39: the Projects whose threads the list shows. */
function SidebarProjectScope({ children }: { children: ReactNode }) {
  const { state, actions } = usePrototype();
  const value: ProjectScopeValue = {
    state: { scope: state.projectScope, pinned: state.pinnedProjects },
    actions: {
      setScope: actions.setProjectScope,
      toggleScope: actions.toggleProjectScope,
      togglePin: actions.toggleProjectPin,
    },
    meta: { allLabel: "All projects" },
  };
  return <ProjectScopeContext value={value}>{children}</ProjectScopeContext>;
}

const triggerLabel = (scoped: ReadonlyArray<string>) =>
  scoped.length === 0 ? "Projects" : `Projects: ${scoped.join(", ")}`;

/** The Projects menu behind an icon button, as in t3code. The arrow of `ComboboxTrigger` is not shown. */
function ProjectScopeTrigger() {
  const scoped = useScopedProjects();
  return (
    <ProjectScopeMenu>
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
    </ProjectScopeMenu>
  );
}

function ProjectScopeIconMenu() {
  return (
    <SidebarProjectScope>
      <ProjectScopeTrigger />
    </SidebarProjectScope>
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
