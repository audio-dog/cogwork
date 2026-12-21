// PROTOTYPE — throwaway. The submit, placeholder and history logic of the composer of an open thread of the chat home layout prototype (wayfinder ticket #1535), after t3code `ChatComposer.tsx`.
// Delete this file with the other layout-prototype files.

import type { UIMessage } from "@tanstack/ai-client";

import { useChatSession } from "./layout-prototype-chat-context";
import { useComposerUi } from "./layout-prototype-composer-ui";
import { pendingApprovals, pendingQuestions } from "./layout-prototype-pending";

/** CO-30: the messages that the person sent, oldest first. ↑ recalls them from the newest. */
export const personMessageTexts = (messages: ReadonlyArray<UIMessage>) => messages.flatMap(personText);

function personText(message: UIMessage) {
  if (message.role !== "user") return [];
  const text = message.parts.map((part) => (part.type === "text" ? part.content : "")).join("");
  return text.trim() === "" ? [] : [text];
}

/**
 * Enter, Mod-Enter and a click on the primary action. D3: a pending approval is declined with the
 * text, which then steers the agent. AQ-04: a pending question takes the text as its answer.
 */
export function useComposerSubmit() {
  const { state, actions, meta } = useChatSession();
  const ui = useComposerUi();
  const approval = pendingApprovals(state.messages, meta)[0];
  const question = pendingQuestions(state.messages, meta)[0];
  const firstQuestion = question?.input.questions[0];
  return (alternate: boolean) => {
    const text = state.draft.trim();
    if (text === "" && state.attachments.length === 0) return;
    ui.setHistoryIndex(null);
    ui.setCaret(0);
    ui.setMenuIndex(0);
    ui.setDismissedTrigger(null);
    if (question && firstQuestion && text !== "") {
      actions.answerQuestion(question.id, { answers: { [firstQuestion.id]: [text] } });
      actions.setDraft("");
      return;
    }
    if (approval) {
      actions.decideApproval(
        approval.id,
        "declined",
        approval.input.supportsFeedback === true ? text : undefined,
      );
    }
    if (alternate) actions.sendAlternate();
    else actions.send();
  };
}

/** F9: the placeholder names what a send does while the agent waits for the person. */
export function useComposerPlaceholder() {
  const { state, meta } = useChatSession();
  const approval = pendingApprovals(state.messages, meta)[0];
  if (approval) {
    return approval.input.supportsFeedback === true
      ? "Send feedback to decline this request"
      : "Send a message to decline and redirect the agent";
  }
  const question = pendingQuestions(state.messages, meta)[0]?.input.questions[0];
  if (!question) return "Ask anything. @ files, $ skills, / commands";
  if (question.options.length === 0) return "Type your answer";
  if (question.allowCustom !== true) return "Choose an option above";
  return "Type your own answer, or leave this blank to use the selected option";
}

/** A question with only options: the answer is a pick above, so the composer takes no text. */
export function useChoiceOnlyQuestion() {
  const { state, meta } = useChatSession();
  const question = pendingQuestions(state.messages, meta)[0]?.input.questions[0];
  return question !== undefined && question.options.length > 0 && question.allowCustom !== true;
}
