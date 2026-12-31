// PROTOTYPE — throwaway. What the editor says about a Workflow document that decodes: the sentence
// of a Trigger, the Diagnostics of WM-22, the fields that a match can read, and the state of each
// required MCP server (wayfinder ticket #1536). Delete this file with the other
// workflow-editor-prototype files.

import * as Option from "effect/Option";
import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";

import { chainTrigger, harnessOf } from "./workflow-editor-prototype-catalog";
import { type McpServer, type McpServerState, mentionsIn } from "./workflow-editor-prototype-data";
import type { FrontMatterPath } from "./workflow-editor-prototype-document";
import {
  lineOfPath,
  MatchValue,
  readWorkflow,
  tolerant,
  type TriggerView,
  type WorkflowView,
} from "./workflow-editor-prototype-document-read";

// ---------------------------------------------------------------------------------------------
// The sentence of a Trigger
// ---------------------------------------------------------------------------------------------

type Sentence = (trigger: TriggerView) => string;

const textOf = (trigger: TriggerView, name: string) => {
  const value = trigger.parameters[name];
  return Predicate.isString(value) ? value : "";
};

const units = new Map([
  ["m", "minute"],
  ["h", "hour"],
  ["d", "day"],
]);

const durationText = (duration: string) => {
  const count = Number.parseInt(duration, 10);
  const unit = units.get(duration.slice(-1));
  if (Number.isNaN(count) || unit === undefined) return duration;
  return count === 1 ? unit : `${count} ${unit}s`;
};

const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const workDays = [1, 2, 3, 4, 5];

const daysText = (trigger: TriggerView) => {
  const value = trigger.parameters.weekdays;
  const days = Array.isArray(value) ? value.filter(Predicate.isNumber) : [];
  if (days.length === 0 || days.length === 7) return "Each day";
  if (days.length === 5 && workDays.every((day) => days.includes(day))) return "Each weekday";
  return `Each ${days.map((day) => dayNames[day] ?? day).join(", ")}`;
};

const withLabel = (sentence: string, trigger: TriggerView) => {
  const label = textOf(trigger, "label");
  return label === "" ? sentence : `${sentence} with the label ${label}`;
};

interface IssueWords {
  readonly prefix: string;
  readonly issue: string;
  readonly newIssue: string;
  readonly onIssue: string;
}

const issueSentences = (words: IssueWords): ReadonlyArray<readonly [string, Sentence]> => [
  [
    `${words.prefix}.issue-has-label`,
    (trigger) => `${words.issue} has the label ${textOf(trigger, "label")}`,
  ],
  [`${words.prefix}.new-issue`, () => words.newIssue],
  [
    `${words.prefix}.new-comment-from-person`,
    (trigger) => withLabel(`A person wrote a comment on ${words.onIssue}`, trigger),
  ],
];

const chainSentence = (trigger: TriggerView) => {
  const start = `A Run of ${trigger.workflow ?? "a Workflow"}`;
  const match = Object.entries(trigger.where)
    .map(([field, value]) => `${field} ${value}`)
    .join(" and ");
  const end = trigger.result === "failure" ? "failed" : "ended";
  return match === "" ? `${start} ${end}` : `${start} ${end} with ${match}`;
};

const sentences = new Map<string, Sentence>([
  ["schedule.every", (trigger) => `Each ${durationText(textOf(trigger, "interval"))}`],
  ["schedule.daily", (trigger) => `${daysText(trigger)} at ${textOf(trigger, "at")}`],
  ["schedule.once", (trigger) => `One time, at ${textOf(trigger, "at")}`],
  ...issueSentences({
    prefix: "github",
    issue: "An issue",
    newIssue: "A new issue",
    onIssue: "an issue",
  }),
  ...issueSentences({
    prefix: "linear",
    issue: "A Linear issue",
    newIssue: "A new Linear issue",
    onIssue: "a Linear issue",
  }),
  ["github.pull-request-checks-failed", () => "The checks of a pull request failed"],
  ["github.pull-request-conflicts-with-base", () => "A pull request conflicts with the base"],
  ["github.pull-request-behind-merged-pull-request", () => "A pull request is behind a merged pull request"],
  [
    "github.pull-request-stack-behind-base",
    () => "A pull request is behind its base, in a stack with a missing check or a conflict",
  ],
  ["github.new-pull-request", () => "A new pull request"],
  ["github.new-commit", () => "A new commit on a pull request"],
  ["github.new-review-comment-from-person", () => "A person wrote a review comment"],
  ["github.new-finding-from-bot", (trigger) => `${textOf(trigger, "bot")} reported a finding`],
  ["granola.note-generated", () => "Granola generated a note"],
  ["granola.note-edited", () => "A person edited a Granola note"],
  [chainTrigger, chainSentence],
]);

/** One short sentence for a person, for example "An issue has the label ready-for-agent". */
export const describeTrigger = (trigger: TriggerView) => {
  if (trigger.when === "") return "No Trigger";
  return sentences.get(trigger.when)?.(trigger) ?? trigger.when;
};

// ---------------------------------------------------------------------------------------------
// The match of a chain Trigger (WM-34)
// ---------------------------------------------------------------------------------------------

export type MatchFieldKind = "text" | "number" | "yes-no" | "enum";

export interface MatchField {
  readonly name: string;
  readonly kind: MatchFieldKind;
  /** The values that the field can have. Empty: the kind has no closed list. */
  readonly values: ReadonlyArray<MatchValue>;
  readonly required: boolean;
}

const ResultOutline = Schema.Struct({
  properties: tolerant(Schema.Record(Schema.String, Schema.Json)),
  required: tolerant(Schema.Array(Schema.String)),
});

const FieldOutline = Schema.Struct({
  type: tolerant(Schema.String),
  enum: tolerant(Schema.Array(MatchValue)),
});

const decodeResultOutline = Schema.decodeUnknownOption(ResultOutline);
const decodeFieldOutline = Schema.decodeUnknownOption(FieldOutline);

const noResult: typeof ResultOutline.Type = {};
const noField: typeof FieldOutline.Type = {};

const kindsOfType = new Map<string, MatchFieldKind>([
  ["string", "text"],
  ["number", "number"],
  ["integer", "number"],
  ["boolean", "yes-no"],
]);

const fieldKindOf = (field: typeof FieldOutline.Type) =>
  field.enum === undefined ? kindsOfType.get(field.type ?? "") : "enum";

const fieldValuesOf = (field: typeof FieldOutline.Type) => {
  if (field.enum !== undefined) return field.enum;
  return field.type === "boolean" ? [true, false] : [];
};

/** One property of a result schema as a field of a match. Empty: a match cannot read the property. */
const matchFieldOf = (name: string, property: Schema.Json, required: boolean): ReadonlyArray<MatchField> => {
  const field = Option.getOrElse(decodeFieldOutline(property), () => noField);
  const kind = fieldKindOf(field);
  return kind === undefined ? [] : [{ name, kind, values: fieldValuesOf(field), required }];
};

/**
 * The fields of a result that a match can read: the top level, and only a text, a number, a
 * yes-or-no value, or a closed list of values.
 */
export const matchFieldsOf = (resultSchema: Schema.JsonObject | null): ReadonlyArray<MatchField> => {
  const result = Option.getOrElse(decodeResultOutline(resultSchema), () => noResult);
  const required = result.required ?? [];
  return Object.entries(result.properties ?? {}).flatMap(([name, property]) =>
    matchFieldOf(name, property, required.includes(name)),
  );
};

const fitsKind: Readonly<Record<MatchFieldKind, (value: MatchValue) => boolean>> = {
  text: Predicate.isString,
  number: Predicate.isNumber,
  "yes-no": Predicate.isBoolean,
  enum: () => true,
};

const fieldCanHave = (field: MatchField, value: MatchValue) =>
  field.values.length > 0 ? field.values.includes(value) : fitsKind[field.kind](value);

// ---------------------------------------------------------------------------------------------
// The Diagnostics (WM-22)
// ---------------------------------------------------------------------------------------------

export type DiagnosticClass = "stops" | "advice";

export interface Diagnostic {
  /** `stops`: the Runs of the Workflow wait. `advice`: the Workflow runs. */
  readonly class: DiagnosticClass;
  readonly path: FrontMatterPath;
  readonly message: string;
  /** The line in the whole text, from 1. */
  readonly line: number | null;
}

type Finding = Omit<Diagnostic, "line">;

interface Match {
  readonly name: string;
  readonly value: MatchValue;
  /** The path of the Trigger that has the match. */
  readonly path: FrontMatterPath;
}

const matchFinding = (
  match: Match,
  target: WorkflowView,
  fields: ReadonlyArray<MatchField>,
): ReadonlyArray<Finding> => {
  const path = [...match.path, "where", match.name];
  const field = fields.find((candidate) => candidate.name === match.name);
  if (field === undefined) {
    const message = `The result of "${target.name}" has no field "${match.name}" that a match can read`;
    return [{ class: "stops", path, message }];
  }
  if (fieldCanHave(field, match.value)) return [];
  const message = `The field "${match.name}" of "${target.name}" cannot have the value "${match.value}"`;
  return [{ class: "stops", path, message }];
};

const matchFindings = (trigger: TriggerView, target: WorkflowView, path: FrontMatterPath) => {
  const fields = matchFieldsOf(target.result);
  return Object.entries(trigger.where).flatMap(([name, value]) =>
    matchFinding({ name, value, path }, target, fields),
  );
};

const chainFindings = (
  trigger: TriggerView,
  index: number,
  workflows: ReadonlyArray<WorkflowView>,
): ReadonlyArray<Finding> => {
  if (trigger.when !== chainTrigger || trigger.workflow === null) return [];
  const path = ["triggers", index];
  const target = workflows.find((candidate) => candidate.name === trigger.workflow);
  if (target === undefined) {
    const message = `No Workflow has the name "${trigger.workflow}"`;
    return [{ class: "stops", path: [...path, "workflow"], message }];
  }
  if (target.form === "message") {
    const message = `"${target.name}" sends a message, and it starts no Run`;
    return [{ class: "stops", path: [...path, "workflow"], message }];
  }
  return matchFindings(trigger, target, path);
};

const planModeFindings = (view: WorkflowView): ReadonlyArray<Finding> => {
  if (!view.planMode || view.harness === null) return [];
  const harness = harnessOf(view.harness);
  if (harness.planMode) return [];
  return [{ class: "stops", path: ["plan-mode"], message: `${harness.label} has no plan mode` }];
};

const chainsOn = (peer: WorkflowView, name: string) =>
  peer.triggers.some((trigger) => trigger.when === chainTrigger && trigger.workflow === name);

const resultFindings = (view: WorkflowView, peers: ReadonlyArray<WorkflowView>): ReadonlyArray<Finding> => {
  if (view.form === "message" || view.result !== null) return [];
  const next = peers.find((peer) => chainsOn(peer, view.name));
  if (next === undefined) return [];
  const message = `"${next.name}" starts after this Workflow, and this Workflow declares no result`;
  return [{ class: "advice", path: ["result"], message }];
};

const requiresFindings = (view: WorkflowView): ReadonlyArray<Finding> => {
  if (view.form === "message") return [];
  return mentionsIn(view.body)
    .filter((mention) => mention.kind === "server" && !view.requires.includes(mention.name))
    .map((mention) => ({
      class: "advice",
      path: ["requires"],
      message: `The instructions name the MCP server "${mention.name}", and \`requires\` does not list it`,
    }));
};

const findingsOf = (view: WorkflowView, peers: ReadonlyArray<WorkflowView>): ReadonlyArray<Finding> => [
  ...view.triggers.flatMap((trigger, index) => chainFindings(trigger, index, [view, ...peers])),
  ...planModeFindings(view),
  ...resultFindings(view, peers),
  ...requiresFindings(view),
];

/** The Diagnostics of a document whose view and whose other Workflows a caller already has. */
export const diagnosticsFor = (
  text: string,
  view: WorkflowView,
  peers: ReadonlyArray<WorkflowView>,
): ReadonlyArray<Diagnostic> =>
  findingsOf(view, peers).map((finding) => ({ ...finding, line: lineOfPath(text, finding.path) }));

/** A Diagnostic stops the Workflow: its Runs wait. */
export const isStopped = (view: WorkflowView, peers: ReadonlyArray<WorkflowView>) =>
  findingsOf(view, peers).some((finding) => finding.class === "stops");

/** The view of a document, when it is a second Workflow: it has a view, and a different name. */
const peerOf = (text: string, name: string): ReadonlyArray<WorkflowView> => {
  const peer = readWorkflow(text).view;
  return peer === null || peer.name === name ? [] : [peer];
};

/**
 * The Diagnostics of one document. `allDocuments` has the text of each Workflow; a document with
 * the name of this one is not a second Workflow. A text whose front matter does not parse has no
 * Diagnostic: the save refuses it.
 */
export const diagnosticsOf = (
  text: string,
  allDocuments: ReadonlyArray<string>,
): ReadonlyArray<Diagnostic> => {
  const { view } = readWorkflow(text);
  if (view === null) return [];
  const peers = allDocuments.flatMap((peerText) => peerOf(peerText, view.name));
  return diagnosticsFor(text, view, peers);
};

// ---------------------------------------------------------------------------------------------
// The required MCP servers (WM-25, AM-09)
// ---------------------------------------------------------------------------------------------

export interface Requirement {
  readonly name: string;
  readonly label: string;
  /** `unknown`: no MCP server has this name. A Run starts only when each one is `ready`. */
  readonly state: McpServerState | "unknown";
}

const requirementOf = (name: string, servers: ReadonlyArray<McpServer>): Requirement => {
  const server = servers.find((candidate) => candidate.name === name);
  return { name, label: server?.label ?? name, state: server?.state ?? "unknown" };
};

export const requirementsOf = (
  view: WorkflowView,
  servers: ReadonlyArray<McpServer>,
): ReadonlyArray<Requirement> => view.requires.map((name) => requirementOf(name, servers));
