// PROTOTYPE — throwaway. The requests that the conversation of variant C of the Workflow editor
// offers for the open Workflow, so that a person does not have to know which words the scripted
// chat agent matches (wayfinder ticket #1536). Delete this file with the other
// workflow-editor-prototype files.

import { chainTrigger } from "./workflow-editor-prototype-catalog";
import type { Diagnostic, MatchField } from "./workflow-editor-prototype-document-check";
import type { TriggerView, WorkflowView } from "./workflow-editor-prototype-document-read";
import { starters } from "./workflow-editor-prototype-variant-c-agent-instructions";

export interface SuggestionInput {
  readonly view: WorkflowView | null;
  readonly isNew: boolean;
  readonly diagnostics: ReadonlyArray<Diagnostic>;
  readonly matchFields: (workflowName: string) => ReadonlyArray<MatchField>;
}

const shownCount = 4;

const correction = (diagnostics: ReadonlyArray<Diagnostic>) => {
  if (diagnostics.some((diagnostic) => diagnostic.class === "stops"))
    return "Correct what stops this Workflow";
  return diagnostics.length > 0 ? "Correct the advice" : "";
};

const matchOf = (trigger: TriggerView, fields: ReadonlyArray<MatchField>) => {
  const field = fields.find((candidate) => candidate.kind === "enum");
  const value = field?.values.find((candidate) => candidate !== trigger.where[field.name]);
  return field === undefined || value === undefined ? "" : `Only when the ${field.name} is ${value}`;
};

const matchSuggestion = ({ view, matchFields }: SuggestionInput) => {
  const chain = view?.triggers.find((trigger) => trigger.when === chainTrigger && trigger.workflow !== null);
  return chain?.workflow ? matchOf(chain, matchFields(chain.workflow)) : "";
};

const runSuggestions = (input: SuggestionInput, view: WorkflowView): ReadonlyArray<string> => [
  matchSuggestion(input),
  view.harness === "codex" ? "Use Claude for this" : "Use Codex for this",
  view.triggers.some((trigger) => trigger.when === "github.pull-request-checks-failed")
    ? ""
    : "Also start when a check fails",
  view.body.includes("tests first") ? "" : "Tell it to run the tests first",
  view.requires.includes("linear") ? "" : "Use Linear to find the issue",
  view.planMode ? "" : "Turn plan mode on",
];

const messageSuggestions = (view: WorkflowView): ReadonlyArray<string> => {
  const daily = view.triggers.find((trigger) => trigger.when === "schedule.daily");
  return [
    daily?.parameters.at === "08:30" ? "Send it at 9" : "Send it at 8:30",
    daily?.parameters.weekdays === undefined ? "Send it only on weekdays" : "Send it each day",
    view.newSession ? "Send it in the same session" : "Start a new session each time",
  ];
};

/** Three or four short requests that fit the open Workflow. */
export const suggestionsFor = (input: SuggestionInput): ReadonlyArray<string> => {
  if (input.isNew) return starters.map((starter) => starter.request);
  if (input.view === null) return [];
  const forForm =
    input.view.form === "message" ? messageSuggestions(input.view) : runSuggestions(input, input.view);
  return [correction(input.diagnostics), ...forForm].filter((request) => request !== "").slice(0, shownCount);
};
