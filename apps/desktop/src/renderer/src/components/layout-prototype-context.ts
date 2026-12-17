// PROTOTYPE — throwaway. The context of the chat home layout prototype (wayfinder ticket #1535).
// Delete this file with the other layout-prototype files.

import { createContext, use } from "react";

import type { PanelTab, Surface } from "../store/layout-prototype";
import type { Conversation, Thread, WorkflowDefinition } from "./layout-prototype-data";
import type { GroupBy } from "./layout-prototype-sidebar-views";
import type { ThreadAction } from "./layout-prototype-thread-actions";

export interface PrototypeContextValue {
  readonly state: {
    readonly home: boolean;
    readonly draftProject: string;
    readonly threadId: string;
    readonly surface: Surface;
    readonly panelOpen: boolean;
    readonly panelTab: PanelTab;
    readonly detailsOpen: boolean;
    readonly workflowName: string;
    readonly projectScope: ReadonlyArray<string>;
    readonly pinnedProjects: ReadonlyArray<string>;
    readonly groupBy: GroupBy;
    readonly twoLineRows: boolean;
    /** The text of the undo notice, or `null` when no action waits for an undo. */
    readonly undoSummary: string | null;
    readonly undoId: number;
  };
  readonly actions: {
    readonly startNewThread: () => void;
    readonly chooseDraftProject: (project: string) => void;
    readonly openThread: (id: string) => void;
    readonly showSurface: (surface: Surface) => void;
    readonly togglePanel: () => void;
    readonly showPanelTab: (tab: PanelTab) => void;
    readonly toggleDetails: () => void;
    readonly openWorkflow: (name: string) => void;
    readonly actOnThread: (id: string, action: ThreadAction) => void;
    readonly undo: () => void;
    readonly dismissUndo: () => void;
    readonly setProjectScope: (projects: ReadonlyArray<string>) => void;
    readonly toggleProjectScope: (project: string) => void;
    readonly toggleProjectPin: (project: string) => void;
    readonly setGroupBy: (groupBy: GroupBy) => void;
    readonly toggleTwoLineRows: () => void;
  };
  readonly meta: {
    readonly threads: ReadonlyArray<Thread>;
    readonly thread: Thread;
    readonly conversation: Conversation;
    readonly workflow: WorkflowDefinition;
  };
}

export const PrototypeContext = createContext<PrototypeContextValue | null>(null);

export function usePrototype() {
  const value = use(PrototypeContext);
  if (!value) throw new Error("usePrototype needs a LayoutPrototypeProvider");
  return value;
}
