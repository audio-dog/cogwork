// PROTOTYPE — throwaway. The in-memory state of the open thread of the chat home layout prototype
// (wayfinder ticket #1535). The messages, the run and the queue are in `useChat`; these atoms hold
// what the person did around them. A record is keyed by the thread id, or by the tool call id for a
// request from the agent. No atom is kept alive, so the state starts again when a person leaves the
// prototype.
// Delete this file with the other layout-prototype files.

import * as Atom from "effect/reactivity/Atom";

import type { NoticeKind } from "../components/layout-prototype-chat-scripts";
import type {
  ApprovalOutput,
  McpSignInOutput,
  QuestionOutput,
  SecretOutput,
  WorktreeSetupOutput,
} from "../components/layout-prototype-chat-tools";

/** TC-04: what Enter does while the agent works. The other one is on Mod-Enter and Mod-click. */
export type FollowUpBehaviour = "steer" | "queue";

/** MO-05. #1689 decides how each mode works. */
export type PermissionMode = "supervised" | "auto-accept-edits" | "auto" | "full-access";

export type Effort = "low" | "medium" | "high" | "max";

export interface ComposerAttachment {
  readonly id: string;
  readonly name: string;
  readonly kind: "image" | "file" | "folder";
  readonly url?: string;
  readonly file?: File;
}

/** CO-13: a quote of selected text of a reply, with an optional comment. */
export interface Citation {
  readonly id: string;
  readonly messageId: string;
  readonly text: string;
  readonly comment?: string;
}

/** CO-28: the reply that the next message answers. */
export interface ReplyTarget {
  readonly messageId: string;
  readonly excerpt: string;
}

/** CO-06, CO-12: a thread, a file or a skill that the person attached as context. */
export interface ComposerContext {
  readonly id: string;
  readonly kind: "thread" | "file" | "skill" | "pull-request";
  readonly label: string;
}

/** A queued message that the person moved back into the composer to edit. */
export interface QueuedEdit {
  readonly id: string;
  readonly text: string;
}

export const layoutPrototypeChatAtoms = {
  drafts: Atom.make<Readonly<Record<string, string>>>({}),
  /** D7, AQ-10: when the person last changed the draft. A request that arrives while they type waits. */
  draftChangedAt: Atom.make<Readonly<Record<string, number>>>({}),
  attachments: Atom.make<Readonly<Record<string, ReadonlyArray<ComposerAttachment>>>>({}),
  contexts: Atom.make<Readonly<Record<string, ReadonlyArray<ComposerContext>>>>({}),
  citations: Atom.make<Readonly<Record<string, ReadonlyArray<Citation>>>>({}),
  replyTargets: Atom.make<Readonly<Record<string, ReplyTarget>>>({}),
  queuedEdits: Atom.make<Readonly<Record<string, QueuedEdit>>>({}),
  followUp: Atom.make<FollowUpBehaviour>("steer"),
  permissionModes: Atom.make<Readonly<Record<string, PermissionMode>>>({}),
  models: Atom.make<Readonly<Record<string, string>>>({}),
  efforts: Atom.make<Readonly<Record<string, Effort>>>({}),
  /** TC-12: the next send compacts the history, or keeps it. */
  compactNext: Atom.make<Readonly<Record<string, boolean>>>({}),
  /** TC-13: `/clear` arms a fresh session for the next message. */
  freshSession: Atom.make<Readonly<Record<string, boolean>>>({}),

  /** TC-15: the time when the person started the run that streams now. */
  runStartedAt: Atom.make<Readonly<Record<string, number>>>({}),
  /** TL-1: how long each live run worked, by the id of its last assistant message. */
  runDurations: Atom.make<Readonly<Record<string, number>>>({}),
  /** The time of the press on Stop. The run ends with the stream, so this only drives "Stopping". */
  stopRequestedAt: Atom.make<Readonly<Record<string, number>>>({}),
  /** The assistant messages that a Stop or a steer cut off, by message id. */
  interrupted: Atom.make<Readonly<Record<string, "stopped" | "steered">>>({}),
  /** The texts that the person sent as a steer. `useChat` gives the message its id later. */
  steerTexts: Atom.make<ReadonlyArray<string>>([]),

  approvalDecisions: Atom.make<Readonly<Record<string, ApprovalOutput>>>({}),
  questionResponses: Atom.make<Readonly<Record<string, QuestionOutput>>>({}),
  secretResponses: Atom.make<Readonly<Record<string, SecretOutput>>>({}),
  mcpSignIns: Atom.make<Readonly<Record<string, McpSignInOutput>>>({}),
  worktreeSetups: Atom.make<Readonly<Record<string, WorktreeSetupOutput>>>({}),
  stoppedSubagents: Atom.make<ReadonlyArray<string>>([]),

  /** The notices that the prototype bar adds to the open thread, to show a state on demand. */
  addedNotices: Atom.make<ReadonlyArray<NoticeKind>>([]),
  dismissedNotices: Atom.make<Readonly<Record<string, ReadonlyArray<NoticeKind>>>>({}),

  /** TL-2: how many turns show, by thread. A thread starts with the number in its script. */
  shownTurns: Atom.make<Readonly<Record<string, number>>>({}),
  /** TL-1: the folds that the person opened or closed, by fold id. */
  foldsToggled: Atom.make<ReadonlyArray<string>>([]),
  /** TL-3: the message at the top of the view when the person left the thread. */
  scrollAnchors: Atom.make<Readonly<Record<string, string>>>({}),

  /** SH-02, by thread: find stays with the thread that it searched. */
  findOpen: Atom.make<Readonly<Record<string, boolean>>>({}),
  findQuery: Atom.make<Readonly<Record<string, string>>>({}),
  findIndex: Atom.make<Readonly<Record<string, number>>>({}),

  /** TH-12 */
  renaming: Atom.make(false),
  titles: Atom.make<Readonly<Record<string, string>>>({}),
};
