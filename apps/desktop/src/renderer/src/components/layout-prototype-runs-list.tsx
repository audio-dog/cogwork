// PROTOTYPE — throwaway. A list of Runs in the left sidebar, for variants A and B of wayfinder ticket
// #1755: a row for each Run, grouped by state, and the filter by Workflow. Delete this file with the
// other layout-prototype files.

import { Button } from "@cogwork/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@cogwork/ui/components/dropdown-menu";
import {
  SidebarContent,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@cogwork/ui/components/sidebar";
import { Tooltip, TooltipContent, TooltipTrigger } from "@cogwork/ui/components/tooltip";
import { cn } from "@cogwork/ui/lib/utils";
import { RiFilter3Line } from "@remixicon/react";
import type { ReactNode } from "react";

import type { Surface } from "../store/layout-prototype";
import { usePrototype } from "./layout-prototype-context";
import type { Thread } from "./layout-prototype-data";
import { ProjectMonogram } from "./layout-prototype-project-monogram";
import { runGroups, runsInGroup, workflowsWithRuns } from "./layout-prototype-runs-data";
import { useRunFilters } from "./layout-prototype-runs-state";
import { RunStatusLabel } from "./layout-prototype-runs-strip";

const allWorkflows = "all";

function FilterTriggerLabel({ workflow, iconOnly }: { workflow: string | null; iconOnly: boolean }) {
  if (iconOnly) {
    return (
      <>
        <RiFilter3Line />
        {workflow !== null && <span className="absolute top-1 right-1 size-1.5 rounded-full bg-primary" />}
      </>
    );
  }
  return (
    <>
      <RiFilter3Line data-icon="inline-start" />
      {workflow ?? "Workflow"}
    </>
  );
}

/** `iconOnly`: the trigger is a filter icon, with a dot while a Workflow is chosen. Its tooltip names it. */
export function WorkflowFilterMenu({ iconOnly = false }: { iconOnly?: boolean }) {
  const { meta } = usePrototype();
  const { workflow, setWorkflow } = useRunFilters();
  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger
          render={
            <DropdownMenuTrigger
              render={
                <Button
                  size={iconOnly ? "icon-xs" : "xs"}
                  variant={workflow === null ? "ghost" : "secondary"}
                  className="relative text-muted-foreground"
                  aria-label={workflow === null ? "Filter by Workflow" : `Workflow: ${workflow}`}
                />
              }
            />
          }
        >
          <FilterTriggerLabel workflow={workflow} iconOnly={iconOnly} />
        </TooltipTrigger>
        <TooltipContent side="bottom">{workflow ?? "Filter by Workflow"}</TooltipContent>
      </Tooltip>
      <DropdownMenuContent align="end" className="min-w-44">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Workflow</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            value={workflow ?? allWorkflows}
            onValueChange={(value: string) => setWorkflow(value === allWorkflows ? null : value)}
          >
            <DropdownMenuRadioItem value={allWorkflows}>All Workflows</DropdownMenuRadioItem>
            {workflowsWithRuns(meta.threads).map((name) => (
              <DropdownMenuRadioItem key={name} value={name}>
                {name}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export const runLabel = (thread: Thread) =>
  thread.run ? `${thread.run.workflow} · ${thread.run.item}` : "Chat";

export const runRowClassName =
  "h-auto flex-col items-stretch gap-0.5 rounded-md py-1.5 group-has-data-[sidebar=menu-action]/menu-item:pr-2 data-active:bg-background data-active:ring-1 data-active:ring-sidebar-border data-active:ring-inset";

/**
 * A Run, or a thread that waits for the person: the title and the status, then a line of detail
 * (the Workflow and the item when no detail is given). LP-68: `children` are the controls of the
 * row, and they take the place of the time while the row is hot.
 */
export function RunRow({
  thread,
  activeOn,
  detail,
  children,
}: {
  thread: Thread;
  activeOn: Surface;
  detail?: string;
  children?: ReactNode;
}) {
  const { state, actions } = usePrototype();
  const active = !state.home && state.surface === activeOn && state.threadId === thread.id;
  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        isActive={active}
        onClick={() => actions.openThread(thread.id)}
        className={runRowClassName}
      >
        <span className="flex min-w-0 items-center gap-2">
          <span className={cn("min-w-0 flex-1 truncate text-sm", thread.unread && "font-medium")}>
            {thread.title}
          </span>
          <RunStatusLabel thread={thread} />
        </span>
        <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
          {thread.project && <ProjectMonogram project={thread.project} />}
          <span className="min-w-0 truncate">{detail ?? runLabel(thread)}</span>
          <span
            className={cn(
              "ml-auto shrink-0 tabular-nums",
              children !== undefined &&
                "group-focus-within/menu-item:invisible group-hover/menu-item:invisible",
            )}
          >
            {thread.time}
          </span>
        </span>
      </SidebarMenuButton>
      {children}
    </SidebarMenuItem>
  );
}

export function FlatRunList({ threads, activeOn }: { threads: ReadonlyArray<Thread>; activeOn: Surface }) {
  return (
    <SidebarMenu className="gap-0.5">
      {threads.map((thread) => (
        <RunRow key={thread.id} thread={thread} activeOn={activeOn} />
      ))}
    </SidebarMenu>
  );
}

/** The Runs that the filters find, in the groups of the earlier "All runs" tab (LP-158). */
export function useRunGroups() {
  const { allGroups } = useRunFilters();
  return runGroups
    .map((group) => ({ ...group, runs: runsInGroup(allGroups, group.id) }))
    .filter((group) => group.runs.length > 0);
}

export function RunGroup({ label, count, children }: { label: string; count: number; children: ReactNode }) {
  return (
    <SidebarGroup className="px-2 py-1">
      <SidebarGroupLabel className="gap-2">
        <span className="min-w-0 flex-1">{label}</span>
        <span className="font-normal tabular-nums">{count}</span>
      </SidebarGroupLabel>
      {children}
    </SidebarGroup>
  );
}

export function GroupedRunList({ activeOn }: { activeOn: Surface }) {
  const groups = useRunGroups();
  return (
    <SidebarContent>
      {groups.map((group) => (
        <RunGroup key={group.id} label={group.label} count={group.runs.length}>
          <FlatRunList threads={group.runs} activeOn={activeOn} />
        </RunGroup>
      ))}
    </SidebarContent>
  );
}
