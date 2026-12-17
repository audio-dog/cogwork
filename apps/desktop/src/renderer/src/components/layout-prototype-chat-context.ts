// PROTOTYPE — throwaway. The context of the open thread of the chat home layout prototype
// (wayfinder ticket #1535): the `useChat` session and what the person did around it.
// Delete this file with the other layout-prototype files.

import type { QueuedMessage, UIMessage } from "@tanstack/ai-client";
import { createContext, use } from "react";

import type {
  Citation,
  ComposerAttachment,
  ComposerContext,
  Effort,
  FollowUpBehaviour,
  PermissionMode,
  QueuedEdit,
  ReplyTarget,
} from "../store/layout-prototype-chat";
import type { NoticeKind, ThreadDetails, ThreadNotice, ThreadScript } from "./layout-prototype-chat-scripts";
import type {
  ApprovalDecision,
  ApprovalOutput,
  McpSignInOutput,
  QuestionOutput,
  SecretOutput,
  ToolCall,
  WorktreeSetupOutput,
} from "./layout-prototype-chat-tools";
import type { Thread } from "./layout-prototype-data";

/** TC-03, HI-20: a message that is not a steer; a steer that the agent has not read yet; one that it read. */
export type SteerState = "none" | "waiting" | "read";

export interface ChatSessionContextValue {
  readonly state: {
    /** The messages of the thread, the hidden ones included. The timeline leaves those out. */
    readonly messages: ReadonlyArray<UIMessage>;
    /** A turn streams now. */
    readonly running: boolean;
    /** TL-1: how long each live run worked, by the id of its last assistant message. */
    readonly runDurations: Readonly<Record<string, number>>;
    /** TC-15: when the run that streams now started. */
    readonly runStartedAt: number;
    /** TC-06: the person pressed Stop, and the stream has not ended yet. */
    readonly stopping: boolean;
    /** TC-02: the messages that wait for the turn to end. */
    readonly queue: ReadonlyArray<QueuedMessage>;
    readonly queuedEdit: QueuedEdit | null;
    readonly draft: string;
    /** D7: when the person last changed the draft, in epoch milliseconds. 0 when never. */
    readonly draftChangedAt: number;
    readonly attachments: ReadonlyArray<ComposerAttachment>;
    readonly contexts: ReadonlyArray<ComposerContext>;
    readonly citations: ReadonlyArray<Citation>;
    readonly replyTarget: ReplyTarget | null;
    readonly followUp: FollowUpBehaviour;
    readonly permissionMode: PermissionMode;
    readonly model: string;
    readonly effort: Effort;
    readonly compactNext: boolean;
    readonly freshSession: boolean;
    /** The notices of the thread: its script, plus the ones that the prototype bar added. */
    readonly notices: ReadonlyArray<ThreadNotice>;
    readonly interrupted: Readonly<Record<string, "stopped" | "steered">>;
    readonly stoppedSubagents: ReadonlyArray<string>;
    readonly shownTurns: number;
    readonly foldsToggled: ReadonlyArray<string>;
    readonly scrollAnchor: string | null;
    readonly findOpen: boolean;
    readonly findQuery: string;
    readonly findIndex: number;
    readonly renaming: boolean;
    readonly title: string;
  };
  readonly actions: {
    readonly setDraft: (text: string) => void;
    /** Sends the draft. While a turn runs, it steers or queues by `followUp`. */
    readonly send: () => void;
    /** Mod-Enter and Mod-click: the other one of steer and queue. */
    readonly sendAlternate: () => void;
    readonly stop: () => void;
    readonly forceStop: () => void;
    readonly setFollowUp: (behaviour: FollowUpBehaviour) => void;
    readonly editQueued: (id: string) => void;
    readonly cancelQueuedEdit: () => void;
    readonly removeQueued: (id: string) => void;
    /** "Send now": into the current turn as a steer. */
    readonly sendQueuedNow: (id: string) => void;
    /** TC-05, ⌘⇧↵: the first queued message goes into the current turn. */
    readonly steerNextQueued: () => void;
    /** TC-05, ⌥↑: the last queued message goes back into the composer. */
    readonly editLastQueued: () => void;
    readonly addAttachments: (attachments: ReadonlyArray<ComposerAttachment>) => void;
    readonly removeAttachment: (id: string) => void;
    readonly addContext: (context: ComposerContext) => void;
    readonly removeContext: (id: string) => void;
    readonly cite: (citation: Omit<Citation, "id">) => void;
    readonly updateCitation: (id: string, comment: string) => void;
    readonly removeCitation: (id: string) => void;
    readonly replyTo: (target: ReplyTarget) => void;
    readonly cancelReply: () => void;
    readonly setPermissionMode: (mode: PermissionMode) => void;
    readonly setModel: (model: string) => void;
    readonly setEffort: (effort: Effort) => void;
    readonly setCompactNext: (compact: boolean) => void;
    readonly setFreshSession: (fresh: boolean) => void;
    readonly decideApproval: (toolCallId: string, decision: ApprovalDecision, feedback?: string) => void;
    readonly answerQuestion: (toolCallId: string, output: QuestionOutput) => void;
    readonly respondToSecret: (toolCallId: string, output: SecretOutput) => void;
    readonly stopSubagent: (subagentId: string) => void;
    /** AQ-09 */
    readonly signInToMcp: (toolCallId: string) => void;
    /** GI-07: "Cancel" and "Work locally" on a worktree setup that runs. */
    readonly cancelWorktreeSetup: (toolCallId: string) => void;
    readonly workLocally: (toolCallId: string) => void;
    readonly dismissNotice: (kind: NoticeKind) => void;
    /** TL-7, TC-10: runs the last turn again. */
    readonly retry: () => void;
    /** TL-2 */
    readonly loadEarlierTurns: () => void;
    /** TL-1 */
    readonly toggleFold: (foldId: string) => void;
    /** TL-3 */
    readonly rememberScroll: (messageId: string) => void;
    readonly openFind: () => void;
    readonly closeFind: () => void;
    readonly setFindQuery: (query: string) => void;
    readonly setFindIndex: (index: number) => void;
    readonly startRename: () => void;
    readonly finishRename: (title: string | null) => void;
    /** The prototype bar: streams the next scripted turn. */
    readonly playNextTurn: () => void;
  };
  readonly meta: {
    readonly thread: Thread;
    readonly script: ThreadScript;
    readonly details: ThreadDetails;
    /** The scripted turn that "Play next turn" streams, if one is left. */
    readonly canPlayNextTurn: boolean;
    /** The decision of the person on an approval, from the atoms or from the script. */
    readonly approvalOf: (call: ToolCall<"request_approval">) => ApprovalOutput | undefined;
    readonly questionResponseOf: (call: ToolCall<"ask_user">) => QuestionOutput | undefined;
    readonly secretResponseOf: (call: ToolCall<"request_secret">) => SecretOutput | undefined;
    readonly mcpSignInOf: (call: ToolCall<"mcp_sign_in">) => McpSignInOutput | undefined;
    readonly worktreeSetupOf: (call: ToolCall<"worktree_setup">) => WorktreeSetupOutput | undefined;
    readonly steerStateOf: (message: UIMessage) => SteerState;
  };
}

export const ChatSessionContext = createContext<ChatSessionContextValue | null>(null);

export function useChatSession() {
  const value = use(ChatSessionContext);
  if (!value) throw new Error("useChatSession needs a ChatSessionProvider");
  return value;
}
