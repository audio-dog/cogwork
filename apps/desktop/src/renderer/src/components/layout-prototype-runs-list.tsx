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
import { cn } from "@cogwork/ui/lib/utils";
import { RiFilter3Line } from "@remixicon/react";

import type { Surface } from "../store/layout-prototype";
import { usePrototype } from "./layout-prototype-context";
import type { Thread } from "./layout-prototype-data";
import { runGroups, runsInGroup, workflowsWithRuns } from "./layout-prototype-runs-data";
import { useRunFilters } from "./layout-prototype-runs-state";
import { RunStatusLabel } from "./layout-prototype-runs-strip";
import { ProjectMonogram } from "./layout-prototype-sidebar";

const allWorkflows = "all";

export function WorkflowFilterMenu() {
  const { meta } = usePrototype();
  const { workflow, setWorkflow } = useRunFilters();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            size="xs"
            variant={workflow === null ? "ghost" : "secondary"}
            className="text-muted-foreground"
            aria-label="Filter by Workflow"
          />
        }
      >
        <RiFilter3Line data-icon="inline-start" />
        {workflow ?? "Workflow"}
      </DropdownMenuTrigger>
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

/** A Run, or a thread that waits for the person: the title and the status, then the Workflow and the item. */
export function RunRow({ thread, activeOn }: { thread: Thread; activeOn: Surface }) {
  const { state, actions } = usePrototype();
  const active = !state.home && state.surface === activeOn && state.threadId === thread.id;
  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        isActive={active}
        onClick={() => actions.openThread(thread.id)}
        className="h-auto flex-col items-stretch gap-0.5 rounded-md py-1.5 data-active:bg-background data-active:ring-1 data-active:ring-sidebar-border data-active:ring-inset"
      >
        <span className="flex min-w-0 items-center gap-2">
          <span className={cn("min-w-0 flex-1 truncate text-sm", thread.unread && "font-medium")}>
            {thread.title}
          </span>
          <RunStatusLabel thread={thread} />
        </span>
        <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
          {thread.project && <ProjectMonogram project={thread.project} />}
          <span className="min-w-0 truncate">
            {thread.run ? `${thread.run.workflow} · ${thread.run.item}` : "Chat"}
          </span>
          <span className="ml-auto shrink-0 tabular-nums">{thread.time}</span>
        </span>
      </SidebarMenuButton>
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
export function GroupedRunList({ activeOn }: { activeOn: Surface }) {
  const { allGroups } = useRunFilters();
  const groups = runGroups
    .map((group) => ({ ...group, runs: runsInGroup(allGroups, group.id) }))
    .filter((group) => group.runs.length > 0);
  return (
    <SidebarContent>
      {groups.map((group) => (
        <SidebarGroup key={group.id} className="px-2 py-1">
          <SidebarGroupLabel className="gap-2">
            <span className="min-w-0 flex-1">{group.label}</span>
            <span className="font-normal tabular-nums">{group.runs.length}</span>
          </SidebarGroupLabel>
          <FlatRunList threads={group.runs} activeOn={activeOn} />
        </SidebarGroup>
      ))}
    </SidebarContent>
  );
}
