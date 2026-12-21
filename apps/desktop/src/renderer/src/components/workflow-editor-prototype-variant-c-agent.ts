// PROTOTYPE — throwaway. The scripted chat agent of variant C of the Workflow editor: it matches
// simple words in a message of the person, and answers with one call of the `workflows` Tool
// (WM-70) and what it changed, or with one question (wayfinder ticket #1536). It is not a model.
// Delete this file with the other workflow-editor-prototype files.

import type { AgentCall } from "../store/workflow-editor-prototype-variant-c";
import { removeFrontMatter, writeBody, writeFrontMatter } from "./workflow-editor-prototype-document";
import { describeTrigger } from "./workflow-editor-prototype-document-check";
import { readWorkflow, type WorkflowView } from "./workflow-editor-prototype-document-read";
import { correctRule } from "./workflow-editor-prototype-variant-c-agent-diagnostics";
import { instructionRule, starters } from "./workflow-editor-prototype-variant-c-agent-instructions";
import {
  type AgentContext,
  applyRules,
  clauseRequests,
  type Request,
  requestOf,
  type Rule,
  sentenceOf,
  type Step,
} from "./workflow-editor-prototype-variant-c-agent-request";
import {
  messageSettingRules,
  runSettingRules,
  sharedSettingRules,
} from "./workflow-editor-prototype-variant-c-agent-settings";
import { triggerRules } from "./workflow-editor-prototype-variant-c-agent-triggers";
import { listWords } from "./workflow-editor-prototype-variant-c-words";

export interface AgentAnswer {
  /** The line of work before the call or the reply. */
  readonly work: string;
  /** `null`: the agent changes nothing. */
  readonly call: AgentCall | null;
  readonly reply: string;
}

const settingRules: ReadonlyArray<Rule> = [
  ...sharedSettingRules,
  ...runSettingRules,
  ...messageSettingRules,
  ...triggerRules,
];

const rules: ReadonlyArray<Rule> = [correctRule, ...settingRules, instructionRule];

const readTheWorkflow = "Read the Workflow";

const workOf = (step: Step) =>
  step.read.length === 0 ? readTheWorkflow : `${readTheWorkflow} and ${listWords(step.read)}`;

const questionFor = (view: WorkflowView) =>
  view.form === "message"
    ? "What must change: the time, the chat thread, or the message?"
    : "What must change: what starts it, the agent, or the instructions?";

const turnsOn = /\bturn (?:it|this|this workflow|the workflow) on\b|\benable\b|\bresume\b/;
const turnsOff = /\bturn (?:it|this|this workflow|the workflow) off\b|\bpause\b|\bdisable\b/;

const turnAnswer = (request: Request, context: AgentContext, view: WorkflowView): AgentAnswer | undefined => {
  const on = turnsOn.test(request.settings);
  if (!on && !turnsOff.test(request.settings)) return undefined;
  if (on === context.on) {
    return { work: readTheWorkflow, call: null, reply: `It is ${on ? "on" : "off"} already.` };
  }
  const stopped = context.diagnostics.some((diagnostic) => diagnostic.class === "stops");
  const onReply = stopped ? "It is on. A Diagnostic stops it, so its Runs wait." : "It is on.";
  return {
    work: readTheWorkflow,
    call: { kind: "turn", workflowName: view.name, on },
    reply: on ? onReply : "It is off. Its Triggers start no Run.",
  };
};

const nameFrom = (raw: string) => {
  const words = raw
    .replace(/[^\w\s-]/g, "")
    .trim()
    .split(/\s+/)
    .slice(0, 4)
    .join(" ");
  return words === "" ? "New Workflow" : `${words.slice(0, 1).toUpperCase()}${words.slice(1)}`;
};

/** The document for a request that is no starting point: the words of the person are the instructions. */
const ownWords = (request: Request, context: AgentContext, view: WorkflowView): AgentAnswer => {
  const named = writeFrontMatter(context.text, ["name"], nameFrom(request.raw));
  const base = writeBody(named, `${sentenceOf(request.raw)}\n`);
  const start: Step = { text: base, view: readWorkflow(base).view ?? view, said: [], read: [] };
  const allSettings: Request = { raw: request.raw, settings: request.raw.toLowerCase(), instruction: "" };
  const end = applyRules(settingRules, start, { request: allSettings, context });
  // The new Workflow has one Trigger as a placeholder. A Trigger that the person named replaces it.
  const text = end.view.triggers.length > 1 ? removeFrontMatter(end.text, ["triggers", 0]) : end.text;
  const [trigger] = readWorkflow(text).view?.triggers ?? [];
  const starts = trigger === undefined ? "" : ` It starts for: "${describeTrigger(trigger)}".`;
  return {
    work: "Read the Workflows",
    call: { kind: "create", workflowName: nameFrom(request.raw), text },
    reply: `I wrote a first version with your words as the ${view.form === "message" ? "message" : "instructions"}.${starts} Tell me what must change.`,
  };
};

const firstVersion = (request: Request, context: AgentContext, view: WorkflowView): AgentAnswer => {
  const starter = starters.find((candidate) => candidate.pattern.test(request.raw.toLowerCase()));
  if (starter === undefined) return ownWords(request, context, view);
  return {
    work: "Read the Workflows",
    call: { kind: "create", workflowName: starter.name, text: starter.text },
    reply: starter.reply,
  };
};

const changeAnswer = (request: Request, context: AgentContext, view: WorkflowView): AgentAnswer => {
  const start: Step = { text: context.text, view, said: [], read: [] };
  const end = clauseRequests(request.raw).reduce(
    (step, clause) => applyRules(rules, step, { request: clause, context }),
    start,
  );
  if (end.text !== context.text) {
    const asksTurn = turnsOn.test(request.settings) || turnsOff.test(request.settings);
    const said = asksTurn
      ? [...end.said, "One call does one thing: ask for the on or the off again."]
      : end.said;
    return {
      work: workOf(end),
      call: { kind: "replace", workflowName: end.view.name, text: end.text },
      reply: said.join(" "),
    };
  }
  return (
    turnAnswer(request, context, view) ?? {
      work: workOf(end),
      call: null,
      reply: end.said.length === 0 ? questionFor(view) : end.said.join(" "),
    }
  );
};

/** What the chat agent does with one message of the person. */
export const answerRequest = (raw: string, context: AgentContext): AgentAnswer => {
  if (context.view === null) {
    return {
      work: readTheWorkflow,
      call: null,
      reply: "I cannot read the settings of this Workflow. Correct the text first.",
    };
  }
  if (context.hasDraft) {
    return {
      work: readTheWorkflow,
      call: null,
      reply: "This Workflow has a change that is not saved. Save it or discard it, then ask again.",
    };
  }
  const request = requestOf(raw);
  return context.isNew
    ? firstVersion(request, context, context.view)
    : changeAnswer(request, context, context.view);
};
