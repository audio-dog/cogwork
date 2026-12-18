// PROTOTYPE — throwaway. What a person can do to a thread from the sidebar of the chat home layout
// prototype (wayfinder ticket #1535), with the words of t3code (`threadActionMenu.logic.ts`,
// `SidebarThreadUndoNotice.tsx`, `threadSettled.ts`). Delete this file with the other
// layout-prototype files.

import type { Thread } from "./layout-prototype-data";

export type ThreadAction =
  | { readonly kind: "pin" }
  | { readonly kind: "unpin" }
  | { readonly kind: "settle" }
  | { readonly kind: "unsettle" }
  | { readonly kind: "snooze"; readonly wakesIn: string }
  | { readonly kind: "wake" }
  | { readonly kind: "markUnread" }
  | { readonly kind: "retry" }
  | { readonly kind: "archive" }
  | { readonly kind: "delete" };

const change = (threads: ReadonlyArray<Thread>, id: string, patch: Partial<Thread>) =>
  threads.map((thread) => (thread.id === id ? { ...thread, ...patch } : thread));

/** WM-07: "Try again" starts a new Run in the thread of the Run that ended. The Park goes. */
export const retried = (thread: Thread): Thread => ({
  ...thread,
  activity: "working",
  shelf: "active",
  time: "now",
  unread: false,
  run: thread.run && {
    workflow: thread.run.workflow,
    trigger: "Try again",
    item: thread.run.item,
    state: "working",
    outcome: "Trying again",
    personTookPart: thread.run.personTookPart,
  },
});

export const applyThreadAction = (threads: ReadonlyArray<Thread>, id: string, action: ThreadAction) => {
  if (action.kind === "retry") return threads.map((thread) => (thread.id === id ? retried(thread) : thread));
  if (action.kind === "pin") return change(threads, id, { shelf: "pinned" });
  if (action.kind === "settle") return change(threads, id, { shelf: "settled", unread: false });
  if (action.kind === "snooze") return change(threads, id, { shelf: "snoozed", time: action.wakesIn });
  if (action.kind === "markUnread") return change(threads, id, { unread: true });
  if (action.kind === "archive") return change(threads, id, { shelf: "archived" });
  if (action.kind === "delete") return threads.filter((thread) => thread.id !== id);
  return change(threads, id, { shelf: "active" });
};

/** TH-11: the actions that show an undo notice, with its text. t3code has no notice for the others. */
export const undoSummary: Partial<Record<ThreadAction["kind"], string>> = {
  settle: "Settled,",
  snooze: "Snoozed,",
  unpin: "Unpinned,",
  archive: "Archived,",
};

/** An action that takes the thread out of the open list. The home screen replaces an open thread. */
export const closesThread = (action: ThreadAction) => action.kind === "archive" || action.kind === "delete";

export interface SnoozePreset {
  readonly label: string;
  /** The wake time, as the menu shows it. */
  readonly when: string;
  /** The time to the wake, as the row shows it. */
  readonly wakesIn: string;
}

/** The default presets of t3code at 9:51 AM on a Monday. The prototype has no clock. */
export const snoozePresets: ReadonlyArray<SnoozePreset> = [
  { label: "In 1 hour", when: "10:51 AM", wakesIn: "1h" },
  { label: "In 3 hours", when: "12:51 PM", wakesIn: "3h" },
  { label: "This evening", when: "6:00 PM", wakesIn: "9h" },
  { label: "Tomorrow", when: "9:00 AM", wakesIn: "1d" },
  { label: "Next week", when: "Mon 9:00 AM", wakesIn: "7d" },
];
