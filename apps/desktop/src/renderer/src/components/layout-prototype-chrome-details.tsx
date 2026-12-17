// PROTOTYPE — throwaway. The thread details card of the chat home layout prototype (wayfinder ticket
// #1535), after `ThreadDetailsCard.tsx`, `ThreadDetailsPanel.tsx`, `ThreadDetailsSection.tsx`,
// `ThreadDetailsBlocks.tsx`, `threadDetailsItems.ts`, `ThreadDetailsItemsMenu.tsx`,
// `threadDetailsPanelStyles.ts`, `ThreadDetailsTasks.tsx`, `ThreadDetailsUsage.tsx`,
// `ThreadRelationshipsControl.tsx` and `ThreadRelationshipIcon.tsx` of t3code. The card keeps one
// density, and its blocks do not move.
// Delete this file with the other layout-prototype files.

import {
  ContextMenu,
  ContextMenuCheckboxItem,
  ContextMenuContent,
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@cogwork/ui/components/context-menu";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@cogwork/ui/components/dropdown-menu";
import { cn } from "@cogwork/ui/lib/utils";
import { RiEqualizerLine } from "@remixicon/react";

import { useDetailsItems } from "../store/layout-prototype-chrome";
import { useChatSession } from "./layout-prototype-chat-context";
import { useRelations, LineageSection, SideChatsSection } from "./layout-prototype-chrome-details-lineage";
import { DetailsBlock, iconClass, rowControl } from "./layout-prototype-chrome-details-section";
import { ContextBlock, TasksSection, UsageBlock } from "./layout-prototype-chrome-details-tasks-usage";
import {
  BranchRow,
  ChangesRow,
  EnvironmentRow,
  OpenInRow,
  PullRequestRow,
} from "./layout-prototype-chrome-details-workspace";
import { usePrototype } from "./layout-prototype-context";
import { agentTasks } from "./layout-prototype-pending";
import { ThreadWorkflowsSection, useThreadWorkflows } from "./workflow-editor-prototype-chat-details";

// ---------------------------------------------------------------------------------------------
// The items of "Choose what to show" (`threadDetailsItems.ts`)
// ---------------------------------------------------------------------------------------------

const detailsItems = [
  { id: "environment", label: "Environment and worktree", defaultVisible: true },
  { id: "openIn", label: "Open in editor", defaultVisible: true },
  { id: "branch", label: "Branch and pull request", defaultVisible: true },
  { id: "changes", label: "Changes", defaultVisible: true },
  { id: "lineage", label: "Lineage", defaultVisible: true },
  { id: "sideChats", label: "Side chats", defaultVisible: true },
  { id: "workflows", label: "Workflows", defaultVisible: true },
  { id: "tasks", label: "Agent tasks", defaultVisible: false },
  { id: "usage", label: "Usage limits", defaultVisible: false },
  { id: "context", label: "Context window", defaultVisible: false },
] as const;

type DetailsItem = (typeof detailsItems)[number];
type DetailsItemId = DetailsItem["id"];

/** Only a choice that differs from the default is kept, as `setThreadDetailsItem` of t3code. */
function useDetailsVisibility() {
  const [choices, setChoices] = useDetailsItems();
  const defaultOf = (id: DetailsItemId) =>
    detailsItems.find((item) => item.id === id)?.defaultVisible ?? true;
  return {
    isVisible: (id: DetailsItemId) => choices[id] ?? defaultOf(id),
    isDefault: Object.keys(choices).length === 0,
    setVisible: (item: DetailsItem, visible: boolean) =>
      setChoices(
        visible === item.defaultVisible
          ? Object.fromEntries(Object.entries(choices).filter(([id]) => id !== item.id))
          : { ...choices, [item.id]: visible },
      ),
    reset: () => setChoices({}),
  };
}

function ContextMenuItems() {
  const { isVisible, isDefault, setVisible, reset } = useDetailsVisibility();
  return (
    <>
      <ContextMenuGroup>
        <ContextMenuLabel>Show in thread details</ContextMenuLabel>
        {detailsItems.map((item) => (
          <ContextMenuCheckboxItem
            key={item.id}
            checked={isVisible(item.id)}
            onCheckedChange={(checked) => setVisible(item, checked)}
          >
            {item.label}
          </ContextMenuCheckboxItem>
        ))}
      </ContextMenuGroup>
      <ContextMenuSeparator />
      <ContextMenuGroup>
        <ContextMenuItem disabled={isDefault} onClick={reset}>
          Reset to default
        </ContextMenuItem>
      </ContextMenuGroup>
    </>
  );
}

function DropdownMenuItems() {
  const { isVisible, isDefault, setVisible, reset } = useDetailsVisibility();
  return (
    <>
      <DropdownMenuGroup>
        <DropdownMenuLabel>Show in thread details</DropdownMenuLabel>
        {detailsItems.map((item) => (
          <DropdownMenuCheckboxItem
            key={item.id}
            checked={isVisible(item.id)}
            onCheckedChange={(checked) => setVisible(item, checked)}
          >
            {item.label}
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuGroup>
      <DropdownMenuSeparator />
      <DropdownMenuGroup>
        <DropdownMenuItem disabled={isDefault} onClick={reset}>
          Reset to default
        </DropdownMenuItem>
      </DropdownMenuGroup>
    </>
  );
}

// ---------------------------------------------------------------------------------------------
// The card
// ---------------------------------------------------------------------------------------------

/** Shown only when no section has content, so that an empty card can be filled again. */
function ChooseWhatToShow() {
  return (
    <div className="p-2">
      <DropdownMenu>
        <DropdownMenuTrigger className={rowControl}>
          <RiEqualizerLine aria-hidden className={iconClass} />
          <span className="ml-0.5">Choose what to show</span>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-auto min-w-56">
          <DropdownMenuItems />
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

/** A divider follows only a section that shows: the first section has none. */
const divider = (index: number) => cn(index > 0 && "border-t border-border/65");

function DetailsSections() {
  const { state, meta } = useChatSession();
  const { meta: app } = usePrototype();
  const { isVisible } = useDetailsVisibility();
  const { thread } = app;
  const { details } = meta;
  const relations = useRelations();
  const tasks = agentTasks(state.messages);
  const threadWorkflows = useThreadWorkflows(thread.id);
  const lineageShows =
    isVisible("lineage") &&
    relations.related.length + relations.active.length + relations.previous.length > 0;

  const sections = [
    (isVisible("environment") || isVisible("openIn")) && {
      id: "workspace",
      render: (className: string) => (
        <DetailsBlock label="Workspace" className={className}>
          {isVisible("environment") && <EnvironmentRow thread={thread} />}
          {isVisible("openIn") && <OpenInRow />}
        </DetailsBlock>
      ),
    },
    (isVisible("branch") || isVisible("changes")) && {
      id: "version-control",
      render: (className: string) => (
        <DetailsBlock label="Version Control" className={className}>
          {isVisible("branch") && <BranchRow branch={thread.worktree ?? "main"} />}
          {isVisible("branch") && details.pullRequest && <PullRequestRow pullRequest={details.pullRequest} />}
          {isVisible("changes") && <ChangesRow changes={details.changes} />}
        </DetailsBlock>
      ),
    },
    lineageShows && {
      id: "lineage",
      render: (className: string) => <LineageSection relations={relations} className={className} />,
    },
    isVisible("sideChats") &&
      relations.sideChats.length > 0 && {
        id: "side-chats",
        render: (className: string) => (
          <SideChatsSection sideChats={relations.sideChats} className={className} />
        ),
      },
    isVisible("workflows") &&
      threadWorkflows.length > 0 && {
        id: "workflows",
        render: (className: string) => (
          <ThreadWorkflowsSection workflows={threadWorkflows} className={className} />
        ),
      },
    isVisible("tasks") &&
      tasks.length > 0 && {
        id: "tasks",
        render: (className: string) => <TasksSection tasks={tasks} className={className} />,
      },
    isVisible("usage") &&
      details.usageLimits.length > 0 && {
        id: "usage",
        render: (className: string) => <UsageBlock limits={details.usageLimits} className={className} />,
      },
    isVisible("context") && {
      id: "context",
      render: (className: string) => <ContextBlock usage={details.contextWindow} className={className} />,
    },
  ].filter((section) => section !== false);

  if (sections.length === 0) return <ChooseWhatToShow />;
  return sections.map((section, index) => <div key={section.id}>{section.render(divider(index))}</div>);
}

/**
 * G2: the glass card at the right of the timeline. t3code moves it into a popover when the window
 * is too narrow; here it hides. With find open, it moves down below the find bar.
 */
export function ThreadDetailsPanel() {
  const { state } = useChatSession();
  return (
    <aside
      aria-label="Thread details"
      className={cn(
        "absolute right-3 z-20 hidden w-70 flex-col transition-[top] duration-150 ease-out motion-reduce:transition-none @min-[66rem]:flex",
        state.findOpen ? "top-[3.75rem] max-h-[calc(100%-4.5rem)]" : "top-3 max-h-[calc(100%-1.5rem)]",
      )}
    >
      <ContextMenu>
        <ContextMenuTrigger className="isolate flex min-h-0 flex-col overflow-hidden rounded-2xl bg-popover/90 text-popover-foreground shadow-lg ring-1 ring-foreground/10 backdrop-blur-xl select-auto">
          <div className="min-h-0 overflow-y-auto">
            <DetailsSections />
          </div>
        </ContextMenuTrigger>
        <ContextMenuContent className="min-w-56">
          <ContextMenuItems />
        </ContextMenuContent>
      </ContextMenu>
    </aside>
  );
}
