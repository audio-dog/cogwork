// PROTOTYPE — throwaway. The tool calls of the scripted chats of the chat home layout prototype
// (wayfinder ticket #1535). The scripts stream them through `useChat` as real TanStack AI
// `tool-call` parts, and the timeline picks a row for each tool name. A tool call with no output is
// still running, or it waits for the person.
// Delete this file with the other layout-prototype files.

import type { UIMessage } from "@tanstack/ai-client";

import type { WorkflowsInput, WorkflowsOutput } from "./workflow-editor-prototype-chat-tool";

export interface CommandInput {
  readonly command: string;
  readonly cwd?: string;
  /** SA-06: the agent does not wait for it. It shows in the background work line until it ends. */
  readonly background?: boolean;
}
export interface CommandOutput {
  readonly exitCode: number;
  readonly output: string;
  readonly durationMs: number;
}

export interface ReadFileInput {
  readonly path: string;
  readonly startLine?: number;
  readonly endLine?: number;
}
export interface ReadFileOutput {
  readonly content: string;
  readonly note?: string;
}

export interface SearchFilesInput {
  readonly pattern: string;
  readonly path?: string;
}
export interface SearchFilesOutput {
  readonly files: ReadonlyArray<{
    readonly path: string;
    readonly matches: ReadonlyArray<{ readonly line: number; readonly preview: string }>;
  }>;
}

export interface EditFileInput {
  readonly path: string;
}
export interface EditFileOutput {
  readonly additions: number;
  readonly deletions: number;
  readonly diff: string;
}

export interface WebSearchInput {
  readonly query: string;
}
export interface WebSearchOutput {
  readonly results: ReadonlyArray<{ readonly title: string; readonly url: string }>;
}

export interface ViewImageInput {
  readonly path: string;
}
export interface ViewImageOutput {
  readonly url: string;
}

/** PL-02: the plan card. */
export interface PlanInput {
  readonly markdown: string;
}

export type AgentTaskStatus = "pending" | "running" | "completed";

/** PL-04: the task list of the agent. The thread details card shows the last one. */
export interface TodoInput {
  readonly tasks: ReadonlyArray<{ readonly title: string; readonly status: AgentTaskStatus }>;
}

export type SubagentStatus = "running" | "waiting" | "completed" | "failed" | "stopped";

export interface SubagentSpec {
  readonly id: string;
  readonly title: string;
  readonly agent: string;
}
/** SA-01: the agent starts one or more subagents. A subagent with no output still runs. */
export interface SubagentInput {
  readonly agents: ReadonlyArray<SubagentSpec>;
}
export interface SubagentOutput {
  readonly agents: ReadonlyArray<{
    readonly id: string;
    readonly status: SubagentStatus;
    readonly elapsedMs: number;
    readonly summary: string;
  }>;
}

export type ApprovalKind =
  | "command"
  | "file-change"
  | "file-read"
  | "app-permission"
  | "app-access"
  | "push-hooks";

export interface PushHooksDetail {
  readonly branch: string;
  readonly hookFiles: ReadonlyArray<string>;
  readonly hooks: ReadonlyArray<string>;
}

/** AQ-01: an approval request. Its output is the decision of the person. */
export interface ApprovalInput {
  readonly kind: ApprovalKind;
  readonly detail: string;
  readonly reason?: string;
  readonly appName?: string;
  /** AQ-11: the text of "Why am I being asked this?". */
  readonly why?: string;
  /** AQ-02: Claude takes feedback with a decline. */
  readonly supportsFeedback?: boolean;
  /** AQ-12: the agent process is gone, so no answer can reach it. */
  readonly providerGone?: boolean;
  /** AQ-07 */
  readonly pushHooks?: PushHooksDetail;
}
export type ApprovalDecision = "approved" | "approved-for-session" | "declined" | "cancelled";
export interface ApprovalOutput {
  readonly decision: ApprovalDecision;
  readonly feedback?: string;
}

export interface QuestionOption {
  readonly label: string;
  readonly description?: string;
  /** Markdown that shows below the option. */
  readonly preview?: string;
}
export interface Question {
  readonly id: string;
  readonly header: string;
  readonly question: string;
  readonly multiple?: boolean;
  readonly allowCustom?: boolean;
  readonly options: ReadonlyArray<QuestionOption>;
}
/** AQ-04: one request with one or more questions. It shows in a panel above the composer. */
export interface QuestionInput {
  readonly questions: ReadonlyArray<Question>;
  readonly dismissible?: boolean;
}
export interface QuestionOutput {
  readonly answers: Readonly<Record<string, ReadonlyArray<string>>>;
  readonly dismissed?: boolean;
}

/** SE-01 */
export interface SecretInput {
  readonly name: string;
  readonly label: string;
  readonly host?: string;
  readonly url?: string;
}
export interface SecretOutput {
  readonly outcome: "saved" | "declined";
}

/** AQ-09 */
export interface McpSignInInput {
  readonly server: string;
}
export interface McpSignInOutput {
  readonly signedIn: boolean;
}

/** TL-10: a message that the agent shows before its turn ends. */
export interface SendToUserInput {
  readonly markdown: string;
}

/** TC-12 */
export interface CompactionInput {
  readonly beforeTokens: number;
}
export interface CompactionOutput {
  readonly afterTokens: number;
}

export type LifecycleKind = "interrupted" | "model-switch" | "harness-switch" | "session-restarted";

/** TL-7: a line in the timeline about the session, not about the work. */
export interface LifecycleInput {
  readonly kind: LifecycleKind;
  readonly text: string;
  readonly detail?: string;
  readonly retry?: boolean;
}

/** BR-10 */
export interface HtmlRenderInput {
  readonly title: string;
  readonly html: string;
}

export type WorktreeStageStatus = "pending" | "running" | "done" | "failed";

/** GI-07: the worktree setup card. */
export interface WorktreeSetupInput {
  readonly branch: string;
  readonly stages: ReadonlyArray<{ readonly label: string; readonly status: WorktreeStageStatus }>;
  readonly script?: string;
  readonly outputTail?: ReadonlyArray<string>;
}
export interface WorktreeSetupOutput {
  readonly outcome: "ready" | "script-failed" | "failed" | "cancelled";
}

/** The tool names, and the input and output of each. */
export interface PrototypeTools {
  readonly bash: { readonly input: CommandInput; readonly output: CommandOutput };
  readonly read_file: { readonly input: ReadFileInput; readonly output: ReadFileOutput };
  readonly search_files: { readonly input: SearchFilesInput; readonly output: SearchFilesOutput };
  readonly edit_file: { readonly input: EditFileInput; readonly output: EditFileOutput };
  readonly web_search: { readonly input: WebSearchInput; readonly output: WebSearchOutput };
  readonly view_image: { readonly input: ViewImageInput; readonly output: ViewImageOutput };
  readonly plan: { readonly input: PlanInput; readonly output: Record<string, never> };
  readonly todo_write: { readonly input: TodoInput; readonly output: Record<string, never> };
  readonly subagent: { readonly input: SubagentInput; readonly output: SubagentOutput };
  readonly request_approval: { readonly input: ApprovalInput; readonly output: ApprovalOutput };
  readonly ask_user: { readonly input: QuestionInput; readonly output: QuestionOutput };
  readonly request_secret: { readonly input: SecretInput; readonly output: SecretOutput };
  readonly mcp_sign_in: { readonly input: McpSignInInput; readonly output: McpSignInOutput };
  readonly send_to_user: { readonly input: SendToUserInput; readonly output: Record<string, never> };
  readonly compaction: { readonly input: CompactionInput; readonly output: CompactionOutput };
  readonly lifecycle: { readonly input: LifecycleInput; readonly output: Record<string, never> };
  readonly html_render: { readonly input: HtmlRenderInput; readonly output: Record<string, never> };
  readonly worktree_setup: { readonly input: WorktreeSetupInput; readonly output: WorktreeSetupOutput };
  /** WM-70, the Workflow editor prototype (#1536). */
  readonly workflows: { readonly input: WorkflowsInput; readonly output: WorkflowsOutput };
}

export type ToolName = keyof PrototypeTools;

/** The tools whose calls fold into a work group: the activity log of t3code. */
export const workToolNames: ReadonlyArray<ToolName> = [
  "bash",
  "read_file",
  "search_files",
  "edit_file",
  "web_search",
  "view_image",
];

type AnyToolCallPart = Extract<UIMessage["parts"][number], { type: "tool-call" }>;

/** A tool call of one tool, with its input and output typed. */
export interface ToolCall<Name extends ToolName> {
  readonly id: string;
  readonly name: Name;
  readonly input: PrototypeTools[Name]["input"];
  /** Absent while the tool runs, or while it waits for the person. */
  readonly output?: PrototypeTools[Name]["output"];
  /** The input still streams. */
  readonly streaming: boolean;
  readonly failed: boolean;
}

export type AnyToolCall = { readonly [Name in ToolName]: ToolCall<Name> }[ToolName];

const toolNames = new Set<string>([
  "bash",
  "read_file",
  "search_files",
  "edit_file",
  "web_search",
  "view_image",
  "plan",
  "todo_write",
  "subagent",
  "request_approval",
  "ask_user",
  "request_secret",
  "mcp_sign_in",
  "send_to_user",
  "compaction",
  "lifecycle",
  "html_render",
  "worktree_setup",
  "workflows",
]);

const isToolName = (name: string): name is ToolName => toolNames.has(name);

/**
 * The typed view of a `tool-call` part. The scripts own the inputs and the outputs, so the shape of
 * each is the shape that its script wrote. A part with a name that no script uses gives `null`.
 */
export function toolCallOf(part: AnyToolCallPart): AnyToolCall | null {
  if (!isToolName(part.name) || part.input === undefined) return null;
  // SAFETY: the scripts write each call with the input and the output of its tool in `PrototypeTools`.
  return {
    id: part.id,
    name: part.name,
    input: part.input,
    output: part.output,
    streaming: part.state === "input-streaming" || part.state === "awaiting-input",
    failed: part.state === "error",
  } as AnyToolCall;
}
