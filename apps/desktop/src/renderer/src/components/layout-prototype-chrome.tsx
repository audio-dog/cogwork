// PROTOTYPE — throwaway. The chrome around the open thread of the chat home layout prototype
// (wayfinder ticket #1535): the title in the header, the thread details card, find in thread, and the
// minimap. After `ChatHeader.tsx` and `threadActionMenu.logic.ts` of t3code; the card, find and the
// minimap are in the `layout-prototype-chrome-*` files.
// Delete this file with the other layout-prototype files.

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@cogwork/ui/components/dropdown-menu";
import { useKeyboardEvent, useTimeoutEffect } from "@react-hookz/web";
import {
  RiArchiveLine,
  RiArrowDownSLine,
  RiChat3Line,
  RiChatNewLine,
  RiCheckboxCircleLine,
  RiDeleteBinLine,
  RiFileCopyLine,
  RiFileSearchLine,
  RiFolder3Line,
  RiFolderAddLine,
  RiFolderLine,
  RiGitBranchLine,
  RiHashtag,
  RiMailUnreadLine,
  RiPencilLine,
  RiPushpinLine,
  RiRefreshLine,
  RiSettings3Line,
  RiTimeLine,
  RiUnpinLine,
} from "@remixicon/react";
import { type KeyboardEvent as ReactKeyboardEvent, type MouseEvent as ReactMouseEvent, useRef } from "react";

import { useTitleMenuOpen, useTitleWarning } from "../store/layout-prototype-chrome";
import { useChatSession } from "./layout-prototype-chat-context";
import { ThreadDetailsPanel } from "./layout-prototype-chrome-details";
import { focusFindField, ThreadFindBar } from "./layout-prototype-chrome-find";
import { Minimap } from "./layout-prototype-chrome-minimap";
import { usePrototype } from "./layout-prototype-context";
import type { Thread } from "./layout-prototype-data";
import { isWorking } from "./layout-prototype-sidebar-views";
import { snoozePresets } from "./layout-prototype-thread-actions";
import { type TimelineRow, turnStarts } from "./layout-prototype-timeline-rows";

// ---------------------------------------------------------------------------------------------
// G1: the title and its thread action menu
// ---------------------------------------------------------------------------------------------

function PinItem({ thread }: { thread: Thread }) {
  const { actions } = usePrototype();
  if (thread.shelf === "pinned") {
    return (
      <DropdownMenuItem onClick={() => actions.actOnThread(thread.id, { kind: "unpin" })}>
        <RiUnpinLine />
        Unpin thread
      </DropdownMenuItem>
    );
  }
  return (
    <DropdownMenuItem onClick={() => actions.actOnThread(thread.id, { kind: "pin" })}>
      <RiPushpinLine />
      Pin thread
    </DropdownMenuItem>
  );
}

function SettleItem({ thread }: { thread: Thread }) {
  const { actions } = usePrototype();
  if (thread.shelf === "settled") {
    return (
      <DropdownMenuItem onClick={() => actions.actOnThread(thread.id, { kind: "unsettle" })}>
        <RiCheckboxCircleLine />
        Un-settle thread
      </DropdownMenuItem>
    );
  }
  return (
    <DropdownMenuItem onClick={() => actions.actOnThread(thread.id, { kind: "settle" })}>
      <RiCheckboxCircleLine />
      Settle thread
    </DropdownMenuItem>
  );
}

function SnoozeItem({ thread }: { thread: Thread }) {
  const { actions } = usePrototype();
  if (thread.shelf === "snoozed") {
    return (
      <DropdownMenuItem onClick={() => actions.actOnThread(thread.id, { kind: "wake" })}>
        <RiTimeLine />
        Wake thread
      </DropdownMenuItem>
    );
  }
  return (
    <DropdownMenuSub>
      <DropdownMenuSubTrigger>
        <RiTimeLine />
        Snooze
      </DropdownMenuSubTrigger>
      <DropdownMenuSubContent className="min-w-52">
        <DropdownMenuGroup>
          {snoozePresets.map((preset) => (
            <DropdownMenuItem
              key={preset.label}
              onClick={() => actions.actOnThread(thread.id, { kind: "snooze", wakesIn: preset.wakesIn })}
            >
              {preset.label}
              <DropdownMenuShortcut className="tracking-normal">{preset.when}</DropdownMenuShortcut>
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem>Custom…</DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuSubContent>
    </DropdownMenuSub>
  );
}

function ProjectScopeItem({ project }: { project: string }) {
  const { state, actions } = usePrototype();
  if (state.projectScope.includes(project)) {
    return (
      <DropdownMenuItem onClick={() => actions.setProjectScope([])}>
        <RiFolder3Line />
        Show all projects
      </DropdownMenuItem>
    );
  }
  return (
    <DropdownMenuItem onClick={() => actions.setProjectScope([project])}>
      <RiFolder3Line />
      Filter by {project}
    </DropdownMenuItem>
  );
}

function CopyItem({ thread }: { thread: Thread }) {
  return (
    <DropdownMenuSub>
      <DropdownMenuSubTrigger>
        <RiFileCopyLine />
        Copy
      </DropdownMenuSubTrigger>
      <DropdownMenuSubContent>
        <DropdownMenuGroup>
          <DropdownMenuItem>
            <RiFolderLine />
            Path
          </DropdownMenuItem>
          {thread.worktree && (
            <DropdownMenuItem>
              <RiGitBranchLine />
              Branch
            </DropdownMenuItem>
          )}
          <DropdownMenuItem>
            <RiChat3Line />
            Thread
          </DropdownMenuItem>
          <DropdownMenuItem>
            <RiHashtag />
            Thread ID
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuSubContent>
    </DropdownMenuSub>
  );
}

/**
 * The thread action menu of t3code, with the items of the sidebar menu and "Find in thread" first.
 * The items that change the list work; the others do nothing.
 */
function ThreadActionsMenu({
  onFind,
  onRename,
  returnsFocus,
}: {
  onFind: () => void;
  onRename: () => void;
  returnsFocus: () => boolean;
}) {
  const { meta, actions } = usePrototype();
  const { thread } = meta;
  const working = isWorking(thread);
  return (
    <DropdownMenuContent align="start" className="w-auto min-w-56" finalFocus={returnsFocus}>
      <DropdownMenuGroup>
        <DropdownMenuItem onClick={onFind}>
          <RiFileSearchLine />
          Find in thread
        </DropdownMenuItem>
        {thread.worktree && (
          <DropdownMenuItem onClick={actions.startNewThread}>
            <RiChatNewLine />
            New thread on {thread.worktree}
          </DropdownMenuItem>
        )}
        <PinItem thread={thread} />
        <SettleItem thread={thread} />
        <SnoozeItem thread={thread} />
      </DropdownMenuGroup>
      <DropdownMenuSeparator />
      <DropdownMenuGroup>
        <DropdownMenuItem onClick={onRename}>
          <RiPencilLine />
          Rename thread
        </DropdownMenuItem>
        <DropdownMenuItem>
          <RiRefreshLine />
          Regenerate title
        </DropdownMenuItem>
        {!working && !thread.unread && (
          <DropdownMenuItem onClick={() => actions.actOnThread(thread.id, { kind: "markUnread" })}>
            <RiMailUnreadLine />
            Mark unread
          </DropdownMenuItem>
        )}
        {thread.project && <ProjectScopeItem project={thread.project} />}
        {!thread.project && (
          <DropdownMenuItem disabled={working}>
            <RiFolderAddLine />
            Turn into project
          </DropdownMenuItem>
        )}
      </DropdownMenuGroup>
      <DropdownMenuSeparator />
      <DropdownMenuGroup>
        <CopyItem thread={thread} />
        {thread.project && (
          <DropdownMenuItem>
            <RiSettings3Line />
            Project settings
          </DropdownMenuItem>
        )}
      </DropdownMenuGroup>
      <DropdownMenuSeparator />
      <DropdownMenuGroup>
        <DropdownMenuItem
          disabled={working}
          onClick={() => actions.actOnThread(thread.id, { kind: "archive" })}
        >
          <RiArchiveLine />
          Archive thread
        </DropdownMenuItem>
        <DropdownMenuItem
          variant="destructive"
          onClick={() => actions.actOnThread(thread.id, { kind: "delete" })}
        >
          <RiDeleteBinLine />
          Delete
        </DropdownMenuItem>
      </DropdownMenuGroup>
    </DropdownMenuContent>
  );
}

const focusAndSelect = (node: HTMLInputElement | null) => {
  node?.focus();
  node?.select();
};

/** The press of a double-click: the menu keeps the state that the first press gave it. */
const isTrailingPress = (event: Event | undefined) => event instanceof MouseEvent && event.detail > 1;

/** t3code shows a toast; the prototype has no toast primitive, so the line shows beside the title. */
function EmptyTitleWarning() {
  const [warning, setWarning] = useTitleWarning();
  useTimeoutEffect(() => setWarning(false), warning ? 4000 : undefined);
  if (!warning) return null;
  return (
    <output className="text-warning-foreground shrink-0 text-xs font-normal">
      Thread title cannot be empty
    </output>
  );
}

/**
 * G1: the title of the thread, the last part of the breadcrumb. A click opens the thread action
 * menu; a double-click renames the thread in place.
 */
export function ThreadTitle() {
  const { state, actions } = useChatSession();
  const [menuOpen, setMenuOpen] = useTitleMenuOpen();
  const [, setWarning] = useTitleWarning();
  const committed = useRef(false);
  const focusLeavesMenu = useRef(false);
  const titleButton = useRef<HTMLButtonElement>(null);

  const startRename = () => {
    committed.current = false;
    focusLeavesMenu.current = true;
    setMenuOpen(false);
    actions.startRename();
  };
  const openFind = () => {
    focusLeavesMenu.current = true;
    actions.openFind();
    focusFindField();
  };
  const closeRename = (title: string | null) => {
    actions.finishRename(title);
    requestAnimationFrame(() => titleButton.current?.focus({ preventScroll: true }));
  };
  const commit = (title: string) => {
    if (title.trim() !== "") {
      closeRename(title);
      return;
    }
    closeRename(null);
    setWarning(true);
  };
  const onRenameKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Enter") {
      event.preventDefault();
      committed.current = true;
      commit(event.currentTarget.value);
    } else if (event.key === "Escape") {
      event.preventDefault();
      committed.current = true;
      closeRename(null);
    }
  };
  const onTitleDoubleClick = (event: ReactMouseEvent) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    startRename();
  };

  if (state.renaming) {
    return (
      <input
        ref={focusAndSelect}
        dir="auto"
        aria-label="Thread title"
        className="min-w-0 flex-1 rounded-sm bg-transparent text-sm font-medium text-foreground ring-1 ring-ring/50 outline-none [-webkit-app-region:no-drag] ring-inset focus:ring-ring"
        defaultValue={state.title}
        onBlur={(event) => {
          if (committed.current) return;
          commit(event.currentTarget.value);
        }}
        onKeyDown={onRenameKeyDown}
      />
    );
  }

  return (
    <span className="flex min-w-0 items-center gap-3">
      <DropdownMenu
        modal={false}
        open={menuOpen}
        onOpenChange={(open, details) => {
          if (isTrailingPress(details.event)) return;
          if (open) focusLeavesMenu.current = false;
          setMenuOpen(open);
        }}
      >
        <DropdownMenuTrigger
          ref={titleButton}
          aria-label={`Thread actions for ${state.title}`}
          onDoubleClick={onTitleDoubleClick}
          className="group/thread-title inline-flex max-w-full min-w-0 cursor-pointer items-center gap-1 rounded-sm text-left outline-hidden [-webkit-app-region:no-drag] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
        >
          <h2 dir="auto" className="min-w-0 truncate text-sm font-medium text-foreground">
            {state.title}
          </h2>
          <RiArrowDownSLine
            aria-hidden
            className="size-3.5 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover/thread-title:opacity-100 group-focus-visible/thread-title:opacity-100"
          />
        </DropdownMenuTrigger>
        <ThreadActionsMenu
          onFind={openFind}
          onRename={startRename}
          returnsFocus={() => !focusLeavesMenu.current}
        />
      </DropdownMenu>
      <EmptyTitleWarning />
    </span>
  );
}

// ---------------------------------------------------------------------------------------------
// G2, G3, C13, A17: the overlays of the timeline
// ---------------------------------------------------------------------------------------------

/** G2, G3 */
export function ThreadDetailsCard() {
  const { state } = usePrototype();
  if (!state.detailsOpen) return null;
  return <ThreadDetailsPanel />;
}

const isFindShortcut = (event: KeyboardEvent) =>
  (event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === "f";

/** C13: ⌘F opens find in thread; with find open, it puts the focus back in the field. */
export function FindBar() {
  const { state, actions } = useChatSession();
  useKeyboardEvent(isFindShortcut, (event) => {
    event.preventDefault();
    actions.openFind();
    focusFindField();
  });
  if (!state.findOpen) return null;
  return <ThreadFindBar />;
}

/** A17: the minimap shows from two turns. */
export function TimelineMinimap({ rows }: { rows: ReadonlyArray<TimelineRow> }) {
  if (turnStarts(rows).length < 2) return null;
  return <Minimap rows={rows} />;
}
