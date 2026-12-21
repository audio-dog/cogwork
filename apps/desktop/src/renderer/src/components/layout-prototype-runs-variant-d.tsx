// PROTOTYPE — throwaway. Variant D of wayfinder ticket #1755, "Combined": the answer of the
// maintainer to variants A, B and C. The left sidebar is the one list of B, with its filters on one
// row. The Workflows button at the bottom of the sidebar opens the Workflows as in A: the sidebar
// lists the Workflows and the main view is the editor. The same button closes them. Delete this
// file with the other layout-prototype files.

import { Button } from "@cogwork/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@cogwork/ui/components/dropdown-menu";
import { Sidebar, SidebarContent } from "@cogwork/ui/components/sidebar";
import { cn } from "@cogwork/ui/lib/utils";
import { RiArrowDownSLine, RiArrowLeftSLine } from "@remixicon/react";
import type { ComponentType } from "react";

import type { Surface } from "../store/layout-prototype";
import type { ListFilter } from "../store/layout-prototype-runs";
import { usePrototype } from "./layout-prototype-context";
import {
  BrandHeader,
  FooterRow,
  SidebarResize,
  SidebarToggle,
  ThreadMain,
  WorkflowMain,
} from "./layout-prototype-frame";
import { NeedsYouList, RunsList } from "./layout-prototype-needs-you";
import { useNeedsYou, useNeedsYouVariant } from "./layout-prototype-needs-you-state";
import { NeedsYouPage } from "./layout-prototype-needs-you-variant-c";
import { WorkflowFilterMenu } from "./layout-prototype-runs-list";
import { useRunFilters } from "./layout-prototype-runs-state";
import { FilteredList, listFilters, needsThePerson } from "./layout-prototype-runs-variant-b";
import { ListHeader } from "./layout-prototype-sidebar-header";
import { WorkflowList } from "./workflow-editor-prototype-list";

function WaitingCount({ count }: { count: number }) {
  if (count === 0) return null;
  return (
    <span className="rounded-full bg-warning/20 px-1.5 text-[10px] leading-4 tabular-nums">{count}</span>
  );
}

const chipFilters = listFilters.filter((filter) => filter.key !== "all");

/** No chip pressed is "All": a press on the pressed chip lets it go. "All" needs no chip of its own. */
function FilterChips({ waiting }: { waiting: number }) {
  const { listFilter, setListFilter } = useRunFilters();
  return (
    <div className="flex items-center gap-0.5 @max-[14rem]:hidden">
      {chipFilters.map((filter) => (
        <Button
          key={filter.key}
          size="xs"
          variant={listFilter === filter.key ? "secondary" : "ghost"}
          aria-pressed={listFilter === filter.key}
          className={cn("px-1.5", listFilter !== filter.key && "text-muted-foreground")}
          onClick={() => setListFilter(listFilter === filter.key ? "all" : filter.key)}
        >
          {filter.label}
          {filter.key === "needs-you" && <WaitingCount count={waiting} />}
        </Button>
      ))}
    </div>
  );
}

/**
 * The same filters as one menu, for a narrow sidebar. The trigger names the filter. While the list
 * does not show "Needs you", a dot on the trigger says that something waits for the person.
 */
function FilterMenu({ waiting }: { waiting: number }) {
  const { listFilter, setListFilter } = useRunFilters();
  const current = listFilters.find((filter) => filter.key === listFilter) ?? listFilters[0];
  const showsNeedsYou = listFilter === "needs-you";
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button size="xs" variant="secondary" className="relative hidden px-2 @max-[14rem]:inline-flex" />
        }
      >
        {current.label}
        {showsNeedsYou && <WaitingCount count={waiting} />}
        <RiArrowDownSLine data-icon="inline-end" />
        {!showsNeedsYou && waiting > 0 && (
          <span
            aria-label={`${waiting} need you`}
            className="absolute -top-0.5 -right-0.5 size-1.5 rounded-full bg-warning"
          />
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-40">
        <DropdownMenuGroup>
          <DropdownMenuRadioGroup
            value={listFilter}
            onValueChange={(value: ListFilter) => setListFilter(value)}
          >
            {listFilters.map((filter) => (
              <DropdownMenuRadioItem key={filter.key} value={filter.key}>
                <span className="flex-1">{filter.label}</span>
                {filter.key === "needs-you" && <WaitingCount count={waiting} />}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * One row at each width. A wide sidebar shows the filters as chips; below 14rem the chips become
 * one menu (a container query on the row, so it follows the width of the sidebar, not the window).
 */
function FilterRow() {
  const prototype = usePrototype();
  const { variant } = useNeedsYouVariant();
  const { meta } = useNeedsYou();
  const { listFilter } = useRunFilters();
  const waiting = variant === "off" ? prototype.meta.threads.filter(needsThePerson).length : meta.count;
  return (
    <div className="@container px-2 pb-1">
      <div className="flex h-7 items-center gap-1">
        <FilterChips waiting={waiting} />
        <FilterMenu waiting={waiting} />
        {listFilter === "runs" && (
          <div className="ml-auto">
            <WorkflowFilterMenu iconOnly />
          </div>
        )}
      </div>
    </div>
  );
}

function BackToThreads() {
  const { actions } = usePrototype();
  return (
    <div className="px-2 pb-1">
      <Button
        size="xs"
        variant="ghost"
        className="text-muted-foreground"
        onClick={() => actions.showSurface("chat")}
      >
        <RiArrowLeftSLine data-icon="inline-start" />
        Threads
      </Button>
    </div>
  );
}

const listsOfNeedsYou: Partial<Record<ListFilter, ComponentType>> = {
  runs: RunsList,
  "needs-you": NeedsYouList,
};

function ListOfFilter() {
  const { variant } = useNeedsYouVariant();
  const { listFilter } = useRunFilters();
  const List = (variant === "off" ? undefined : listsOfNeedsYou[listFilter]) ?? FilteredList;
  return <List />;
}

function SidebarList() {
  const { state } = usePrototype();
  if (state.surface === "workflows") {
    return (
      <>
        <BackToThreads />
        <SidebarContent>
          <WorkflowList />
        </SidebarContent>
      </>
    );
  }
  return (
    <>
      <ListHeader />
      <FilterRow />
      <ListOfFilter />
    </>
  );
}

const mainViews: Partial<Record<Surface, ComponentType>> = {
  workflows: WorkflowMain,
  "needs-you": NeedsYouPage,
};

function MainView() {
  const { state } = usePrototype();
  const Main = mainViews[state.surface] ?? ThreadMain;
  return <Main />;
}

export function VariantCombined() {
  return (
    <>
      <Sidebar collapsible="offcanvas">
        <BrandHeader />
        <SidebarList />
        <FooterRow workflowsButton />
      </Sidebar>
      <MainView />
      <SidebarToggle />
      <SidebarResize />
    </>
  );
}
