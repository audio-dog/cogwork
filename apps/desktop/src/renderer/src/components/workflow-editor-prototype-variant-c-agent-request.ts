// PROTOTYPE — throwaway. How the scripted chat agent of variant C of the Workflow editor reads a
// message of the person, and the document that it changes rule by rule (wayfinder ticket #1536).
// It matches simple words. It is not a model. Delete this file with the other
// workflow-editor-prototype files.

import type { WorkflowSummary } from "./workflow-editor-prototype-context";
import { mentionGroups, mentionNamed } from "./workflow-editor-prototype-data";
import type { Diagnostic, MatchField } from "./workflow-editor-prototype-document-check";
import { readWorkflow, type WorkflowView } from "./workflow-editor-prototype-document-read";

export interface Request {
  /** What the person wrote. */
  readonly raw: string;
  /** The part about the settings and the Triggers, in lower case. */
  readonly settings: string;
  /** The sentence that the person wants in the instructions. Empty: none. */
  readonly instruction: string;
}

/** What the agent knows when it answers: what the `workflows` Tool reads (WM-70). */
export interface AgentContext {
  /** The saved text. */
  readonly text: string;
  readonly view: WorkflowView | null;
  /** The Workflow has no save and no instructions. */
  readonly isNew: boolean;
  readonly on: boolean;
  /** The person has a change with no save. A replace drops it. */
  readonly hasDraft: boolean;
  readonly diagnostics: ReadonlyArray<Diagnostic>;
  readonly workflows: ReadonlyArray<WorkflowSummary>;
  readonly matchFields: (workflowName: string) => ReadonlyArray<MatchField>;
}

/** The document after the rules that ran, and what the agent says about each change. */
export interface Step {
  readonly text: string;
  readonly view: WorkflowView;
  readonly said: ReadonlyArray<string>;
  /** What the agent read besides the Workflow, for the line of work. */
  readonly read: ReadonlyArray<string>;
}

export interface RuleInput {
  readonly request: Request;
  readonly context: AgentContext;
}

/** A rule returns the step that it got when the message does not ask for its change. */
export type Rule = (step: Step, input: RuleInput) => Step;

export const write = (step: Step, text: string, said: string): Step => ({
  text,
  view: readWorkflow(text).view ?? step.view,
  said: [...step.said, said],
  read: step.read,
});

export const say = (step: Step, said: string): Step => ({
  text: step.text,
  view: step.view,
  said: [...step.said, said],
  read: step.read,
});

export const alsoRead = (step: Step, what: string): Step => ({
  text: step.text,
  view: step.view,
  said: step.said,
  read: step.read.includes(what) ? step.read : [...step.read, what],
});

const instructionPhrase =
  /\b(?:tell it|ask it|instruct it|it must|it should|it needs to|add (?:this )?to the (?:instructions|message))\b[:,]?\s*(?:that\s+)?(.*)$/is;

// A name that is also a common word ("result", "runs") stays plain text in a sentence.
const spanNames = mentionGroups
  .flatMap((group) => group.mentions)
  .filter((mention) => mention.kind === "server" || mention.name.includes("-") || mention.name === "tdd")
  .map((mention) => mention.name);

const usePhrase = new RegExp(
  `\\buse (?:the )?(?:mcp server |skill |tool )?\`?(?:${spanNames.join("|")})\\b.*$`,
  "is",
);

const spanPattern = new RegExp(`(?<![\`\\w-])(${spanNames.join("|")})(?![\`\\w-])`, "gi");

const withSpans = (sentence: string) =>
  sentence
    .replace(spanPattern, (name: string) => `\`${name.toLowerCase()}\``)
    .replace(/\bcall result\b/i, "call `result`");

const withSkillWord = (sentence: string) =>
  sentence.replace(/^use `([\w-]+)`/i, (whole: string, name: string) =>
    mentionNamed(name)?.kind === "skill" ? `use the Skill \`${name}\`` : whole,
  );

const capitalized = (text: string) => `${text.slice(0, 1).toUpperCase()}${text.slice(1)}`;

/** The words of the person as one sentence of the instructions: "Run the tests first." */
export const sentenceOf = (words: string) => {
  const plain = words
    .trim()
    .replace(/[.!\s]+$/, "")
    .replace(/^not to\s+/i, "do not ")
    .replace(/^to\s+/i, "");
  return plain === "" ? "" : `${capitalized(withSkillWord(withSpans(plain)))}.`;
};

const instructionStart = (raw: string) => {
  const told = instructionPhrase.exec(raw);
  if (told) return { index: told.index, words: told[1] };
  const use = usePhrase.exec(raw);
  return use ? { index: use.index, words: use[0] } : { index: raw.length, words: "" };
};

export const requestOf = (raw: string): Request => {
  const start = instructionStart(raw.trim());
  return {
    raw: raw.trim(),
    settings: raw.trim().slice(0, start.index).toLowerCase(),
    instruction: sentenceOf(start.words),
  };
};

const clauseBreak =
  /[,;]|\band\b(?= (?:also|do not|don't|remove|delete|drop|add|use|turn|run|start|stop|only|limit|at most|make|change|send)\b)/i;

// A name or a message is the remainder of the line, so a message that gives one stays whole.
const takesTheLine =
  /\b(?:rename|call it|name it|change the (?:message|text) to|the message (?:is|must say))\b/i;

/**
 * One request for each clause of the message, so that "also" and "remove" apply to their own
 * clause only. The sentence for the instructions goes with the last clause.
 */
export const clauseRequests = (raw: string): ReadonlyArray<Request> => {
  const whole = requestOf(raw);
  if (takesTheLine.test(whole.raw)) return [whole];
  const clauses = whole.raw.slice(0, instructionStart(whole.raw).index).split(clauseBreak);
  return clauses.map((clause, index) => ({
    raw: clause.trim(),
    settings: clause.toLowerCase(),
    instruction: index === clauses.length - 1 ? whole.instruction : "",
  }));
};

/** The run of rules: each rule gets the document that the rules before it wrote. */
export const applyRules = (rules: ReadonlyArray<Rule>, step: Step, input: RuleInput): Step => {
  const [rule, ...rest] = rules;
  return rule === undefined ? step : applyRules(rest, rule(step, input), input);
};
