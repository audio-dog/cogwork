// PROTOTYPE — throwaway. Variant A of wayfinder ticket #1755, "Sidebar modes": three tabs at the top
// of the left sidebar change what it lists. Threads: the thread list of the chat. Runs: the Runs,
// grouped by state, with filters. Workflows: the list of Workflows. The main view shows what the
// list opens. Delete this file with the other layout-prototype files.

import { InputGroup, InputGroupAddon, InputGroupInput } from "@cogwork/ui/components/input-group";
import { Sidebar, SidebarContent } from "@cogwork/ui/components/sidebar";
import { Tabs, TabsList, TabsTrigger } from "@cogwork/ui/components/tabs";
import { RiSearchLine } from "@remixicon/react";

import type { Surface } from "../store/layout-prototype";
import { usePrototype } from "./layout-prototype-context";
import {
  BrandHeader,
  FooterRow,
  SidebarResize,
  SidebarToggle,
  ThreadMain,
  WorkflowMain,
} from "./layout-prototype-frame";
import { needsYou } from "./layout-prototype-runs-data";
import { GroupedRunList, WorkflowFilterMenu } from "./layout-prototype-runs-list";
import { ThreadList } from "./layout-prototype-sidebar";
import { ListHeader } from "./layout-prototype-sidebar-header";
import { WorkflowList } from "./workflow-editor-prototype-list";

function ModeTabs() {
  const { state, actions, meta } = usePrototype();
  const waiting = meta.threads.filter(needsYou).length;
  return (
    <Tabs
      value={state.surface}
      onValueChange={(value: Surface) => actions.showSurface(value)}
      className="px-2 pb-1"
    >
      <TabsList className="w-full">
        <TabsTrigger value="chat">Threads</TabsTrigger>
        <TabsTrigger value="runs">
          Runs
          {waiting > 0 && (
            <span className="ml-1 rounded-full bg-warning/20 px-1.5 text-[10px] leading-4 tabular-nums">
              {waiting}
            </span>
          )}
        </TabsTrigger>
        <TabsTrigger value="workflows">Workflows</TabsTrigger>
      </TabsList>
    </Tabs>
  );
}

function RunListHeader() {
  return (
    <div className="flex items-center gap-1 p-2">
      <InputGroup className="border-transparent font-medium text-muted-foreground hover:bg-sidebar-accent dark:bg-transparent">
        <InputGroupAddon>
          <RiSearchLine />
        </InputGroupAddon>
        <InputGroupInput type="search" placeholder="Search Runs" aria-label="Search Runs" />
      </InputGroup>
      <WorkflowFilterMenu />
    </div>
  );
}

function ModeList() {
  const { state } = usePrototype();
  if (state.surface === "workflows") {
    return (
      <SidebarContent>
        <WorkflowList />
      </SidebarContent>
    );
  }
  if (state.surface === "runs") {
    return (
      <>
        <RunListHeader />
        <GroupedRunList activeOn="runs" />
      </>
    );
  }
  return (
    <>
      <ListHeader />
      <ThreadList />
    </>
  );
}

function MainView() {
  const { state } = usePrototype();
  if (state.surface === "workflows") return <WorkflowMain />;
  return <ThreadMain />;
}

export function VariantSidebarModes() {
  return (
    <>
      <Sidebar collapsible="offcanvas">
        <BrandHeader />
        <ModeTabs />
        <ModeList />
        <FooterRow workflowsButton={false} />
      </Sidebar>
      <MainView />
      <SidebarToggle />
      <SidebarResize />
    </>
  );
}
