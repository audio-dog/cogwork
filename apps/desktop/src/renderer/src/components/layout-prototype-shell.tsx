// PROTOTYPE — throwaway. The shell of the app with the chat as the home screen (wayfinder ticket
// #1535): the chat shell of t3code, and one Workflows page for the AFK system. The maintainer chose
// this layout from three.
// Delete this file with the other layout-prototype files.

import "./layout-prototype.css";
import { Button } from "@cogwork/ui/components/button";
import {
  Sidebar,
  SidebarFooter,
  SidebarHeader,
  SidebarInset,
  SidebarTrigger,
  useSidebar,
} from "@cogwork/ui/components/sidebar";
import { Tabs, TabsList, TabsTrigger } from "@cogwork/ui/components/tabs";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@cogwork/ui/components/tooltip";
import { cn } from "@cogwork/ui/lib/utils";
import { useTimeoutEffect } from "@react-hookz/web";
import {
  RiArrowGoBackLine,
  RiArrowLeftSLine,
  RiBarChart2Line,
  RiNodeTree,
  RiSettings3Line,
} from "@remixicon/react";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import type { Surface } from "../store/layout-prototype";
import { HistoryNav } from "./history-nav";
import { ChatPrototypeBar, PrototypeBar } from "./layout-prototype-bar";
import { ChatSessionProvider } from "./layout-prototype-chat-provider";
import { usePrototype } from "./layout-prototype-context";
import { attentionThreads, runThreads } from "./layout-prototype-data";
import {
  AttentionList,
  PanelControls,
  RightPanel,
  RunList,
  ThreadBody,
  ThreadBreadcrumb,
} from "./layout-prototype-parts";
import { ThreadList } from "./layout-prototype-sidebar";
import { ListHeader } from "./layout-prototype-sidebar-header";
import { SidebarResizeHandle, useSidebarWidth } from "./sidebar-resize";
import { WorkflowEditorPrototype } from "./workflow-editor-prototype";
import { useWorkflowEditor } from "./workflow-editor-prototype-context";
import { WorkflowList } from "./workflow-editor-prototype-list";

const runAttentionThreads = attentionThreads.filter((thread) => thread.run);
const firstRunId = runThreads[0].id;

function SidebarToggle() {
  return (
    <div className="pointer-events-none fixed top-0 left-[var(--workspace-controls-left)] z-50 flex h-13 items-center">
      <SidebarTrigger className="pointer-events-auto [-webkit-app-region:no-drag]" />
    </div>
  );
}

/** The header of the t3code sidebar: the wordmark, then the history buttons. */
function BrandHeader() {
  return (
    <SidebarHeader className="h-13 shrink-0 flex-row items-center gap-1 py-0 pr-3 pl-0 [-webkit-app-region:drag]">
      <span className="ml-(--workspace-titlebar-content-left) text-sm font-medium tracking-tight">
        cog<span className="text-muted-foreground">work</span>
      </span>
      <div className="-ml-(--workspace-titlebar-content-left)">
        <HistoryNav />
      </div>
    </SidebarHeader>
  );
}

function SidebarResize() {
  const { setWidth, reset } = useSidebarWidth();
  return <SidebarResizeHandle onCommit={setWidth} onReset={reset} />;
}

function TopBar({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <header
      className={cn(
        "flex h-13 min-h-13 shrink-0 items-center gap-3 px-5 [-webkit-app-region:drag]",
        className,
      )}
    >
      {children}
    </header>
  );
}

/** Leaves room for the window controls and the sidebar toggle when the thread sidebar is closed. */
function ThreadTopBar({ children }: { children: ReactNode }) {
  const { state } = useSidebar();
  return (
    <TopBar className={cn(state === "collapsed" && "pl-[var(--workspace-titlebar-content-left)]")}>
      {children}
    </TopBar>
  );
}

function PanelRegion() {
  const { state } = usePrototype();
  if (!state.panelOpen) return null;
  return (
    <aside className="h-full w-[min(540px,45%)] shrink-0 border-l">
      <RightPanel />
    </aside>
  );
}

function IconLink({
  label,
  count,
  onClick,
  children,
}: {
  label: string;
  count?: number;
  onClick?: () => void;
  children: ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            aria-label={label}
            size="icon"
            variant="ghost"
            className="relative text-muted-foreground"
            onClick={onClick}
          />
        }
      >
        {children}
        {count !== undefined && count > 0 && (
          <span
            className="absolute top-1 right-1 size-1.5 rounded-full bg-warning"
            aria-label={`${count} need you`}
          />
        )}
      </TooltipTrigger>
      <TooltipContent side="top">{label}</TooltipContent>
    </Tooltip>
  );
}

function SettingsIconLink() {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            aria-label="Settings"
            size="icon"
            variant="ghost"
            className="text-muted-foreground"
            nativeButton={false}
            render={<Link to="/settings" />}
          />
        }
      >
        <RiSettings3Line />
      </TooltipTrigger>
      <TooltipContent side="top">Settings</TooltipContent>
    </Tooltip>
  );
}

/**
 * TH-11: the notice of t3code after a sidebar action: "Settled, Undo". It fills the free space of
 * the footer row, so it does not move or cover the list. It goes after 5 seconds.
 */
function UndoNoticeShown({ summary }: { summary: string }) {
  const { actions } = usePrototype();
  useTimeoutEffect(actions.dismissUndo, 5000);
  return (
    <output className="ml-auto flex min-w-0 items-center gap-1 pr-1 text-xs text-muted-foreground transition-opacity duration-200 ease-out starting:opacity-0">
      <span className="truncate">{summary}</span>
      <Button size="xs" variant="link" className="h-auto p-0" onClick={actions.undo}>
        <RiArrowGoBackLine data-icon="inline-start" />
        Undo
      </Button>
    </output>
  );
}

function UndoNotice() {
  const { state } = usePrototype();
  if (state.undoSummary === null) return null;
  return <UndoNoticeShown key={state.undoId} summary={state.undoSummary} />;
}

function ChatSidebar() {
  const { actions } = usePrototype();
  const openWorkflowsPage = () => {
    actions.openThread(runAttentionThreads[0]?.id ?? firstRunId);
    actions.showSurface("attention");
  };
  return (
    <Sidebar collapsible="offcanvas">
      <BrandHeader />
      <ListHeader />
      <ThreadList />
      <SidebarFooter className="flex-row items-center gap-1 pt-1">
        <SettingsIconLink />
        <IconLink label="Workflows" count={runAttentionThreads.length} onClick={openWorkflowsPage}>
          <RiNodeTree />
        </IconLink>
        <IconLink label="Usage">
          <RiBarChart2Line />
        </IconLink>
        <UndoNotice />
      </SidebarFooter>
    </Sidebar>
  );
}

const workflowsPageTabs: ReadonlyArray<{ readonly key: Surface; readonly label: string }> = [
  { key: "attention", label: "Needs you" },
  { key: "runs", label: "All runs" },
  { key: "workflows", label: "Definitions" },
];

function WorkflowsPageList() {
  const { state } = usePrototype();
  if (state.surface === "workflows") return <WorkflowList />;
  if (state.surface === "runs") return <RunList />;
  return <AttentionList rows={runAttentionThreads} />;
}

/**
 * Variant D of the Workflow editor has three columns: the list, the editor, and the conversation.
 * Its list is thus only as wide as the names need.
 */
function WorkflowsPageListColumn() {
  const { state } = usePrototype();
  const { state: editor } = useWorkflowEditor();
  const narrow = state.surface === "workflows" && editor.variant === "D";
  return (
    <div
      className={cn(
        "shrink-0 overflow-auto border-r",
        narrow && "w-64",
        !narrow && "w-[42%] max-w-[620px] min-w-[340px]",
      )}
    >
      <WorkflowsPageList />
    </div>
  );
}

/** t3code opens the thread of a workflow step in a pane beside the list, with a link to the full thread. */
function RunThreadPane() {
  const { actions } = usePrototype();
  return (
    <OpenThreadSession>
      <div className="flex h-10 shrink-0 items-center gap-2 border-b px-3">
        <ThreadBreadcrumb />
        <Button size="xs" variant="outline" className="ml-auto" onClick={() => actions.showSurface("chat")}>
          Open thread
        </Button>
      </div>
      <ThreadBody />
    </OpenThreadSession>
  );
}

function WorkflowsPage() {
  const { state, actions } = usePrototype();
  return (
    <SidebarInset className="h-svh overflow-hidden">
      <TopBar className="border-b pl-(--workspace-titlebar-content-left)">
        <Button
          size="sm"
          variant="ghost"
          className="[-webkit-app-region:no-drag]"
          onClick={actions.startNewThread}
        >
          <RiArrowLeftSLine data-icon="inline-start" />
          Back
        </Button>
        <span className="text-sm font-medium">Workflows</span>
        <Tabs
          value={state.surface}
          onValueChange={actions.showSurface}
          className="[-webkit-app-region:no-drag]"
        >
          <TabsList>
            {workflowsPageTabs.map((tab) => (
              <TabsTrigger key={tab.key} value={tab.key}>
                {tab.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </TopBar>
      <div className="flex min-h-0 flex-1">
        <WorkflowsPageListColumn />
        <div className="flex min-w-0 flex-1 flex-col">
          {state.surface === "workflows" ? <WorkflowEditorPrototype /> : <RunThreadPane />}
        </div>
      </div>
      <PrototypeBar />
    </SidebarInset>
  );
}

/** One `useChat` session for each thread: a different thread starts its own session. */
function OpenThreadSession({ children }: { children: ReactNode }) {
  const { meta } = usePrototype();
  return <ChatSessionProvider key={meta.thread.id}>{children}</ChatSessionProvider>;
}

function ChatShell() {
  return (
    <>
      <ChatSidebar />
      <SidebarInset className="h-svh overflow-hidden">
        <div className="flex h-full min-h-0">
          <OpenThreadSession>
            <div className="flex min-w-0 flex-1 flex-col">
              <ThreadTopBar>
                <ThreadBreadcrumb />
                <PanelControls />
              </ThreadTopBar>
              <ThreadBody />
            </div>
            <ChatPrototypeBar />
          </OpenThreadSession>
          <PanelRegion />
        </div>
      </SidebarInset>
      <SidebarToggle />
      <SidebarResize />
    </>
  );
}

function ShellSurface() {
  const { state } = usePrototype();
  if (state.surface === "chat") return <ChatShell />;
  return <WorkflowsPage />;
}

/**
 * One `TooltipProvider` for the shell. All tooltips below it are one delay group, as in t3code:
 * the first opens after 600 ms, and the next opens with no delay if the pointer gets to it in
 * 400 ms. A provider for each part of the window makes a group for each part, and the delay starts
 * again between them. The 100 ms before a close is the time that t3code gives.
 */
export function LayoutPrototypeShell() {
  return (
    <TooltipProvider delay={600} closeDelay={100} timeout={400}>
      <ShellSurface />
    </TooltipProvider>
  );
}
