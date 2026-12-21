// PROTOTYPE — throwaway. The in-memory state of the chat home layout prototype (wayfinder ticket
// #1535). No atom is kept alive, so the state starts again when a person leaves the prototype.
// Delete this file with the other layout-prototype files.

import * as Atom from "effect/reactivity/Atom";

import { type Thread, threads } from "../components/layout-prototype-data";
import { needsYouThreads } from "../components/layout-prototype-needs-you-data";
import type { GroupBy } from "../components/layout-prototype-sidebar-views";

export type Surface = "chat" | "workflows" | "runs" | "needs-you";

const surfaces: ReadonlyArray<Surface> = ["chat", "workflows", "runs", "needs-you"];

/** The surface that the search param of the route names. A value that is not a surface is the chat. */
export const surfaceOf = (value: string | undefined): Surface =>
  surfaces.find((surface) => surface === value) ?? "chat";
export type PanelTab = "diff" | "files" | "terminal" | "subagents" | "linked";

export const noProject = "none";

/** TH-11: the last sidebar action that a person can undo, with the threads as they were before it. */
export interface UndoRecord {
  readonly id: number;
  readonly summary: string;
  readonly threads: ReadonlyArray<Thread>;
}

export const firstThreadId = "t-layout";

// The list holds the threads of the prototype of "Needs you" also. The provider shows them only
// while a variant of that prototype is on.
export const threadsAtStart: ReadonlyArray<Thread> = [...threads, ...needsYouThreads];

export const layoutPrototypeAtoms = {
  /** The home screen: no thread is open, and the composer starts a new thread. */
  home: Atom.make(true),
  draftProject: Atom.make("cogwork"),
  threadId: Atom.make(firstThreadId),
  panelOpen: Atom.make(false),
  panelTab: Atom.make<PanelTab>("diff"),
  detailsOpen: Atom.make(false),
  threads: Atom.make<ReadonlyArray<Thread>>(threadsAtStart),
  /** TH-39: the Projects whose threads the sidebar shows. Empty is all Projects. */
  projectScope: Atom.make<ReadonlyArray<string>>([]),
  pinnedProjects: Atom.make<ReadonlyArray<string>>([]),
  groupBy: Atom.make<GroupBy>("status"),
  twoLineRows: Atom.make(false),
  undo: Atom.make<UndoRecord | null>(null),
};
