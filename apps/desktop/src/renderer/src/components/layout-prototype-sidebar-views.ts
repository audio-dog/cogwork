// PROTOTYPE — throwaway. The views of the thread list of the chat home layout prototype (wayfinder
// ticket #1535). A view is data: it says which sections the list has, and which row each section
// uses. One renderer draws all views. The rules are those of t3code (`Sidebar.tsx`,
// `threadList.ts`): the pinned threads are first, a thread that works is in the Working shelf, and
// a section with no thread is not in the list.
// Delete this file with the other layout-prototype files.

import { projects, type Thread } from "./layout-prototype-data";

export type GroupBy = "status" | "project" | "worktree";
export type ShelfId = "working" | "snoozed" | "settled";

/**
 * The part of the list that holds a row. A row that goes to a different zone fades out and in; it
 * does not slide across the list (`crossesWorking` of t3code).
 */
export type Zone = "list" | ShelfId;

/**
 * `card` has three lines. `line` has one line below a folder, and `two-line` adds the line of the
 * card below it. `slim` is the quiet line of a snoozed or a settled thread.
 */
export type RowVariant = "card" | "line" | "two-line" | "slim";

export type SidebarSection =
  | {
      readonly kind: "rows";
      readonly id: string;
      readonly row: RowVariant;
      readonly threads: ReadonlyArray<Thread>;
    }
  | {
      readonly kind: "heading";
      readonly id: string;
      readonly project: string | null;
      readonly threads: ReadonlyArray<Thread>;
    }
  | {
      readonly kind: "folder";
      readonly id: string;
      readonly mark: "project" | "branch";
      readonly label: string;
      readonly project: string | null;
      readonly row: RowVariant;
      readonly threads: ReadonlyArray<Thread>;
    }
  | {
      readonly kind: "shelf";
      readonly id: ShelfId;
      readonly label: string;
      readonly row: RowVariant;
      readonly threads: ReadonlyArray<Thread>;
    };

export interface ViewOptions {
  readonly twoLineRows: boolean;
}

export interface SidebarView {
  readonly key: GroupBy;
  readonly label: string;
  /** The sections of the open threads, above the shelves. */
  readonly open: (threads: ReadonlyArray<Thread>, options: ViewOptions) => ReadonlyArray<SidebarSection>;
  readonly shelves: ReadonlyArray<ShelfId>;
}

const isPinned = (thread: Thread) => thread.shelf === "pinned";
const isActive = (thread: Thread) => thread.shelf === "active";
export const isWorking = (thread: Thread) => thread.activity === "working" || thread.activity === "waiting";

const pinnedRows = (threads: ReadonlyArray<Thread>): SidebarSection => ({
  kind: "rows",
  id: "pinned",
  row: "card",
  threads: threads.filter(isPinned),
});

const projectNames = [...projects.map((project) => project.name), null];
const folderRow = (options: ViewOptions): RowVariant => (options.twoLineRows ? "two-line" : "line");

const worktreesOf = (threads: ReadonlyArray<Thread>) => [
  ...new Set(threads.map((thread) => thread.worktree)),
];

const worktreeFolders = (
  project: string | null,
  threads: ReadonlyArray<Thread>,
  options: ViewOptions,
): ReadonlyArray<SidebarSection> => [
  { kind: "heading", id: `heading:${project ?? "none"}`, project, threads },
  ...worktreesOf(threads).map((worktree): SidebarSection => ({
    kind: "folder",
    id: `worktree:${project ?? "none"}:${worktree ?? "main"}`,
    mark: "branch",
    label: worktree ?? "main",
    project,
    row: folderRow(options),
    threads: threads.filter((thread) => thread.worktree === worktree),
  })),
];

export const sidebarViews: ReadonlyArray<SidebarView> = [
  {
    key: "status",
    label: "Status",
    open: (threads) => [
      {
        kind: "rows",
        id: "open",
        row: "card",
        threads: [
          ...threads.filter(isPinned),
          ...threads.filter((thread) => isActive(thread) && !isWorking(thread)),
        ],
      },
    ],
    shelves: ["working", "snoozed", "settled"],
  },
  {
    key: "project",
    label: "Project",
    open: (threads, options) => [
      pinnedRows(threads),
      ...projectNames.map((project): SidebarSection => ({
        kind: "folder",
        id: `project:${project ?? "none"}`,
        mark: "project",
        label: project ?? "No project",
        project,
        row: folderRow(options),
        threads: threads.filter((thread) => isActive(thread) && thread.project === project),
      })),
    ],
    shelves: ["snoozed", "settled"],
  },
  {
    key: "worktree",
    label: "Worktree",
    open: (threads, options) => [
      pinnedRows(threads),
      ...projectNames.flatMap((project) =>
        worktreeFolders(
          project,
          threads.filter((thread) => isActive(thread) && thread.project === project),
          options,
        ),
      ),
    ],
    shelves: ["snoozed", "settled"],
  },
];

const shelves: Record<
  ShelfId,
  { readonly label: string; readonly row: RowVariant; readonly holds: (thread: Thread) => boolean }
> = {
  working: { label: "Working", row: "card", holds: (thread) => isActive(thread) && isWorking(thread) },
  snoozed: { label: "Snoozed", row: "slim", holds: (thread) => thread.shelf === "snoozed" },
  settled: { label: "Settled", row: "slim", holds: (thread) => thread.shelf === "settled" },
};

const hasThreads = (section: SidebarSection) => section.threads.length > 0;

export const viewOf = (groupBy: GroupBy) =>
  sidebarViews.find((view) => view.key === groupBy) ?? sidebarViews[0];

/** The sections of the list. A section with no thread is not in the result: this is the one place for that rule. */
export const sidebarSections = (groupBy: GroupBy, threads: ReadonlyArray<Thread>, options: ViewOptions) => {
  const view = viewOf(groupBy);
  return {
    open: view.open(threads, options).filter(hasThreads),
    shelves: view.shelves
      .map((id): SidebarSection => ({
        kind: "shelf",
        id,
        label: shelves[id].label,
        row: shelves[id].row,
        threads: threads.filter(shelves[id].holds),
      }))
      .filter(hasThreads),
  };
};

/** TH-39: no Project in the scope shows all threads. */
export const inProjectScope = (scope: ReadonlyArray<string>) => (thread: Thread) =>
  scope.length === 0 || (thread.project !== null && scope.includes(thread.project));
