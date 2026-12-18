// PROTOTYPE — throwaway. Variant B of wayfinder ticket #1755, "One list": the threads and the Runs
// are in one list, and filters above it find them: All, Chats, Runs, Needs you. A Run is a thread
// row; a running Run is in the Working shelf. The Workflows are a section at the bottom of the
// sidebar, and the editor opens in the main view. Delete this file with the other layout-prototype
// files.

import { Button } from "@cogwork/ui/components/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@cogwork/ui/components/collapsible";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@cogwork/ui/components/sidebar";
import { cn } from "@cogwork/ui/lib/utils";
import { RiAddLine, RiArrowRightSLine } from "@remixicon/react";

import type { ListFilter } from "../store/layout-prototype-runs";
import { usePrototype } from "./layout-prototype-context";
import type { Thread } from "./layout-prototype-data";
import {
  BrandHeader,
  FooterRow,
  SidebarResize,
  SidebarToggle,
  ThreadMain,
  WorkflowMain,
} from "./layout-prototype-frame";
import { chatNeedsYou, isQueuedRun, isRun, needsYou } from "./layout-prototype-runs-data";
import { FlatRunList, GroupedRunList, WorkflowFilterMenu } from "./layout-prototype-runs-list";
import { useRunFilters } from "./layout-prototype-runs-state";
import { ThreadList } from "./layout-prototype-sidebar";
import { ListHeader } from "./layout-prototype-sidebar-header";
import { useWorkflowEditor } from "./workflow-editor-prototype-context";

export const needsThePerson = (thread: Thread) => needsYou(thread) || chatNeedsYou(thread);

export const listFilters: ReadonlyArray<{ readonly key: ListFilter; readonly label: string }> = [
  { key: "all", label: "All" },
  { key: "chats", label: "Chats" },
  { key: "runs", label: "Runs" },
  { key: "needs-you", label: "Needs you" },
];

function FilterChips() {
  const { meta } = usePrototype();
  const { listFilter, setListFilter } = useRunFilters();
  const waiting = meta.threads.filter(needsThePerson).length;
  return (
    <div className="flex flex-wrap items-center gap-1 px-2 pb-1">
      {listFilters.map((filter) => (
        <Button
          key={filter.key}
          size="xs"
          variant={listFilter === filter.key ? "secondary" : "ghost"}
          className={cn(listFilter !== filter.key && "text-muted-foreground")}
          onClick={() => setListFilter(filter.key)}
        >
          {filter.label}
          {filter.key === "needs-you" && waiting > 0 && (
            <span className="rounded-full bg-warning/20 px-1.5 text-[10px] leading-4 tabular-nums">
              {waiting}
            </span>
          )}
        </Button>
      ))}
      {listFilter === "runs" && (
        <div className="ml-auto">
          <WorkflowFilterMenu />
        </div>
      )}
    </div>
  );
}

/** "All" has each thread and each Run that has a thread. A queued Run has no thread yet (NW-06). */
const listRules: Record<"all" | "chats", (thread: Thread) => boolean> = {
  all: (thread) => !isQueuedRun(thread),
  chats: (thread) => !isRun(thread),
};

function NeedsYouList() {
  const { meta } = usePrototype();
  return (
    <SidebarContent>
      <SidebarGroup className="px-2 py-1">
        <FlatRunList threads={meta.threads.filter(needsThePerson)} activeOn="chat" />
      </SidebarGroup>
    </SidebarContent>
  );
}

export function FilteredList() {
  const { listFilter } = useRunFilters();
  if (listFilter === "runs") return <GroupedRunList activeOn="chat" />;
  if (listFilter === "needs-you") return <NeedsYouList />;
  return <ThreadList holds={listRules[listFilter]} />;
}

function WorkflowsSection() {
  const { state } = usePrototype();
  const editor = useWorkflowEditor();
  return (
    <Collapsible defaultOpen render={<SidebarGroup className="shrink-0 border-t px-2 py-1" />}>
      <SidebarGroupLabel className="group/section gap-2 pr-0">
        <CollapsibleTrigger className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-start">
          <span className="min-w-0 flex-1">Workflows</span>
          <span className="font-normal tabular-nums">{editor.meta.workflows.length}</span>
          <RiArrowRightSLine className="size-3 transition-transform group-has-aria-expanded/section:rotate-90" />
        </CollapsibleTrigger>
        <Button
          size="icon-xs"
          variant="ghost"
          aria-label="New Workflow"
          onClick={() => editor.actions.createWorkflow("run")}
        >
          <RiAddLine />
        </Button>
      </SidebarGroupLabel>
      <CollapsibleContent>
        <SidebarMenu className="max-h-36 overflow-y-auto">
          {editor.meta.workflows.map((workflow) => (
            <SidebarMenuItem key={workflow.id}>
              <SidebarMenuButton
                size="sm"
                isActive={state.surface === "workflows" && editor.state.workflowId === workflow.id}
                onClick={() => editor.actions.openWorkflow(workflow.id)}
              >
                <span className="min-w-0 flex-1 truncate">{workflow.name}</span>
                {!workflow.on && <span className="text-xs text-muted-foreground">Off</span>}
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </CollapsibleContent>
    </Collapsible>
  );
}

function MainView() {
  const { state } = usePrototype();
  if (state.surface === "workflows") return <WorkflowMain />;
  return <ThreadMain />;
}

export function VariantOneList() {
  return (
    <>
      <Sidebar collapsible="offcanvas">
        <BrandHeader />
        <ListHeader />
        <FilterChips />
        <FilteredList />
        <WorkflowsSection />
        <FooterRow workflowsButton={false} />
      </Sidebar>
      <MainView />
      <SidebarToggle />
      <SidebarResize />
    </>
  );
}
