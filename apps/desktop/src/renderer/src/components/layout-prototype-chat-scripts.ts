// PROTOTYPE — throwaway. The scripted chats of the chat home layout prototype (wayfinder ticket
// #1535). `@shadcn/helpers/tanstack-ai` streams each assistant turn through `useChat` as AG-UI
// events, so text, reasoning and tool calls arrive as they do from a real agent. A message that a
// person types gets the reply of `fallbackTurn`.
// Delete this file with the other layout-prototype files.

import type { TanStackChat } from "@shadcn/helpers/tanstack-ai";
import type { UIMessage } from "@tanstack/ai-client";

import { layoutScript } from "./layout-prototype-chat-scripts-layout";
import {
  approvalScript,
  backgroundScript,
  failedScript,
  forkScript,
  formattingScript,
  idleScript,
  questionScript,
  secretScript,
  steerScenarioScript,
  worktreeSetupScript,
} from "./layout-prototype-chat-scripts-other-threads";
import { tool, type Writer } from "./layout-prototype-chat-scripts-steps";
import type { ApprovalInput } from "./layout-prototype-chat-tools";
import type { Harness, Thread } from "./layout-prototype-data";
import { workflowsScript, workflowsThreadId } from "./workflow-editor-prototype-chat-script";

export type ContextChipKind = "file" | "thread" | "skill" | "pull-request";

export interface ContextChip {
  readonly kind: ContextChipKind;
  readonly label: string;
  readonly detail?: string;
}

/** What the timeline knows about a message that the message parts do not carry. */
export interface MessageAnnotation {
  /** TC-03: the person sent it while the agent worked, into the turn that ran. */
  readonly steer?: true;
  /** AU-03: a Trigger sent it. WM-60: `workflow` is the name of the Workflow that has the Trigger. */
  readonly automation?: { readonly trigger: string; readonly workflow?: string };
  readonly contextChips?: ReadonlyArray<ContextChip>;
  /** The turn stopped before it ended: Stop, a steer, or an error. */
  readonly interrupted?: "stopped" | "steered" | "failed";
  /** A message that only moves the script on, for example after an approval. It does not show. */
  readonly hidden?: true;
  /** The time that the turn worked. The fold of a completed turn shows it. */
  readonly workedMs?: number;
}

export type ThreadNotice =
  | { readonly kind: "error"; readonly title: string; readonly detail?: string }
  | {
      readonly kind: "usage-limit";
      readonly resetsAt: string;
      readonly fallbackModel: string;
    }
  | { readonly kind: "provider-setup"; readonly harness: Harness; readonly state: "missing" | "signed-out" }
  | { readonly kind: "branch-changed"; readonly from: string; readonly to: string }
  | { readonly kind: "goal"; readonly objective: string }
  | { readonly kind: "snoozed"; readonly remaining: string }
  | { readonly kind: "settled"; readonly when: string }
  | { readonly kind: "woke" }
  | { readonly kind: "held-send"; readonly images: number }
  | { readonly kind: "fresh-session" }
  | { readonly kind: "stopping"; readonly unresponsive: boolean }
  | {
      readonly kind: "child-waiting";
      readonly childTitle: string;
      readonly childId: string;
      readonly relation: "Subagent" | "side chat";
      readonly request: "approval" | "question";
    }
  | {
      readonly kind: "child-approval";
      readonly childTitle: string;
      readonly childId: string;
      readonly approval: ApprovalInput;
    };

export type NoticeKind = ThreadNotice["kind"];

export interface ThreadDetails {
  readonly changes: { readonly files: number; readonly additions: number; readonly deletions: number };
  readonly pullRequest?: {
    readonly number: number;
    readonly title: string;
    readonly state: "draft" | "open";
  };
  readonly contextWindow: { readonly usedTokens: number; readonly maxTokens: number };
  /** TC-12: the person comes back after the prompt cache of the session expired. */
  readonly promptCacheExpired?: boolean;
  readonly usageLimits: ReadonlyArray<{
    readonly label: string;
    readonly usedPercent: number;
    readonly resets: string;
  }>;
}

export interface ThreadScript {
  readonly chat: TanStackChat;
  /** The number of messages that the thread opens with. "Play next turn" streams the rest. */
  readonly openWith: number;
  /** TL-2: the number of turns that show before "Load earlier turns". */
  readonly shownTurns: number;
  readonly annotations: Readonly<Record<string, MessageAnnotation>>;
  readonly notices: ReadonlyArray<ThreadNotice>;
  readonly details: ThreadDetails;
}

const noticesByShelf = (thread: Thread): ReadonlyArray<ThreadNotice> => {
  if (thread.shelf === "snoozed") return [{ kind: "snoozed", remaining: thread.time }];
  if (thread.shelf === "settled") return [{ kind: "settled", when: `${thread.time} ago` }];
  if (thread.checkedOutElsewhere)
    return [{ kind: "branch-changed", from: "main", to: "rec-4510-section-menu" }];
  return [];
};

const scriptBuilders = new Map<string, (thread: Thread) => ThreadScript>([
  ["t-layout", () => layoutScript],
  ["t-approval", approvalScript],
  ["r-implement", approvalScript],
  ["t-input", questionScript],
  ["t-fork", forkScript],
  ["t-background", backgroundScript],
  ["t-failed", failedScript],
  ["r-failed", failedScript],
  ["t-working-2", steerScenarioScript],
  ["t-forge-lint", secretScript],
  ["r-follow-up", worktreeSetupScript],
  ["t-formatting", formattingScript],
  [workflowsThreadId, workflowsScript],
  [
    "t-scratch",
    (thread) => idleScript(thread, [{ kind: "provider-setup", harness: "claude", state: "signed-out" }]),
  ],
]);

const scriptCache = new Map<string, ThreadScript>();

export function scriptOf(thread: Thread): ThreadScript {
  const cached = scriptCache.get(thread.id);
  if (cached) return cached;
  const build =
    scriptBuilders.get(thread.id) ??
    ((candidate: Thread) => idleScript(candidate, noticesByShelf(candidate)));
  const script = build(thread);
  scriptCache.set(thread.id, script);
  return script;
}

// ---------------------------------------------------------------------------------------------
// The reply to a message that the person types
// ---------------------------------------------------------------------------------------------

const lastUserText = (messages: ReadonlyArray<UIMessage>) => {
  const last = messages.findLast((message) => message.role === "user");
  const part = last?.parts.find((candidate) => candidate.type === "text");
  return part?.type === "text" ? part.content : "";
};

/**
 * A reply that takes about 10 seconds, so that a person can steer it, queue behind it, or stop it.
 */
export function fallbackTurn({ writer, messages }: { writer: Writer; messages: ReadonlyArray<UIMessage> }) {
  const request = lastUserText(messages);
  writer.reasoning(`The person asked: "${request}". Look at the files that it touches, then answer.`);
  writer.sleep(600);
  tool(writer, "search_files", {
    input: { pattern: request.split(" ").slice(0, 2).join(" ") || "layout" },
    output: {
      files: [
        {
          path: "apps/desktop/src/renderer/src/components/layout-prototype-timeline.tsx",
          matches: [{ line: 88, preview: "export function Timeline() {" }],
        },
      ],
    },
    runMs: 1500,
  });
  tool(writer, "read_file", {
    input: {
      path: "apps/desktop/src/renderer/src/components/layout-prototype-timeline.tsx",
      startLine: 80,
      endLine: 120,
    },
    output: { content: "export function Timeline() {\n  const { meta } = useChatSession();\n  …\n}" },
    runMs: 1200,
  });
  tool(writer, "bash", {
    input: { command: "pnpm --filter @cogwork/desktop typecheck:web" },
    output: {
      exitCode: 0,
      output: "$ tsc --noEmit -p tsconfig.web.json --composite false\n",
      durationMs: 6100,
    },
    runMs: 3000,
  });
  writer.text(
    `Done. I looked at the timeline for "${request}". The change fits in \`layout-prototype-timeline.tsx\`, and the typecheck passes. Tell me if you want the same change in the composer.`,
    { delayMs: 60 },
  );
}
