// PROTOTYPE — throwaway. The words that the reading view of variant C of the Workflow editor uses
// for each setting of a Workflow document (wayfinder ticket #1536). Delete this file with the other
// workflow-editor-prototype files.

import * as Option from "effect/Option";
import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";

import {
  type HarnessKey,
  harnessOf,
  type PermissionModeKey,
  permissionModes,
} from "./workflow-editor-prototype-catalog";
import { messageThreads } from "./workflow-editor-prototype-data";
import { type MatchField, matchFieldsOf } from "./workflow-editor-prototype-document-check";
import { tolerant, type TriggerView, type WorkflowView } from "./workflow-editor-prototype-document-read";

/** A guess: the Harness and the Permission mode that the settings give a Run (WM-28). */
export const defaultHarness: HarnessKey = "claude";
export const defaultPermissionMode: PermissionModeKey = "full-access";
/** WM-44 and WM-45. */
export const defaultTimeLimit = "2h";
export const defaultRunsPerItem = 5;

/** "a, b and c" */
export const listWords = (items: ReadonlyArray<string>, last = "and") => {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} ${last} ${items.at(-1)}`;
};

const durationUnits = new Map([
  ["m", "minute"],
  ["h", "hour"],
  ["d", "day"],
]);

/** "30m" as "30 minutes". A text that is not a duration stays. */
export const durationWords = (duration: string) => {
  const count = Number.parseInt(duration, 10);
  const unit = durationUnits.get(duration.slice(-1));
  if (Number.isNaN(count) || unit === undefined) return duration;
  return `${count} ${unit}${count === 1 ? "" : "s"}`;
};

export const harnessWords = (view: WorkflowView) => harnessOf(view.harness ?? defaultHarness).label;

export const modelWords = (view: WorkflowView) => {
  if (view.model === null) return "";
  const harness = harnessOf(view.harness ?? defaultHarness);
  return harness.models.find((model) => model.key === view.model)?.label ?? view.model;
};

export const worksInWords = (view: WorkflowView) =>
  view.worksIn === "project" ? "the Project folder" : "a worktree";

export const projectsWords = (view: WorkflowView) =>
  view.projects === "each" ? "each Project" : listWords(view.projects);

export const permissionModeWords = (view: WorkflowView) => {
  const key = view.permissionMode ?? defaultPermissionMode;
  return permissionModes.find((mode) => mode.key === key)?.label ?? key;
};

export const threadWords = (view: WorkflowView) =>
  messageThreads.find((thread) => thread.id === view.sendsTo)?.title ?? view.sendsTo ?? "a chat thread";

/**
 * Each setting that the page shows as one value, as the text that a person reads. Two documents
 * differ in a setting when the two texts differ.
 */
export const settingWords = (view: WorkflowView) => ({
  name: view.name,
  form: view.form,
  harness: view.form === "run" ? harnessWords(view) : "",
  model: modelWords(view),
  worksIn: view.form === "run" ? worksInWords(view) : "",
  projects: view.form === "run" ? projectsWords(view) : "",
  permissionMode: view.form === "run" ? permissionModeWords(view) : "",
  timeLimit: view.timeLimit === null ? "" : durationWords(view.timeLimit),
  runsPerItem: view.runsPerItem === null ? "" : `${view.runsPerItem}`,
  planMode: view.planMode ? "on" : "",
  sendsTo: view.form === "message" ? threadWords(view) : "",
  newSession: view.newSession ? "on" : "",
});

export type SettingKey = keyof ReturnType<typeof settingWords>;

const filterWords = new Map([
  ["issue-not-blocked", "it is not blocked"],
  ["blockers-have-open-pull-requests", "its blockers have open pull requests"],
  ["issue-has-no-open-pull-request", "it has no open pull request"],
]);

/** A Trigger filter as a part of a sentence: "it is not blocked". */
export const filterPhrase = (trigger: TriggerView, key: string) => {
  const label = trigger.entry?.filters.find((filter) => filter.key === key)?.label ?? key;
  return filterWords.get(key.split(".").at(-1) ?? key) ?? label;
};

/** Who can start a Run of a GitHub Trigger (WM-30), as a part of a sentence. Empty: the default. */
export const startedByPhrase = (trigger: TriggerView) => {
  if (trigger.startedBy === null || trigger.startedBy === "write-access") return "";
  if (Predicate.isString(trigger.startedBy)) return "each person can start it";
  return `only ${listWords(trigger.startedBy.people)} can start it`;
};

const ResultOutline = Schema.Struct({
  properties: tolerant(Schema.Record(Schema.String, Schema.Json)),
  required: tolerant(Schema.Array(Schema.String)),
});

const FieldOutline = Schema.Struct({ type: tolerant(Schema.String) });

const decodeResultOutline = Schema.decodeUnknownOption(ResultOutline);
const decodeFieldOutline = Schema.decodeUnknownOption(FieldOutline);

const typeWords = new Map([
  ["string", "text"],
  ["number", "a number"],
  ["integer", "a number"],
  ["boolean", "yes or no"],
  ["array", "a list"],
  ["object", "a group of fields"],
]);

export interface ResultField {
  readonly name: string;
  /** What the field holds, and "required" when the result must have it. */
  readonly words: string;
}

const fieldTypeWords = (property: Schema.Json) => {
  const type = Option.getOrUndefined(decodeFieldOutline(property))?.type ?? "";
  return typeWords.get(type) ?? "a value";
};

const holdsWords = (field: MatchField | undefined, property: Schema.Json) =>
  field?.kind === "enum"
    ? listWords(
        field.values.map((value) => `${value}`),
        "or",
      )
    : fieldTypeWords(property);

/** The fields of a result schema, for a person: "verdict: approved or changes-requested, required". */
export const resultFields = (view: WorkflowView): ReadonlyArray<ResultField> => {
  const outline = Option.getOrUndefined(decodeResultOutline(view.result));
  const matchable = matchFieldsOf(view.result);
  const required = outline?.required ?? [];
  const fieldOf = (name: string, property: Schema.Json): ResultField => {
    const holds = holdsWords(
      matchable.find((field) => field.name === name),
      property,
    );
    return { name, words: required.includes(name) ? `${holds}, required` : holds };
  };
  return Object.entries(outline?.properties ?? {}).map(([name, property]) => fieldOf(name, property));
};
