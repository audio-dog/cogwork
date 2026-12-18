// PROTOTYPE — throwaway. The parts of the window that each variant of wayfinder ticket #1755 shares:
// the sidebar header and footer, the top bar, and the two main views (the open thread, and the
// Workflow editor). A variant decides what the left sidebar lists and which main view shows.
// The parts come from the shell of the chat home layout prototype (wayfinder ticket #1535).
// Delete this file with the other layout-prototype files.

import { Button } from "@cogwork/ui/components/button";
import {
  SidebarFooter,
  SidebarHeader,
  SidebarInset,
  SidebarTrigger,
  useSidebar,
} from "@cogwork/ui/components/sidebar";
import { Tooltip, TooltipContent, TooltipTrigger } from "@cogwork/ui/components/tooltip";
import { cn } from "@cogwork/ui/lib/utils";
import { useTimeoutEffect } from "@react-hookz/web";
import { RiArrowGoBackLine, RiBarChart2Line, RiNodeTree, RiSettings3Line } from "@remixicon/react";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { HistoryNav } from "./history-nav";
import { ChatPrototypeBar } from "./layout-prototype-bar";
import { ChatSessionProvider } from "./layout-prototype-chat-provider";
import { usePrototype } from "./layout-prototype-context";
import { PanelControls, RightPanel, ThreadBody, ThreadBreadcrumb } from "./layout-prototype-parts";
import { QueuedRunBody } from "./layout-prototype-runs-strip";
import { SidebarResizeHandle, useSidebarWidth } from "./sidebar-resize";
import { WorkflowEditorPrototype } from "./workflow-editor-prototype";
import { WorkflowEditorBar } from "./workflow-editor-prototype-bar";
import { useWorkflowEditor } from "./workflow-editor-prototype-context";

export function SidebarToggle() {
  return (
    <div className="pointer-events-none fixed top-0 left-[var(--workspace-controls-left)] z-50 flex h-13 items-center">
      <SidebarTrigger className="pointer-events-auto [-webkit-app-region:no-drag]" />
    </div>
  );
}

/** The header of the t3code sidebar: the wordmark, then the history buttons. */
export function BrandHeader() {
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

export function SidebarResize() {
  const { setWidth, reset } = useSidebarWidth();
  return <SidebarResizeHandle onCommit={setWidth} onReset={reset} />;
}

/** Leaves room for the window controls and the sidebar toggle when the sidebar is closed. */
function TopBar({ children }: { children: ReactNode }) {
  const { state } = useSidebar();
  return (
    <header
      className={cn(
        "flex h-13 min-h-13 shrink-0 items-center gap-3 px-5 [-webkit-app-region:drag]",
        state === "collapsed" && "pl-[var(--workspace-titlebar-content-left)]",
      )}
    >
      {children}
    </header>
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
  pressed = false,
  onClick,
  children,
}: {
  label: string;
  pressed?: boolean;
  onClick?: () => void;
  children: ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            aria-label={label}
            aria-pressed={pressed}
            size="icon"
            variant={pressed ? "secondary" : "ghost"}
            className={cn(!pressed && "text-muted-foreground")}
            onClick={onClick}
          />
        }
      >
        {children}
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
            render={<Link to="/settings-prototype" />}
          />
        }
      >
        <RiSettings3Line />
      </TooltipTrigger>
      <TooltipContent side="top">Settings</TooltipContent>
    </Tooltip>
  );
}

/** TH-11: the notice of t3code after a sidebar action: "Settled, Undo". It goes after 5 seconds. */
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

/** The footer of the sidebar. The Workflows button turns the Workflows on and off; it shows pressed while they are open. */
export function FooterRow({ workflowsButton }: { workflowsButton: boolean }) {
  const { state, actions } = usePrototype();
  const onWorkflows = state.surface === "workflows";
  return (
    <SidebarFooter className="flex-row items-center gap-1 pt-1">
      <SettingsIconLink />
      {workflowsButton && (
        <IconLink
          label="Workflows"
          pressed={onWorkflows}
          onClick={() => actions.showSurface(onWorkflows ? "chat" : "workflows")}
        >
          <RiNodeTree />
        </IconLink>
      )}
      <IconLink label="Usage">
        <RiBarChart2Line />
      </IconLink>
      <UndoNotice />
    </SidebarFooter>
  );
}

/** One `useChat` session for each thread: a different thread starts its own session. */
function OpenThreadSession({ children }: { children: ReactNode }) {
  const { meta } = usePrototype();
  return <ChatSessionProvider key={meta.thread.id}>{children}</ChatSessionProvider>;
}

function OpenThreadBody() {
  const { state, meta } = usePrototype();
  if (!state.home && meta.thread.run?.state === "queued") return <QueuedRunBody run={meta.thread.run} />;
  return <ThreadBody />;
}

/** The main view of a thread: a chat thread, or the thread of a Run. */
export function ThreadMain({ leading }: { leading?: ReactNode }) {
  return (
    <SidebarInset className="h-svh overflow-hidden">
      <div className="flex h-full min-h-0">
        <OpenThreadSession>
          <div className="flex min-w-0 flex-1 flex-col">
            <TopBar>
              {leading}
              <ThreadBreadcrumb />
              <PanelControls />
            </TopBar>
            <OpenThreadBody />
          </div>
          <ChatPrototypeBar />
        </OpenThreadSession>
        <PanelRegion />
      </div>
    </SidebarInset>
  );
}

function WorkflowCrumb() {
  const { state, meta } = useWorkflowEditor();
  const name = meta.workflows.find((workflow) => workflow.id === state.workflowId)?.name;
  return (
    <nav aria-label="Workflow breadcrumb" className="min-w-0 flex-1">
      <ol className="flex min-w-0 items-center gap-3 text-sm font-medium">
        <li className="text-muted-foreground">Workflows</li>
        <li className="text-muted-foreground/50">/</li>
        <li className="min-w-0 truncate">{state.importOpen ? "Import" : (name ?? "No Workflow")}</li>
      </ol>
    </nav>
  );
}

/**
 * WE-D8: the Workflow editor in the main view, with the conversation with the chat agent as the right
 * sidebar. The structure is that of the thread view: a top bar, the main column, a right column.
 */
export function WorkflowMain({ leading }: { leading?: ReactNode }) {
  return (
    <SidebarInset className="h-svh overflow-hidden">
      <TopBar>
        {leading}
        <WorkflowCrumb />
      </TopBar>
      <div className="flex min-h-0 flex-1 flex-col border-t">
        <WorkflowEditorPrototype />
      </div>
      <WorkflowEditorBar />
    </SidebarInset>
  );
}

/** A main view of a variant with no thread and no Workflow: a top bar and a body. */
export function PageMain({
  title,
  children,
  bar,
}: {
  title: ReactNode;
  children: ReactNode;
  bar: ReactNode;
}) {
  return (
    <SidebarInset className="h-svh overflow-hidden">
      <TopBar>
        <span className="min-w-0 flex-1 text-sm font-medium">{title}</span>
      </TopBar>
      <div className="flex min-h-0 flex-1 flex-col border-t">{children}</div>
      {bar}
    </SidebarInset>
  );
}
