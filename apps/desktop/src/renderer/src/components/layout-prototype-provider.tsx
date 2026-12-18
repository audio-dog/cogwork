// PROTOTYPE — throwaway. The provider of the chat home layout prototype (wayfinder ticket #1535).
// It is the only file that knows that the state is in atoms, and that the surface is in the search
// params of the route. Delete it with the other layout-prototype files.

import { useAtom, useAtomInitialValues } from "@effect/atom-react";
import { useNavigate, useSearch } from "@tanstack/react-router";
import type { ReactNode } from "react";

import {
  firstThreadId,
  layoutPrototypeAtoms,
  type Surface,
  surfaceOf,
  threadsAtStart,
} from "../store/layout-prototype";
import { needsYouVariantOf } from "../store/layout-prototype-needs-you";
import { toolCallVisibilityAtom, toolCallVisibilityOf } from "../store/layout-prototype-work-log";
import { PrototypeContext, type PrototypeContextValue } from "./layout-prototype-context";
import { conversationOf, type Thread, threadById } from "./layout-prototype-data";
import { withListMotion } from "./layout-prototype-motion";
import { isNeedsYouThread } from "./layout-prototype-needs-you-data";
import {
  applyThreadAction,
  closesThread,
  type ThreadAction,
  undoSummary,
} from "./layout-prototype-thread-actions";

const toggled = (list: ReadonlyArray<string>, item: string) =>
  list.includes(item) ? list.filter((candidate) => candidate !== item) : [...list, item];

export function LayoutPrototypeProvider({ children }: { children: ReactNode }) {
  const search = useSearch({ from: "/layout-prototype" });
  const showsNeedsYouThreads = needsYouVariantOf(search) !== "off";
  const shown = (list: ReadonlyArray<Thread>) =>
    showsNeedsYouThreads ? list : list.filter((candidate) => !isNeedsYouThread(candidate));
  const threadAtStart = shown(threadsAtStart).find((candidate) => candidate.id === search.thread);
  useAtomInitialValues([
    [layoutPrototypeAtoms.home, threadAtStart === undefined],
    [layoutPrototypeAtoms.threadId, threadAtStart?.id ?? firstThreadId],
    [toolCallVisibilityAtom, toolCallVisibilityOf(search.toolCalls)],
  ]);
  const [home, setHome] = useAtom(layoutPrototypeAtoms.home);
  const [draftProject, setDraftProject] = useAtom(layoutPrototypeAtoms.draftProject);
  const [threadId, setThreadId] = useAtom(layoutPrototypeAtoms.threadId);
  const [panelOpen, setPanelOpen] = useAtom(layoutPrototypeAtoms.panelOpen);
  const [panelTab, setPanelTab] = useAtom(layoutPrototypeAtoms.panelTab);
  const [detailsOpen, setDetailsOpen] = useAtom(layoutPrototypeAtoms.detailsOpen);
  const [threads, setThreads] = useAtom(layoutPrototypeAtoms.threads);
  const [projectScope, setProjectScope] = useAtom(layoutPrototypeAtoms.projectScope);
  const [pinnedProjects, setPinnedProjects] = useAtom(layoutPrototypeAtoms.pinnedProjects);
  const [groupBy, setGroupBy] = useAtom(layoutPrototypeAtoms.groupBy);
  const [twoLineRows, setTwoLineRows] = useAtom(layoutPrototypeAtoms.twoLineRows);
  const [undo, setUndo] = useAtom(layoutPrototypeAtoms.undo);
  const thread = threads.find((candidate) => candidate.id === threadId) ?? threadById(threadId);
  const undoId = undo?.id ?? 0;
  const surface = surfaceOf(search.surface);
  const leavesForChat = surface === "workflows" || surface === "needs-you";
  const navigate = useNavigate({ from: "/layout-prototype" });

  // The chat surface has no search param, so the prototype opens on it with a plain URL.
  const showSurface = (next: Surface) =>
    navigate({
      search: (current) => ({ ...current, surface: next === "chat" ? undefined : next }),
      replace: true,
    });

  const actOnThread = (id: string, action: ThreadAction) => {
    const summary = undoSummary[action.kind];
    withListMotion(() => {
      setThreads(applyThreadAction(threads, id, action));
      setUndo(summary ? { id: undoId + 1, summary, threads } : null);
      if (closesThread(action) && id === threadId) setHome(true);
    });
  };

  const value: PrototypeContextValue = {
    state: {
      home,
      draftProject,
      threadId,
      surface,
      panelOpen,
      panelTab,
      detailsOpen,
      projectScope,
      pinnedProjects,
      groupBy,
      twoLineRows,
      undoSummary: undo?.summary ?? null,
      undoId,
    },
    actions: {
      startNewThread: () => {
        setHome(true);
        return showSurface("chat");
      },
      chooseDraftProject: setDraftProject,
      openThread: (id) => {
        setHome(false);
        setThreadId(id);
        if (leavesForChat) return showSurface("chat");
      },
      showSurface,
      togglePanel: () => setPanelOpen((open) => !open),
      showPanelTab: (tab) => {
        setPanelTab(tab);
        setPanelOpen(true);
      },
      toggleDetails: () => setDetailsOpen((open) => !open),
      actOnThread,
      undo: () =>
        withListMotion(() => {
          setThreads(undo?.threads ?? threads);
          setUndo(null);
        }),
      dismissUndo: () => setUndo(null),
      setProjectScope: (projects) => withListMotion(() => setProjectScope(projects)),
      toggleProjectScope: (project) => withListMotion(() => setProjectScope(toggled(projectScope, project))),
      toggleProjectPin: (project) => setPinnedProjects(toggled(pinnedProjects, project)),
      // A different view is a different arrangement, not a move in one list, so it has no motion.
      // t3code does the same for a change of the list layout.
      setGroupBy,
      toggleTwoLineRows: () => setTwoLineRows(!twoLineRows),
    },
    meta: {
      threads: shown(threads),
      thread,
      conversation: conversationOf(thread),
    },
  };

  return <PrototypeContext value={value}>{children}</PrototypeContext>;
}
