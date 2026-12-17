/**
 * The rule of GC-50, "Revert files too", as one pure function. It reads the facts of the threads
 * at the moment of the rewind. t3code has this rule in
 * `apps/server/src/orchestration-v2/CheckpointRestoreSafety.ts`.
 */
export interface ThreadFacts {
  readonly id: string;
  readonly workingFolder: { readonly kind: "worktree" | "project" | "scratch"; readonly path: string };
  readonly deleted: boolean;
  /** The thread has a Harness process. */
  readonly liveSession: boolean;
  readonly activity: "idle" | "working" | "waiting-for-person";
  readonly relation: "none" | "side-chat" | "subagent";
  /** A command, a file change or a Tool call is in the record of the thread. */
  readonly changedFiles: boolean;
  /** For a Subagent thread: the Subagent ended, and it has no background work. */
  readonly ended: boolean;
}

export type RevertFilesVerdict =
  | { readonly allowed: true }
  | {
      readonly allowed: false;
      readonly reason: "not-a-worktree-folder" | "folder-is-shared";
      readonly blockedBy?: string;
    };

const inside = (parent: string, child: string) => child === parent || child.startsWith(`${parent}/`);
const overlaps = (left: string, right: string) => inside(left, right) || inside(right, left);

const isIdleSideChatWithNoChange = (thread: ThreadFacts) =>
  thread.relation === "side-chat" && thread.activity === "idle" && !thread.changedFiles;

const isEndedSubagent = (thread: ThreadFacts) =>
  thread.relation === "subagent" && thread.ended && !thread.liveSession;

const usesFolder = (folder: string) => (thread: ThreadFacts) =>
  !thread.deleted &&
  overlaps(folder, thread.workingFolder.path) &&
  !isIdleSideChatWithNoChange(thread) &&
  !isEndedSubagent(thread);

export const canRevertFiles = (
  thread: ThreadFacts,
  others: ReadonlyArray<ThreadFacts>,
): RevertFilesVerdict => {
  if (thread.workingFolder.kind !== "worktree") return { allowed: false, reason: "not-a-worktree-folder" };
  const blocker = others
    .filter((other) => other.id !== thread.id)
    .find(usesFolder(thread.workingFolder.path));
  if (blocker !== undefined) return { allowed: false, reason: "folder-is-shared", blockedBy: blocker.id };
  return { allowed: true };
};
