// PROTOTYPE — throwaway. What the open thread of the chat home layout prototype (wayfinder ticket
// #1535) waits for: the requests from the agent that have no answer, and the background work that
// still runs. The composer, the request panels and the status lines read the same answers here.
// Delete this file with the other layout-prototype files.

import type { UIMessage } from "@tanstack/ai-client";

import type { ChatSessionContextValue } from "./layout-prototype-chat-context";
import { type AnyToolCall, type ToolCall, toolCallOf } from "./layout-prototype-chat-tools";

type Meta = ChatSessionContextValue["meta"];

function toolCallsOf(messages: ReadonlyArray<UIMessage>) {
  const calls: Array<AnyToolCall> = [];
  for (const message of messages) {
    if (message.role !== "assistant") continue;
    for (const part of message.parts) {
      if (part.type !== "tool-call") continue;
      const call = toolCallOf(part);
      if (call) calls.push(call);
    }
  }
  return calls;
}

const isApproval = (call: AnyToolCall): call is ToolCall<"request_approval"> =>
  call.name === "request_approval";
const isQuestion = (call: AnyToolCall): call is ToolCall<"ask_user"> => call.name === "ask_user";
const isSecret = (call: AnyToolCall): call is ToolCall<"request_secret"> => call.name === "request_secret";
const isCommand = (call: AnyToolCall): call is ToolCall<"bash"> => call.name === "bash";
const isSubagent = (call: AnyToolCall): call is ToolCall<"subagent"> => call.name === "subagent";

/** AQ-01: the approvals that wait for the person, oldest first. */
export const pendingApprovals = (messages: ReadonlyArray<UIMessage>, meta: Meta) =>
  toolCallsOf(messages)
    .filter(isApproval)
    .filter((call) => meta.approvalOf(call) === undefined);

/** AQ-04: the question requests that wait for the person. The panel shows the first one. */
export const pendingQuestions = (messages: ReadonlyArray<UIMessage>, meta: Meta) =>
  toolCallsOf(messages)
    .filter(isQuestion)
    .filter((call) => meta.questionResponseOf(call) === undefined);

/** SE-01 */
export const pendingSecrets = (messages: ReadonlyArray<UIMessage>, meta: Meta) =>
  toolCallsOf(messages)
    .filter(isSecret)
    .filter((call) => meta.secretResponseOf(call) === undefined);

export type BackgroundWorkItem =
  | { readonly kind: "command"; readonly id: string; readonly command: string }
  | { readonly kind: "subagent"; readonly id: string; readonly title: string; readonly agent: string };

/**
 * SA-06: the work that the agent started and did not wait for: a command that runs in the background,
 * and a subagent with no result. A subagent that the person stopped is not in the list.
 */
export function backgroundWork(messages: ReadonlyArray<UIMessage>, stoppedSubagents: ReadonlyArray<string>) {
  const calls = toolCallsOf(messages);
  const commands: ReadonlyArray<BackgroundWorkItem> = calls
    .filter(isCommand)
    .filter((call) => call.input.background === true && call.output === undefined)
    .map((call) => ({ kind: "command", id: call.id, command: call.input.command }));
  const subagents: ReadonlyArray<BackgroundWorkItem> = calls
    .filter(isSubagent)
    .filter((call) => call.output === undefined)
    .flatMap((call) => call.input.agents)
    .filter((agent) => !stoppedSubagents.includes(agent.id))
    .map((agent) => ({ kind: "subagent", id: agent.id, title: agent.title, agent: agent.agent }));
  return [...commands, ...subagents];
}

/** PL-04: the last task list that the agent wrote. */
export function agentTasks(messages: ReadonlyArray<UIMessage>) {
  const last = toolCallsOf(messages).findLast((call) => call.name === "todo_write");
  return last?.name === "todo_write" ? last.input.tasks : [];
}

/** SA-01, TH-42: every subagent that the thread started, with its result when it has one. */
export function subagentsOf(messages: ReadonlyArray<UIMessage>) {
  return toolCallsOf(messages)
    .filter(isSubagent)
    .flatMap((call) =>
      call.input.agents.map((agent) => ({
        ...agent,
        result: call.output?.agents.find((candidate) => candidate.id === agent.id),
      })),
    );
}
