// PROTOTYPE — throwaway. What the chat agent knew of a Workflow before one of its `workflows` tool
// calls: the document of the last create, replace or read of that Workflow in the thread (wayfinder
// ticket #1536). A replace starts from that text (WM-70), so the card of a replace shows the diff
// against it. Delete this file with the other workflow-editor-prototype files.

import type { UIMessage } from "@tanstack/ai-client";

import { type ToolCall, toolCallOf } from "./layout-prototype-chat-tools";
import { readWorkflow } from "./workflow-editor-prototype-document-read";

type WorkflowsCall = ToolCall<"workflows">;
type MessagePart = UIMessage["parts"][number];

function workflowsCallOf(part: MessagePart): ReadonlyArray<WorkflowsCall> {
  if (part.type !== "tool-call") return [];
  const call = toolCallOf(part);
  return call?.name === "workflows" ? [call] : [];
}

const workflowsCallsOf = (messages: ReadonlyArray<UIMessage>) =>
  messages
    .filter((message) => message.role === "assistant")
    .flatMap((message) => message.parts.flatMap(workflowsCallOf));

/** The document that a call has of the Workflow with this name, if it has one. */
function documentOf(call: WorkflowsCall, name: string) {
  const { input } = call;
  if (input.action === "create") return readWorkflow(input.text).view?.name === name ? input.text : undefined;
  if (input.action === "replace") return input.workflow === name ? input.text : undefined;
  if (input.action === "read") return input.workflow === name ? call.output?.text : undefined;
  return undefined;
}

/** The text of a Workflow as the thread last had it before the call with this id. */
export function documentBefore(messages: ReadonlyArray<UIMessage>, callId: string, name: string) {
  const calls = workflowsCallsOf(messages);
  const index = calls.findIndex((call) => call.id === callId);
  return calls
    .slice(0, Math.max(index, 0))
    .map((call) => documentOf(call, name))
    .findLast((text) => text !== undefined);
}
