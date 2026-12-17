// PROTOTYPE — throwaway. The shared leaves of the chat home layout prototype (wayfinder ticket
// #1535): thread rows, the chat column, the right panel, and the lists of the AFK system. Each
// variant in layout-prototype-variants.tsx owns its own shell and composes these.
// Delete this file with the other layout-prototype files.

import { Badge } from "@cogwork/ui/components/badge";
import { Button } from "@cogwork/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@cogwork/ui/components/dropdown-menu";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@cogwork/ui/components/item";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@cogwork/ui/components/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "@cogwork/ui/components/tooltip";
import { cn } from "@cogwork/ui/lib/utils";
import {
  RiAddLine,
  RiFlashlightLine,
  RiGitPullRequestLine,
  RiLayoutBottomLine,
  RiLayoutRightLine,
  RiLinksLine,
  RiProfileLine,
  RiRobot2Line,
  RiStopFill,
  RiTerminalBoxLine,
} from "@remixicon/react";
import type { ReactNode } from "react";

import { noProject, type PanelTab } from "../store/layout-prototype";
import { ThreadTitle } from "./layout-prototype-chrome";
import { HomeBody } from "./layout-prototype-composer";
import { usePrototype } from "./layout-prototype-context";
import {
  attentionReason,
  type BackgroundWorkItem,
  type RunState,
  runThreads,
  type Thread,
  threadById,
  type WorkflowDefinition,
  workflows,
} from "./layout-prototype-data";
import { RunStateBadge } from "./layout-prototype-notices";
import { ProjectMonogram } from "./layout-prototype-sidebar";
import { OpenThread } from "./layout-prototype-timeline";

// ---------------------------------------------------------------------------------------------
// The chat column
// ---------------------------------------------------------------------------------------------

function Crumb({ children }: { children: ReactNode }) {
  return <li className="flex min-w-0 shrink-0 items-center gap-1.5 text-muted-foreground">{children}</li>;
}

function CrumbSeparator() {
  return (
    <li aria-hidden className="shrink-0 text-muted-foreground/50">
      /
    </li>
  );
}

function ProjectCrumb({ project }: { project: string | null }) {
  if (!project) return <Crumb>No project</Crumb>;
  return (
    <Crumb>
      <ProjectMonogram project={project} />
      {project}
    </Crumb>
  );
}

function ParentCrumb({ thread }: { thread: Thread }) {
  const { actions } = usePrototype();
  if (!thread.parent) return null;
  const parent = threadById(thread.parent.id);
  return (
    <>
      <li className="flex min-w-0 items-center">
        <button
          type="button"
          className="min-w-0 cursor-pointer truncate rounded-sm text-muted-foreground outline-none [-webkit-app-region:no-drag] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          onClick={() => actions.openThread(parent.id)}
        >
          {parent.title}
        </button>
      </li>
      <CrumbSeparator />
    </>
  );
}

function ThreadCrumbs() {
  const { meta } = usePrototype();
  const { thread } = meta;
  return (
    <>
      <ProjectCrumb project={thread.project} />
      <CrumbSeparator />
      <ParentCrumb thread={thread} />
      <li className="flex min-w-0 items-center">
        <ThreadTitle />
      </li>
    </>
  );
}

function HomeCrumbs() {
  const { state } = usePrototype();
  return (
    <>
      <ProjectCrumb project={state.draftProject === noProject ? null : state.draftProject} />
      <CrumbSeparator />
      <li className="min-w-0 truncate text-foreground">New thread</li>
    </>
  );
}

/**
 * TH-42: the Project, the parent thread, and the title, as the breadcrumb of t3code.
 *
 * The breadcrumb fills the top bar, which is the handle that moves the window. Only a control in
 * it is "no-drag", as in t3code (`.drag-region button`). A "no-drag" on the breadcrumb itself
 * leaves no part of the bar that moves the window.
 */
export function ThreadBreadcrumb() {
  const { state } = usePrototype();
  return (
    <nav aria-label="Thread breadcrumb" className="min-w-0 flex-1">
      <ol className="flex min-w-0 items-center gap-3 text-sm font-medium">
        {state.home ? <HomeCrumbs /> : <ThreadCrumbs />}
      </ol>
    </nav>
  );
}

function ControlButton({
  label,
  pressed,
  onClick,
  children,
}: {
  label: string;
  pressed: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            aria-label={label}
            aria-pressed={pressed}
            size="icon-sm"
            variant={pressed ? "secondary" : "ghost"}
            onClick={onClick}
          />
        }
      >
        {children}
      </TooltipTrigger>
      <TooltipContent side="bottom">{label}</TooltipContent>
    </Tooltip>
  );
}

export function DetailsControl() {
  const { state, actions } = usePrototype();
  return (
    <ControlButton label="Toggle thread details" pressed={state.detailsOpen} onClick={actions.toggleDetails}>
      <RiProfileLine />
    </ControlButton>
  );
}

export function PanelControl() {
  const { state, actions } = usePrototype();
  return (
    <ControlButton label="Toggle right panel" pressed={state.panelOpen} onClick={actions.togglePanel}>
      <RiLayoutRightLine />
    </ControlButton>
  );
}

/** The three controls of the t3code header: the details card, the terminal, and the right panel. */
export function PanelControls() {
  const { state, actions } = usePrototype();
  const terminalShown = state.panelOpen && state.panelTab === "terminal";
  return (
    <div className="flex shrink-0 items-center gap-1 [-webkit-app-region:no-drag]">
      <DetailsControl />
      <ControlButton
        label="Toggle terminal drawer"
        pressed={terminalShown}
        onClick={() => (terminalShown ? actions.togglePanel() : actions.showPanelTab("terminal"))}
      >
        <RiLayoutBottomLine />
      </ControlButton>
      <PanelControl />
    </div>
  );
}

/** The part of the chat column below its header: the home screen, or the open thread. */
export function ThreadBody() {
  const { state } = usePrototype();
  if (state.home) return <HomeBody />;
  return <OpenThread />;
}

// ---------------------------------------------------------------------------------------------
// The right panel (TH-25)
// ---------------------------------------------------------------------------------------------

const changedFiles = [
  { path: "components/layout-prototype-variants.tsx", added: 286, removed: 0 },
  { path: "components/layout-prototype-parts.tsx", added: 94, removed: 12 },
  { path: "components/nav-sidebar.tsx", added: 4, removed: 1 },
  { path: "routes/layout-prototype.tsx", added: 28, removed: 25 },
];

function DiffTab() {
  return (
    <ItemGroup>
      {changedFiles.map((file) => (
        <Item key={file.path} size="xs">
          <ItemContent>
            <ItemTitle className="font-mono text-xs">{file.path}</ItemTitle>
          </ItemContent>
          <ItemActions className="font-mono text-xs tabular-nums">
            <span className="text-success-foreground">+{file.added}</span>
            <span className="text-destructive">−{file.removed}</span>
          </ItemActions>
        </Item>
      ))}
    </ItemGroup>
  );
}

function FilesTab() {
  return (
    <pre className="p-3 font-mono text-xs leading-6 text-muted-foreground">
      {
        "apps/desktop/src/renderer/src\n  components/\n    layout-prototype-data.ts\n    layout-prototype-parts.tsx\n    layout-prototype-variants.tsx\n  routes/\n    layout-prototype.tsx"
      }
    </pre>
  );
}

function TerminalTab() {
  return (
    <pre className="h-full bg-muted/40 p-3 font-mono text-xs leading-6">
      {"$ pnpm typecheck\n> turbo run typecheck\n@cogwork/desktop:typecheck: cache miss, executing\n▍"}
    </pre>
  );
}

function BackgroundWorkRow({ item }: { item: BackgroundWorkItem }) {
  return (
    <Item size="xs">
      <ItemMedia variant="icon">
        {item.kind === "command" ? <RiTerminalBoxLine /> : <RiRobot2Line />}
      </ItemMedia>
      <ItemContent>
        <ItemTitle className={cn(item.kind === "command" && "font-mono text-xs")}>{item.title}</ItemTitle>
      </ItemContent>
      <ItemActions>
        {item.needsPerson && <Badge>Needs input</Badge>}
        <span className="text-xs text-muted-foreground tabular-nums">{item.elapsed}</span>
        <Button size="xs" variant="outline">
          <RiStopFill data-icon="inline-start" />
          Stop
        </Button>
      </ItemActions>
    </Item>
  );
}

/** SA-08: the Subagents tab. Each item has its own Stop. */
function SubagentsTab() {
  const { meta } = usePrototype();
  const items = meta.conversation.backgroundWork;
  if (items.length === 0) return <p className="p-3 text-sm text-muted-foreground">No subagents yet</p>;
  return (
    <ItemGroup>
      {items.map((item) => (
        <BackgroundWorkRow key={item.id} item={item} />
      ))}
    </ItemGroup>
  );
}

/** SH-13: the linked items. A link is information only (CM-07). */
function LinkedTab() {
  return (
    <ItemGroup>
      <Item size="xs">
        <ItemMedia variant="icon">
          <RiLinksLine />
        </ItemMedia>
        <ItemContent>
          <ItemTitle>#1535 Prototype: the app layout with chat as the home screen</ItemTitle>
          <ItemDescription>Issue</ItemDescription>
        </ItemContent>
      </Item>
      <Item size="xs">
        <ItemMedia variant="icon">
          <RiGitPullRequestLine />
        </ItemMedia>
        <ItemContent>
          <ItemTitle>#1724 prototype(desktop): the chat home layout</ItemTitle>
          <ItemDescription>Pull request</ItemDescription>
        </ItemContent>
      </Item>
    </ItemGroup>
  );
}

export const panelTabs: ReadonlyArray<{ readonly key: PanelTab; readonly label: string }> = [
  { key: "diff", label: "Diff" },
  { key: "files", label: "Files" },
  { key: "terminal", label: "Terminal" },
  { key: "subagents", label: "Subagents" },
  { key: "linked", label: "Linked" },
];

function AddTabMenu() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button size="icon-xs" variant="ghost" aria-label="Add panel surface" />}>
        <RiAddLine />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-44">
        <DropdownMenuGroup>
          <DropdownMenuItem>Thread</DropdownMenuItem>
          <DropdownMenuItem>Side chat</DropdownMenuItem>
          <DropdownMenuItem>Terminal</DropdownMenuItem>
          <DropdownMenuItem>File</DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function PanelTabContents() {
  return (
    <>
      <TabsContent value="diff" className="min-h-0 flex-1 overflow-auto">
        <DiffTab />
      </TabsContent>
      <TabsContent value="files" className="min-h-0 flex-1 overflow-auto">
        <FilesTab />
      </TabsContent>
      <TabsContent value="terminal" className="min-h-0 flex-1 overflow-auto">
        <TerminalTab />
      </TabsContent>
      <TabsContent value="subagents" className="min-h-0 flex-1 overflow-auto">
        <SubagentsTab />
      </TabsContent>
      <TabsContent value="linked" className="min-h-0 flex-1 overflow-auto">
        <LinkedTab />
      </TabsContent>
    </>
  );
}

/** The panel tabs as a provider, so that a variant can put the tab list where it wants. */
export function PanelTabs({ className, children }: { className?: string; children: ReactNode }) {
  const { state, actions } = usePrototype();
  return (
    <Tabs
      value={state.panelTab}
      onValueChange={actions.showPanelTab}
      className={cn("h-full gap-0", className)}
    >
      {children}
    </Tabs>
  );
}

/** The panel of t3code: a line of tabs at the top, and a menu that adds a tab. */
export function RightPanel() {
  return (
    <PanelTabs>
      <div className="flex h-13 shrink-0 items-center gap-1 border-b px-2">
        <TabsList variant="line">
          {panelTabs.map((tab) => (
            <TabsTrigger key={tab.key} value={tab.key}>
              {tab.label}
            </TabsTrigger>
          ))}
        </TabsList>
        <div className="ml-auto">
          <AddTabMenu />
        </div>
      </div>
      <PanelTabContents />
    </PanelTabs>
  );
}

// ---------------------------------------------------------------------------------------------
// The lists of the AFK system: what needs the person, the Runs, the Workflows
// ---------------------------------------------------------------------------------------------

function ListHeading({ label, count }: { label: string; count: number }) {
  return (
    <div className="flex items-center gap-1.5 px-3 pt-3 pb-1 text-xs font-medium text-muted-foreground">
      {label}
      <span className="tabular-nums opacity-60">{count}</span>
    </div>
  );
}

function RunRow({ thread }: { thread: Thread }) {
  const { state, actions } = usePrototype();
  if (!thread.run) return null;
  return (
    <Item
      size="xs"
      variant={state.threadId === thread.id ? "muted" : "default"}
      render={
        <button type="button" aria-label={thread.title} onClick={() => actions.openThread(thread.id)} />
      }
      className="text-start hover:bg-muted/50"
    >
      <ItemContent className="min-w-0">
        <ItemTitle className="w-full">
          <span className="truncate">{thread.title}</span>
        </ItemTitle>
        <ItemDescription className="line-clamp-1">
          {thread.run.workflow} · {thread.run.item} · {thread.project}
        </ItemDescription>
      </ItemContent>
      <ItemActions>
        <RunStateBadge state={thread.run.state} />
      </ItemActions>
    </Item>
  );
}

function RunGroup({ label, states }: { label: string; states: ReadonlyArray<RunState> }) {
  const rows = runThreads.filter((thread) => thread.run && states.includes(thread.run.state));
  if (rows.length === 0) return null;
  return (
    <>
      <ListHeading label={label} count={rows.length} />
      <ItemGroup className="px-1">
        {rows.map((thread) => (
          <RunRow key={thread.id} thread={thread} />
        ))}
      </ItemGroup>
    </>
  );
}

/** The Feed of today: the Runs that work now, the queue, and the Runs that ended. */
export function RunList() {
  return (
    <div className="flex flex-col pb-3">
      <RunGroup label="Running" states={["working"]} />
      <RunGroup label="Needs you" states={["waiting", "cancelled"]} />
      <RunGroup label="Queued" states={["queued"]} />
      <RunGroup label="Finished" states={["completed", "failed"]} />
    </div>
  );
}

function AttentionRow({ thread }: { thread: Thread }) {
  const { state, actions } = usePrototype();
  return (
    <Item
      size="xs"
      variant={state.threadId === thread.id ? "muted" : "default"}
      render={
        <button type="button" aria-label={thread.title} onClick={() => actions.openThread(thread.id)} />
      }
      className="text-start hover:bg-muted/50"
    >
      <ItemContent className="min-w-0">
        <ItemTitle className="w-full">
          <span className="truncate">{thread.title}</span>
        </ItemTitle>
        <ItemDescription className="line-clamp-1">{attentionReason(thread)}</ItemDescription>
      </ItemContent>
      <ItemActions>
        <Badge variant="outline">{thread.run ? `Run · ${thread.run.workflow}` : "Chat"}</Badge>
        <span className="text-xs text-muted-foreground tabular-nums">{thread.time}</span>
      </ItemActions>
    </Item>
  );
}

/** The Attention tab of today: each thread that waits for the person. A variant selects the rows. */
export function AttentionList({ rows }: { rows: ReadonlyArray<Thread> }) {
  return (
    <div className="flex flex-col pb-3">
      <ListHeading label="Needs you" count={rows.length} />
      <ItemGroup className="px-1">
        {rows.map((thread) => (
          <AttentionRow key={thread.id} thread={thread} />
        ))}
      </ItemGroup>
    </div>
  );
}

function WorkflowRow({ workflow }: { workflow: WorkflowDefinition }) {
  const { state, actions } = usePrototype();
  return (
    <Item
      size="xs"
      variant={state.workflowName === workflow.name ? "muted" : "default"}
      render={
        <button
          type="button"
          aria-label={workflow.name}
          onClick={() => actions.openWorkflow(workflow.name)}
        />
      }
      className="text-start hover:bg-muted/50"
    >
      <ItemContent>
        <ItemTitle>{workflow.name}</ItemTitle>
        <ItemDescription className="line-clamp-1">{workflow.trigger}</ItemDescription>
      </ItemContent>
    </Item>
  );
}

export function WorkflowList() {
  return (
    <div className="flex flex-col pb-3">
      <ListHeading label="Workflows" count={workflows.length} />
      <ItemGroup className="px-1">
        {workflows.map((workflow) => (
          <WorkflowRow key={workflow.name} workflow={workflow} />
        ))}
      </ItemGroup>
    </div>
  );
}

/** A placeholder for the Workflow editor. Its own prototype is the ticket #1536. */
export function WorkflowDetail() {
  const { meta } = usePrototype();
  const { workflow } = meta;
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 p-8">
      <div className="flex items-center gap-3">
        <h1 className="text-lg font-semibold">{workflow.name}</h1>
        <span className="text-xs text-muted-foreground">Last run {workflow.lastRun}</span>
        <Button size="sm" variant="outline" className="ml-auto">
          Edit in chat
        </Button>
      </div>
      <Item variant="outline">
        <ItemMedia variant="icon">
          <RiFlashlightLine />
        </ItemMedia>
        <ItemContent>
          <ItemTitle>Trigger</ItemTitle>
          <ItemDescription>{workflow.trigger}</ItemDescription>
        </ItemContent>
      </Item>
      <Item variant="outline">
        <ItemContent>
          <ItemTitle>Instructions</ItemTitle>
          <ItemDescription>The editor comes in a later prototype.</ItemDescription>
        </ItemContent>
      </Item>
      <Item variant="outline">
        <ItemContent>
          <ItemTitle>Tools</ItemTitle>
          <div className="flex flex-wrap gap-1.5 pt-1">
            {workflow.tools.map((tool) => (
              <Badge key={tool} variant="outline" className="font-mono">
                {tool}
              </Badge>
            ))}
          </div>
        </ItemContent>
      </Item>
    </div>
  );
}
