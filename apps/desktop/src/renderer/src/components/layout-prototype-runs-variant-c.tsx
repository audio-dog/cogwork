// PROTOTYPE — throwaway. Variant C of wayfinder ticket #1755, "Runs page": three entries above the
// thread list — Needs you, Runs, Workflows. Needs you and Runs open a table of Runs with filters in
// the main view. A row opens the thread of the Run, with "Runs" at the start of its breadcrumb. The
// Workflows entry opens to the list of Workflows, and the editor opens in the main view. Delete this
// file with the other layout-prototype files.

import { Button } from "@cogwork/ui/components/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@cogwork/ui/components/collapsible";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@cogwork/ui/components/dropdown-menu";
import { Empty, EmptyDescription, EmptyHeader } from "@cogwork/ui/components/empty";
import {
  Sidebar,
  SidebarGroup,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarSeparator,
} from "@cogwork/ui/components/sidebar";
import {
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
} from "@cogwork/ui/components/sidebar-menu-sub";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@cogwork/ui/components/table";
import { Tabs, TabsList, TabsTrigger } from "@cogwork/ui/components/tabs";
import { RiArrowRightSLine, RiFolderLine, RiInbox2Line, RiNodeTree, RiPlayList2Line } from "@remixicon/react";

import { usePrototype } from "./layout-prototype-context";
import { projects, type Thread } from "./layout-prototype-data";
import {
  BrandHeader,
  FooterRow,
  PageMain,
  SidebarResize,
  SidebarToggle,
  ThreadMain,
  WorkflowMain,
} from "./layout-prototype-frame";
import { ProjectMonogram } from "./layout-prototype-project-monogram";
import { PlacePrototypeBar } from "./layout-prototype-runs-bar";
import type { RunGroupId } from "./layout-prototype-runs-data";
import { needsYou, runGroups, runsInGroup } from "./layout-prototype-runs-data";
import { WorkflowFilterMenu } from "./layout-prototype-runs-list";
import { useRunFilters } from "./layout-prototype-runs-state";
import { RunStatusLabel } from "./layout-prototype-runs-strip";
import { ThreadList } from "./layout-prototype-sidebar";
import { ListHeader } from "./layout-prototype-sidebar-header";
import { useWorkflowEditor } from "./workflow-editor-prototype-context";

function useShowRuns() {
  const { actions } = usePrototype();
  const { setGroup } = useRunFilters();
  return (group: RunGroupId | "all") => {
    setGroup(group);
    return actions.showSurface("runs");
  };
}

function WorkflowsEntry() {
  const { state } = usePrototype();
  const editor = useWorkflowEditor();
  const onWorkflows = state.surface === "workflows";
  return (
    <Collapsible render={<SidebarMenuItem />} defaultOpen={onWorkflows}>
      <SidebarMenuButton render={<CollapsibleTrigger />} isActive={onWorkflows} className="group/entry">
        <RiNodeTree />
        <span className="min-w-0 flex-1">Workflows</span>
        <RiArrowRightSLine className="ml-auto transition-transform group-aria-expanded/entry:rotate-90" />
      </SidebarMenuButton>
      <CollapsibleContent>
        <SidebarMenuSub>
          {editor.meta.workflows.map((workflow) => (
            <SidebarMenuSubItem key={workflow.id}>
              <SidebarMenuSubButton
                render={<button type="button" aria-label={workflow.name} />}
                isActive={onWorkflows && editor.state.workflowId === workflow.id}
                onClick={() => editor.actions.openWorkflow(workflow.id)}
              >
                <span className="min-w-0 flex-1 truncate">{workflow.name}</span>
                {!workflow.on && <span className="text-xs text-muted-foreground">Off</span>}
              </SidebarMenuSubButton>
            </SidebarMenuSubItem>
          ))}
        </SidebarMenuSub>
      </CollapsibleContent>
    </Collapsible>
  );
}

function Entries() {
  const { state, meta } = usePrototype();
  const { group } = useRunFilters();
  const showRuns = useShowRuns();
  const waiting = meta.threads.filter(needsYou).length;
  const onRuns = state.surface === "runs";
  return (
    <SidebarGroup className="px-2 py-1">
      <SidebarMenu>
        <SidebarMenuItem>
          <SidebarMenuButton isActive={onRuns && group === "needs-you"} onClick={() => showRuns("needs-you")}>
            <RiInbox2Line />
            Needs you
          </SidebarMenuButton>
          {waiting > 0 && <SidebarMenuBadge className="text-warning-foreground">{waiting}</SidebarMenuBadge>}
        </SidebarMenuItem>
        <SidebarMenuItem>
          <SidebarMenuButton isActive={onRuns && group !== "needs-you"} onClick={() => showRuns("all")}>
            <RiPlayList2Line />
            Runs
          </SidebarMenuButton>
        </SidebarMenuItem>
        <WorkflowsEntry />
      </SidebarMenu>
    </SidebarGroup>
  );
}

const allProjects = "all";

function ProjectFilterMenu() {
  const { state, actions } = usePrototype();
  const scoped = state.projectScope[0] ?? null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button size="xs" variant={scoped === null ? "ghost" : "secondary"} />}>
        <RiFolderLine data-icon="inline-start" />
        {scoped ?? "Project"}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-44">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Project</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            value={scoped ?? allProjects}
            onValueChange={(value: string) => actions.setProjectScope(value === allProjects ? [] : [value])}
          >
            <DropdownMenuRadioItem value={allProjects}>All projects</DropdownMenuRadioItem>
            {projects.map((project) => (
              <DropdownMenuRadioItem key={project.name} value={project.name}>
                {project.name}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function FilterBar() {
  const { group, setGroup, allGroups } = useRunFilters();
  return (
    <div className="flex shrink-0 items-center gap-2 px-5 py-2">
      <Tabs value={group} onValueChange={(value: RunGroupId | "all") => setGroup(value)}>
        <TabsList>
          <TabsTrigger value="all">
            All <span className="text-muted-foreground tabular-nums">{allGroups.length}</span>
          </TabsTrigger>
          {runGroups.map((runGroup) => (
            <TabsTrigger key={runGroup.id} value={runGroup.id}>
              {runGroup.label}{" "}
              <span className="text-muted-foreground tabular-nums">
                {runsInGroup(allGroups, runGroup.id).length}
              </span>
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <div className="ml-auto flex items-center gap-1">
        <WorkflowFilterMenu />
        <ProjectFilterMenu />
      </div>
    </div>
  );
}

function RunTableRow({ thread }: { thread: Thread }) {
  const { actions } = usePrototype();
  const open = () => {
    actions.openThread(thread.id);
    return actions.showSurface("chat");
  };
  return (
    <TableRow className="cursor-pointer" onClick={open}>
      <TableCell className="w-36">
        <RunStatusLabel thread={thread} />
      </TableCell>
      <TableCell className="max-w-72 truncate font-medium">{thread.title}</TableCell>
      <TableCell>{thread.run?.workflow}</TableCell>
      <TableCell className="text-muted-foreground">{thread.run?.item}</TableCell>
      <TableCell>
        {thread.project && (
          <span className="inline-flex items-center gap-1.5">
            <ProjectMonogram project={thread.project} />
            {thread.project}
          </span>
        )}
      </TableCell>
      <TableCell className="max-w-60 truncate text-muted-foreground">{thread.run?.outcome}</TableCell>
      <TableCell className="text-right text-muted-foreground tabular-nums">{thread.time}</TableCell>
    </TableRow>
  );
}

function RunsTable() {
  const { runs } = useRunFilters();
  if (runs.length === 0) {
    return (
      <Empty className="min-h-0 flex-1">
        <EmptyHeader>
          <EmptyDescription>No Run matches these filters</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }
  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-16">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>State</TableHead>
            <TableHead>Title</TableHead>
            <TableHead>Workflow</TableHead>
            <TableHead>Item</TableHead>
            <TableHead>Project</TableHead>
            <TableHead>Result</TableHead>
            <TableHead className="text-right">Time</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {runs.map((thread) => (
            <RunTableRow key={thread.id} thread={thread} />
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function RunsPage() {
  const { group } = useRunFilters();
  return (
    <PageMain title={group === "needs-you" ? "Needs you" : "Runs"} bar={<PlacePrototypeBar />}>
      <FilterBar />
      <RunsTable />
    </PageMain>
  );
}

/** The thread of a Run has "Runs" at the start of its breadcrumb: the way back to the table. */
function RunsCrumb() {
  const { state, meta } = usePrototype();
  const showRuns = useShowRuns();
  const { group } = useRunFilters();
  if (state.home || !meta.thread.run) return null;
  return (
    <Button
      size="xs"
      variant="ghost"
      className="-ml-2 [-webkit-app-region:no-drag]"
      onClick={() => showRuns(group)}
    >
      {group === "needs-you" ? "Needs you" : "Runs"}
      <span className="text-muted-foreground/50">/</span>
    </Button>
  );
}

function MainView() {
  const { state } = usePrototype();
  if (state.surface === "runs") return <RunsPage />;
  if (state.surface === "workflows") return <WorkflowMain />;
  return <ThreadMain leading={<RunsCrumb />} />;
}

export function VariantRunsPage() {
  return (
    <>
      <Sidebar collapsible="offcanvas">
        <BrandHeader />
        <Entries />
        <SidebarSeparator />
        <ListHeader />
        <ThreadList />
        <FooterRow workflowsButton={false} />
      </Sidebar>
      <MainView />
      <SidebarToggle />
      <SidebarResize />
    </>
  );
}
