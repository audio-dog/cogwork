// PROTOTYPE — throwaway. What a `workflows` tool call of a scripted chat thread does to the
// Workflows of the prototype (wayfinder ticket #1536). The stream of the thread runs it, one time
// for each call that streams. Delete this file with the other workflow-editor-prototype files.

import * as Option from "effect/Option";
import * as Schema from "effect/Schema";

import type { ThreadScript } from "./layout-prototype-chat-scripts";
import type { Thread } from "./layout-prototype-data";
import { workflowsThreadId, workflowsTurnsDone } from "./workflow-editor-prototype-chat-script";
import { WorkflowsInput } from "./workflow-editor-prototype-chat-tool";
import {
  useWorkflowEditor,
  type WorkflowEditorContextValue,
  type WorkflowSummary,
} from "./workflow-editor-prototype-context";
import { readWorkflow } from "./workflow-editor-prototype-document-read";

interface Editor {
  readonly actions: WorkflowEditorContextValue["actions"];
  readonly workflows: ReadonlyArray<WorkflowSummary>;
}

const named = (workflows: ReadonlyArray<WorkflowSummary>, name: string) =>
  workflows.find((workflow) => workflow.name === name);

/**
 * A call does nothing when the Workflow already has what the call writes. The session of a thread
 * starts again when a person leaves the chat, so a turn can play a second time, and the Workflows
 * must not change a second time.
 */
function writeDocument({ actions, workflows }: Editor, name: string, text: string) {
  const existing = named(workflows, name);
  if (existing === undefined) {
    actions.createFromAgent(text);
    return;
  }
  if (existing.text !== text) actions.replaceFromAgent(existing.id, text);
}

function replaceDocument({ actions, workflows }: Editor, name: string, text: string) {
  const existing = named(workflows, name);
  if (existing !== undefined && existing.text !== text) actions.replaceFromAgent(existing.id, text);
}

function setOn({ actions, workflows }: Editor, name: string, on: boolean) {
  const existing = named(workflows, name);
  if (existing !== undefined && existing.on !== on) actions.setOn(on, existing.id);
}

function deleteNamed({ actions, workflows }: Editor, name: string) {
  const existing = named(workflows, name);
  if (existing !== undefined) actions.deleteWorkflow(existing.id);
}

/** A `create` for a name that is there replaces that Workflow. A `list` and a `read` change nothing. */
function applyWorkflowsCall(editor: Editor, input: WorkflowsInput) {
  if (input.action === "create") {
    writeDocument(editor, readWorkflow(input.text).view?.name ?? "", input.text);
    return;
  }
  if (input.action === "replace") {
    replaceDocument(editor, input.workflow, input.text);
    return;
  }
  if (input.action === "turn-on" || input.action === "turn-off") {
    setOn(editor, input.workflow, input.action === "turn-on");
    return;
  }
  if (input.action === "delete") deleteNamed(editor, input.workflow);
}

const decodeInput = Schema.decodeUnknownOption(WorkflowsInput);

/** The part of an AG-UI stream chunk that says a tool call has its whole input. */
interface ToolChunk {
  readonly type: string;
  readonly toolCallName?: string;
  readonly input?: unknown;
}

/**
 * The `workflows` Tool of the open chat thread. `onChunk` goes to `useChat`: the stream calls it one
 * time for each chunk, and a render does not. Two calls of one turn need time between them, because
 * each action of the editor writes from the Workflows of the last render.
 */
export function useWorkflowsTool(thread: Thread, script: ThreadScript) {
  const { actions, meta } = useWorkflowEditor();
  return {
    openWith: thread.id === workflowsThreadId ? workflowsTurnsDone(meta.workflows) * 2 : script.openWith,
    onChunk: (chunk: ToolChunk) => {
      if (chunk.type !== "TOOL_CALL_END") return;
      if (chunk.toolCallName !== undefined && chunk.toolCallName !== "workflows") return;
      const input = decodeInput(chunk.input);
      if (Option.isSome(input)) applyWorkflowsCall({ actions, workflows: meta.workflows }, input.value);
    },
  };
}
