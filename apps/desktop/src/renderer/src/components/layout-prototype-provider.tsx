// PROTOTYPE — throwaway. The provider of the chat home layout prototype (wayfinder ticket #1535).
// It is the only file that knows that the state is in atoms. Delete it with the other
// layout-prototype files.

import { useAtom } from "@effect/atom-react";
import type { ReactNode } from "react";

import { layoutPrototypeAtoms } from "../store/layout-prototype";
import { useDaemonThreads } from "../store/layout-prototype-thread-stream";
import { PrototypeContext, type PrototypeContextValue } from "./layout-prototype-context";
import { conversationOf, threadById, workflows } from "./layout-prototype-data";
import { withListMotion } from "./layout-prototype-motion";
import {
  applyThreadAction,
  closesThread,
  type ThreadAction,
  undoSummary,
} from "./layout-prototype-thread-actions";
import { withDaemonThreads } from "./layout-prototype-thread-list";

const toggled = (list: ReadonlyArray<string>, item: string) =>
  list.includes(item) ? list.filter((candidate) => candidate !== item) : [...list, item];

export function LayoutPrototypeProvider({ children }: { children: ReactNode }) {
  const [home, setHome] = useAtom(layoutPrototypeAtoms.home);
  const [draftProject, setDraftProject] = useAtom(layoutPrototypeAtoms.draftProject);
  const [threadId, setThreadId] = useAtom(layoutPrototypeAtoms.threadId);
  const [surface, setSurface] = useAtom(layoutPrototypeAtoms.surface);
  const [panelOpen, setPanelOpen] = useAtom(layoutPrototypeAtoms.panelOpen);
  const [panelTab, setPanelTab] = useAtom(layoutPrototypeAtoms.panelTab);
  const [detailsOpen, setDetailsOpen] = useAtom(layoutPrototypeAtoms.detailsOpen);
  const [workflowName, setWorkflowName] = useAtom(layoutPrototypeAtoms.workflowName);
  const [threads, setThreads] = useAtom(layoutPrototypeAtoms.threads);
  const [projectScope, setProjectScope] = useAtom(layoutPrototypeAtoms.projectScope);
  const [pinnedProjects, setPinnedProjects] = useAtom(layoutPrototypeAtoms.pinnedProjects);
  const [groupBy, setGroupBy] = useAtom(layoutPrototypeAtoms.groupBy);
  const [twoLineRows, setTwoLineRows] = useAtom(layoutPrototypeAtoms.twoLineRows);
  const [undo, setUndo] = useAtom(layoutPrototypeAtoms.undo);
  const allThreads = withDaemonThreads(threads, useDaemonThreads());
  const thread = allThreads.find((candidate) => candidate.id === threadId) ?? threadById(threadId);
  const undoId = undo?.id ?? 0;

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
      workflowName,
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
        setSurface("chat");
      },
      chooseDraftProject: setDraftProject,
      openThread: (id) => {
        setHome(false);
        setThreadId(id);
        setSurface((current) => (current === "workflows" ? "chat" : current));
      },
      showSurface: setSurface,
      togglePanel: () => setPanelOpen((open) => !open),
      showPanelTab: (tab) => {
        setPanelTab(tab);
        setPanelOpen(true);
      },
      toggleDetails: () => setDetailsOpen((open) => !open),
      openWorkflow: setWorkflowName,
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
      threads: allThreads,
      thread,
      conversation: conversationOf(thread),
      workflow: workflows.find((workflow) => workflow.name === workflowName) ?? workflows[0],
    },
  };

  return <PrototypeContext value={value}>{children}</PrototypeContext>;
}
